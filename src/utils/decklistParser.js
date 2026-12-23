// Decklist parsing and formatting.
//
// Handles the text formats people actually paste: Moxfield/Archidekt exports,
// MTGO .dek text, Arena exports, and hand-typed lists. Section headers, set
// codes, collector numbers, foil markers, and quantity prefixes are all
// optional. Anything unrecognized is skipped and reported rather than guessed
// at, so an import never silently drops a card.

const SECTION_HEADERS = new Set([
  'deck',
  'mainboard',
  'main',
  'sideboard',
  'side',
  'commander',
  'companion',
  'maybeboard',
  'maybe',
  'tokens',
  'about',
  'name',
  'categories',
]);

const IGNORED_PREFIXES = ['//', '#', 'about', 'name '];

// "4 Lightning Bolt", "4x Lightning Bolt", "1x Sol Ring (C21) 263 *F*"
const LINE_PATTERN =
  /^\s*(?:(\d+)\s*[xX]?\s+)?(.+?)(?:\s+\(([A-Za-z0-9]{2,6})\))?(?:\s+(\d+))?(?:\s+\*[A-Z]\*)?\s*$/;

// "//" starts a comment at the beginning of a line, but it is also the
// separator inside a double-faced card name. Splitting on every "//" would turn
// "Hela, Mistress of Darkness // Dark Tutor" into a card that does not exist,
// so only a leading "//" is treated as a comment.
function stripComments(rawLine) {
  const trimmed = rawLine.trim();
  if (trimmed.startsWith('//')) return '';
  return trimmed;
}

function isIgnorable(line) {
  const lowered = line.toLowerCase();
  if (!line) return true;
  if (IGNORED_PREFIXES.some((prefix) => lowered.startsWith(prefix))) return true;
  // Section headers appear with and without a trailing colon.
  const withoutColon = lowered.replace(/:$/, '').trim();
  if (SECTION_HEADERS.has(withoutColon)) return true;
  return false;
}

/**
 * Parse a pasted decklist into card entries.
 *
 * Returns `{ entries, skipped }` where entries are `{ quantity, name, set,
 * collectorNumber }` and skipped lines are reported back with the reason, so
 * the UI can show what did not import.
 */
export function parseDecklist(text) {
  const entries = [];
  const skipped = [];
  const seen = new Map();

  const lines = String(text || '').split(/\r?\n/);

  for (const rawLine of lines) {
    const line = stripComments(rawLine);
    if (isIgnorable(line)) continue;

    const match = line.match(LINE_PATTERN);
    if (!match) {
      skipped.push({ line, reason: 'could not parse' });
      continue;
    }

    const [, quantityRaw, nameRaw, set, collectorNumber] = match;
    const quantity = quantityRaw ? parseInt(quantityRaw, 10) : 1;
    const name = nameRaw.trim();

    if (!name) {
      skipped.push({ line, reason: 'missing card name' });
      continue;
    }
    if (!Number.isFinite(quantity) || quantity <= 0) {
      skipped.push({ line, reason: 'invalid quantity' });
      continue;
    }

    // The same card listed twice should merge rather than duplicate, and the
    // same name in two different sets has to stay separate because they are
    // different printings with different prices.
    const key = `${name.toLowerCase()}|${(set || '').toLowerCase()}|${collectorNumber || ''}`;
    if (seen.has(key)) {
      seen.get(key).quantity += quantity;
      continue;
    }

    const entry = { quantity, name, set: set || null, collectorNumber: collectorNumber || null };
    seen.set(key, entry);
    entries.push(entry);
  }

  return { entries, skipped };
}

/** Total card count across entries, counting quantity. */
export function countCards(entries) {
  return entries.reduce((total, entry) => total + entry.quantity, 0);
}

/**
 * Format a pile as a plain-text decklist that can be pasted back into Moxfield,
 * Archidekt, Arena, or MTGO without cleanup.
 */
export function formatDecklist(cards, options = {}) {
  const { includeSet = true, sort = 'name' } = options;

  const counts = new Map();
  for (const card of cards || []) {
    const name = card.name || 'Unknown card';
    const set = card.set || '';
    const key = `${name.toLowerCase()}|${set}`;
    if (counts.has(key)) {
      counts.get(key).quantity += 1;
      continue;
    }
    counts.set(key, {
      name,
      set,
      collectorNumber: card.collector_number || '',
      quantity: 1,
      cmc: typeof card.cmc === 'number' ? card.cmc : 0,
    });
  }

  const rows = [...counts.values()];

  if (sort === 'cmc') {
    rows.sort((a, b) => a.cmc - b.cmc || a.name.localeCompare(b.name));
  } else {
    rows.sort((a, b) => a.name.localeCompare(b.name));
  }

  return rows
    .map((row) => {
      const setPart = includeSet && row.set ? ` (${row.set.toUpperCase()})` : '';
      const collectorPart = includeSet && row.set && row.collectorNumber ? ` ${row.collectorNumber}` : '';
      return `${row.quantity} ${row.name}${setPart}${collectorPart}`;
    })
    .join('\n');
}

/**
 * Group resolved cards by a field, used for the import summary.
 */
export function summarizeBy(cards, field) {
  const summary = new Map();
  for (const card of cards || []) {
    const value = card[field] || 'unknown';
    summary.set(value, (summary.get(value) || 0) + 1);
  }
  return [...summary.entries()]
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => b.count - a.count);
}
