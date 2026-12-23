// Tests for the Scryfall resolution step. `fetch` is stubbed so these run
// offline and assert the request shape rather than the network.
import { importDecklist } from './decklistImportService';

const originalFetch = global.fetch;

function mockFetchOnce(body) {
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => body,
  });
}

afterEach(() => {
  global.fetch = originalFetch;
  jest.restoreAllMocks();
});

describe('importDecklist', () => {
  it('requests the front face of a double-faced card', async () => {
    mockFetchOnce({
      data: [
        {
          name: 'Hela, Mistress of Darkness // Dark Tutor',
          set: 'mdd',
          collector_number: '106',
          type_line: 'Legendary Creature — God',
        },
      ],
      not_found: [],
    });

    const result = await importDecklist('1 Hela, Mistress of Darkness // Dark Tutor');

    const [, options] = global.fetch.mock.calls[0];
    const sent = JSON.parse(options.body);
    expect(sent.identifiers).toEqual([{ name: 'Hela, Mistress of Darkness' }]);
    expect(result.notFound).toEqual([]);
    expect(result.cards).toHaveLength(1);
    expect(result.cards[0].quantity).toBe(1);
  });

  it('assigns the requested quantity to each resolved card', async () => {
    mockFetchOnce({
      data: [
        { name: 'Lightning Bolt', set: 'sta', collector_number: '42', type_line: 'Instant' },
        { name: 'Sol Ring', set: 'c21', collector_number: '263', type_line: 'Artifact' },
      ],
      not_found: [],
    });

    const result = await importDecklist('4 Lightning Bolt\n2 Sol Ring');
    const byName = Object.fromEntries(result.cards.map((card) => [card.name, card.quantity]));

    expect(byName['Lightning Bolt']).toBe(4);
    expect(byName['Sol Ring']).toBe(2);
    expect(result.resolvedCount).toBe(6);
  });

  it('reports cards Scryfall could not find by the name the user typed', async () => {
    mockFetchOnce({
      data: [],
      not_found: [{ name: 'Not A Real Card' }],
    });

    const result = await importDecklist('1 Not A Real Card');
    expect(result.notFound).toEqual(['Not A Real Card']);
    expect(result.cards).toHaveLength(0);
  });

  it('prefers an exact printing when set and collector number are given', async () => {
    mockFetchOnce({
      data: [{ name: 'Sol Ring', set: 'c21', collector_number: '263', type_line: 'Artifact' }],
      not_found: [],
    });

    await importDecklist('1 Sol Ring (C21) 263');

    const [, options] = global.fetch.mock.calls[0];
    const sent = JSON.parse(options.body);
    expect(sent.identifiers).toEqual([{ set: 'c21', collector_number: '263' }]);
  });

  it('returns early without calling the network for empty input', async () => {
    global.fetch = jest.fn();
    const result = await importDecklist('   ');
    expect(global.fetch).not.toHaveBeenCalled();
    expect(result.cards).toHaveLength(0);
    expect(result.requestedCount).toBe(0);
  });

  it('surfaces a rate limit as a readable error', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 429,
      json: async () => ({}),
    });

    await expect(importDecklist('1 Sol Ring')).rejects.toThrow(/rate limit/i);
  });
});
