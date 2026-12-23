import { parseDecklist, formatDecklist, countCards } from './decklistParser';

describe('parseDecklist', () => {
  it('parses plain quantity and name lines', () => {
    const { entries } = parseDecklist('4 Lightning Bolt\n2 Sol Ring');
    expect(entries).toHaveLength(2);
    expect(entries[0]).toMatchObject({ quantity: 4, name: 'Lightning Bolt' });
    expect(entries[1]).toMatchObject({ quantity: 2, name: 'Sol Ring' });
  });

  it('accepts the 4x form and defaults missing quantities to 1', () => {
    const { entries } = parseDecklist('4x Counterspell\nSol Ring');
    expect(entries[0]).toMatchObject({ quantity: 4, name: 'Counterspell' });
    expect(entries[1]).toMatchObject({ quantity: 1, name: 'Sol Ring' });
  });

  it('reads set codes, collector numbers, and foil markers', () => {
    const { entries } = parseDecklist('1 Sol Ring (C21) 263 *F*');
    expect(entries[0]).toMatchObject({
      quantity: 1,
      name: 'Sol Ring',
      set: 'C21',
      collectorNumber: '263',
    });
  });

  it('skips section headers without dropping cards', () => {
    const text = ['Commander', '1 Kenrith, the Returned King', '', 'Deck', '4 Lightning Bolt', 'Sideboard', '2 Pyroblast'].join('\n');
    const { entries } = parseDecklist(text);
    expect(entries.map((entry) => entry.name)).toEqual([
      'Kenrith, the Returned King',
      'Lightning Bolt',
      'Pyroblast',
    ]);
  });

  it('ignores comment and about lines', () => {
    const text = ['// exported deck', 'About', 'Name My Deck', '1 Sol Ring'].join('\n');
    const { entries } = parseDecklist(text);
    expect(entries).toHaveLength(1);
    expect(entries[0].name).toBe('Sol Ring');
  });

  it('merges duplicate entries of the same printing', () => {
    const { entries } = parseDecklist('2 Lightning Bolt\n2 Lightning Bolt');
    expect(entries).toHaveLength(1);
    expect(entries[0].quantity).toBe(4);
  });

  it('keeps different printings of the same card separate', () => {
    const { entries } = parseDecklist('1 Sol Ring (C21) 263\n1 Sol Ring (LTC) 284');
    expect(entries).toHaveLength(2);
    expect(entries.every((entry) => entry.name === 'Sol Ring')).toBe(true);
  });

  it('keeps double-faced card names intact instead of truncating at the //', () => {
    const { entries } = parseDecklist('1 Hela, Mistress of Darkness // Dark Tutor');
    expect(entries[0].name).toBe('Hela, Mistress of Darkness // Dark Tutor');
  });

  it('still treats a leading // as a comment', () => {
    const { entries } = parseDecklist('// exported from Moxfield\n1 Sol Ring');
    expect(entries).toHaveLength(1);
    expect(entries[0].name).toBe('Sol Ring');
  });

  it('counts cards by quantity', () => {
    const { entries } = parseDecklist('4 Lightning Bolt\n2 Sol Ring');
    expect(countCards(entries)).toBe(6);
  });

  it('returns no entries for empty input', () => {
    expect(parseDecklist('').entries).toHaveLength(0);
    expect(parseDecklist('   \n\n  ').entries).toHaveLength(0);
  });
});

describe('formatDecklist', () => {
  const cards = [
    { name: 'Lightning Bolt', set: 'sta', collector_number: '42', cmc: 1 },
    { name: 'Lightning Bolt', set: 'sta', collector_number: '42', cmc: 1 },
    { name: 'Sol Ring', set: 'c21', collector_number: '263', cmc: 1 },
    { name: 'Counterspell', set: 'mh2', collector_number: '267', cmc: 2 },
  ];

  it('aggregates duplicate cards into a single quantity line', () => {
    const output = formatDecklist(cards);
    expect(output).toContain('2 Lightning Bolt (STA) 42');
    expect(output).toContain('1 Sol Ring (C21) 263');
  });

  it('sorts by name by default', () => {
    const lines = formatDecklist(cards).split('\n');
    expect(lines[0]).toContain('Counterspell');
    expect(lines[1]).toContain('Lightning Bolt');
    expect(lines[2]).toContain('Sol Ring');
  });

  it('omits set codes when asked', () => {
    const output = formatDecklist(cards, { includeSet: false });
    expect(output).toContain('2 Lightning Bolt');
    expect(output).not.toContain('(STA)');
  });

  it('round-trips through the parser', () => {
    const formatted = formatDecklist(cards, { includeSet: false });
    const { entries } = parseDecklist(formatted);
    expect(countCards(entries)).toBe(4);
  });

  it('handles an empty pile', () => {
    expect(formatDecklist([])).toBe('');
  });
});
