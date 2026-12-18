import { formatMoney, toPaise } from '../src/utils/money';
import { buildSplits } from '../src/utils/buildSplits';

describe('toPaise', () => {
  it.each([
    ['100', 10000],
    ['1,234.5', 123450],
    ['₹ 99.99', 9999],
    ['0.29', 29], // 0.29 * 100 is 28.999… in floating point — must not lose a paisa
    ['4100.', 410000],
  ])('parses %s', (input, expected) => {
    expect(toPaise(input)).toBe(expected);
  });

  it.each(['', 'abc', '1.234', '-5', '1e3'])('rejects %s', (input) => {
    expect(toPaise(input)).toBeNull();
  });
});

describe('formatMoney', () => {
  it('formats paise in Indian notation', () => {
    expect(formatMoney(12345678)).toBe('₹1,23,456.78');
  });
});

describe('buildSplits', () => {
  const rows = [
    { userId: 'a', included: true, exact: '600', shares: 2 },
    { userId: 'b', included: true, exact: '399', shares: 1 },
    { userId: 'c', included: false, exact: '', shares: 1 },
  ];

  it('previews an equal split across included people only', () => {
    const result = buildSplits('equal', 1001, rows);
    expect(result.error).toBeNull();
    expect(result.splits).toEqual([{ user: 'a' }, { user: 'b' }]);
    expect(result.previews).toEqual({ a: 501, b: 500 });
  });

  it('reports what is left to assign in exact mode', () => {
    const result = buildSplits('exact', 99900, rows);
    expect(result.remainingPaise).toBe(0);
    expect(result.error).toBeNull();

    const short = buildSplits('exact', 100000, rows);
    expect(short.remainingPaise).toBe(100);
    expect(short.error).toBe('Assign the remaining amount');
  });

  it('builds a shares payload', () => {
    const result = buildSplits('shares', 300, rows);
    expect(result.splits).toEqual([
      { user: 'a', shares: 2 },
      { user: 'b', shares: 1 },
    ]);
    expect(result.previews).toEqual({ a: 200, b: 100 });
  });

  it('requires at least one person', () => {
    expect(buildSplits('equal', 100, rows.map((r) => ({ ...r, included: false }))).error).toMatch(/at least one/);
  });
});
