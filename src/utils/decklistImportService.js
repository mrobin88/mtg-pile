// Resolves parsed decklist entries into real Scryfall cards.
//
// Uses Scryfall's /cards/collection endpoint, which accepts up to 75
// identifiers per request and returns both the found cards and an explicit
// `not_found` list. That is far cheaper than one search per line, and it means
// an import of a 100-card Commander deck is two requests instead of a hundred.

import { parseDecklist, countCards } from './decklistParser';

const SCRYFALL_COLLECTION_URL = 'https://api.scryfall.com/cards/collection';
const BATCH_SIZE = 75;

// Scryfall asks for 50-100ms between requests. Batch requests are few, but
// space them out so an import never trips the rate limiter.
const MIN_REQUEST_INTERVAL = 120;

let lastRequestTime = 0;

const waitForRateLimit = async () => {
  const elapsed = Date.now() - lastRequestTime;
  if (elapsed < MIN_REQUEST_INTERVAL) {
    await new Promise((resolve) => setTimeout(resolve, MIN_REQUEST_INTERVAL - elapsed));
  }
  lastRequestTime = Date.now();
};

function buildIdentifiers(entries) {
  return entries.map((entry) => {
    // Prefer the exact printing when the list gave us a set and collector
    // number, so prices and images match what the user actually owns.
    if (entry.set && entry.collectorNumber) {
      return { set: entry.set.toLowerCase(), collector_number: entry.collectorNumber };
    }
    return { name: frontFaceName(entry.name) };
  });
}

// Scryfall's /cards/collection will not resolve a full double-faced name like
// "Hela, Mistress of Darkness // Dark Tutor"; it only matches the front face.
// The same is true for split, adventure, and flip cards. Strip to the front
// face so a list exported with full names still imports.
function frontFaceName(name) {
  return name.split('//')[0].trim();
}

/**
 * Fetch one batch of cards. Returns `{ data, not_found }` from Scryfall.
 */
async function fetchBatch(identifiers, signal) {
  await waitForRateLimit();

  const response = await fetch(SCRYFALL_COLLECTION_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifiers }),
    signal,
  });

  if (response.status === 429) {
    throw new Error('Scryfall rate limit reached. Wait a moment and try again.');
  }
  if (!response.ok) {
    throw new Error(`Scryfall returned ${response.status} while resolving the list.`);
  }

  return response.json();
}

function normalizeCard(card, quantity) {
  return {
    ...card,
    quantity,
  };
}

/**
 * Resolve parsed entries into cards.
 *
 * Entries are matched back to their requested quantity by set+collector number
 * when available, otherwise by name, because Scryfall does not echo the request
 * back in a guaranteed order.
 */
function matchQuantities(entries, foundCards) {
  const byPrinting = new Map();
  const byName = new Map();

  const addNameKey = (name, quantity) => {
    const key = name.toLowerCase();
    byName.set(key, (byName.get(key) || 0) + quantity);
  };

  for (const entry of entries) {
    if (entry.set && entry.collectorNumber) {
      byPrinting.set(`${entry.set.toLowerCase()}|${entry.collectorNumber}`, entry.quantity);
    }
    // Index under both the full name and the front face, because a double-faced
    // card may have been listed either way.
    addNameKey(entry.name, entry.quantity);
    const front = frontFaceName(entry.name);
    if (front.toLowerCase() !== entry.name.toLowerCase()) {
      addNameKey(front, entry.quantity);
    }
  }

  const nameOf = (card) => card.name || '';
  const lookupKeys = (card) => {
    const keys = [nameOf(card).toLowerCase()];
    const front = frontFaceName(nameOf(card)).toLowerCase();
    if (!keys.includes(front)) keys.push(front);
    return keys;
  };

  return foundCards.map((card) => {
    const printingKey = `${(card.set || '').toLowerCase()}|${card.collector_number || ''}`;
    if (byPrinting.has(printingKey)) {
      return normalizeCard(card, byPrinting.get(printingKey));
    }

    const keys = lookupKeys(card);
    const totalForName = keys.reduce((total, key) => total || byName.get(key) || 0, 0) || 1;
    // A card listed as two different printings resolves twice; split the
    // quantity so the totals still add up.
    const sameNameCount = foundCards.filter((candidate) =>
      lookupKeys(candidate).some((key) => keys.includes(key)),
    ).length;
    const quantity =
      sameNameCount > 1 ? Math.max(1, Math.floor(totalForName / sameNameCount)) : totalForName;
    return normalizeCard(card, quantity);
  });
}

/**
 * Import a pasted decklist.
 *
 * Returns a result object rather than throwing, because a partial import is
 * still useful:
 * `{ cards, notFound, skipped, requestedCount, resolvedCount }`
 */
export async function importDecklist(text, options = {}) {
  const { signal } = options;
  const { entries, skipped } = parseDecklist(text);

  if (entries.length === 0) {
    return {
      cards: [],
      notFound: [],
      skipped,
      requestedCount: 0,
      resolvedCount: 0,
    };
  }

  const foundCards = [];
  const notFound = [];

  for (let index = 0; index < entries.length; index += BATCH_SIZE) {
    const batch = entries.slice(index, index + BATCH_SIZE);
    const result = await fetchBatch(buildIdentifiers(batch), signal);

    foundCards.push(...(result.data || []));

    // Scryfall reports misses by identifier, so map each one back to the name
    // the user typed for a useful error message.
    for (const missing of result.not_found || []) {
      if (missing.name) {
        notFound.push(missing.name);
      } else if (missing.set && missing.collector_number) {
        const entry = batch.find(
          (candidate) =>
            candidate.set &&
            candidate.collectorNumber &&
            candidate.set.toLowerCase() === missing.set.toLowerCase() &&
            candidate.collectorNumber === missing.collector_number,
        );
        notFound.push(entry ? `${entry.name} (${missing.set.toUpperCase()} ${missing.collector_number})` : 'unknown printing');
      }
    }
  }

  const cards = matchQuantities(entries, foundCards);

  return {
    cards,
    notFound,
    skipped,
    requestedCount: countCards(entries),
    resolvedCount: cards.reduce((total, card) => total + card.quantity, 0),
  };
}

export default importDecklist;
