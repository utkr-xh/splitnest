const { splitEqual, splitByShares, validateExact, computeSplits } = require('../../src/utils/splitCalculator');
const { AppError } = require('../../src/utils/AppError');

const total = (splits) => splits.reduce((sum, s) => sum + s.amountPaise, 0);

describe('splitEqual', () => {
  it('splits ₹100 between 3 people as 3334 / 3333 / 3333 paise', () => {
    const result = splitEqual(10000, ['a', 'b', 'c']);
    expect(result.map((s) => s.amountPaise)).toEqual([3334, 3333, 3333]);
    expect(total(result)).toBe(10000);
  });

  it('gives the whole amount to a single participant', () => {
    expect(splitEqual(999, ['a'])).toEqual([{ user: 'a', amountPaise: 999 }]);
  });

  it('handles an amount smaller than the number of people', () => {
    const result = splitEqual(2, ['a', 'b', 'c']);
    expect(result.map((s) => s.amountPaise)).toEqual([1, 1, 0]);
  });

  it('always adds up to the total (₹1..₹500, 1..9 people)', () => {
    for (let amount = 1; amount <= 50000; amount += 337) {
      for (let people = 1; people <= 9; people += 1) {
        const ids = Array.from({ length: people }, (_, i) => `u${i}`);
        const result = splitEqual(amount, ids);
        expect(total(result)).toBe(amount);
        const values = result.map((s) => s.amountPaise);
        expect(Math.max(...values) - Math.min(...values)).toBeLessThanOrEqual(1);
      }
    }
  });

  it('rejects an empty participant list', () => {
    expect(() => splitEqual(100, [])).toThrow(AppError);
  });
});

describe('splitByShares', () => {
  it('splits ₹4,100 in a 2:1:1:1 ratio', () => {
    const result = splitByShares(410000, [
      { user: 'a', shares: 2 },
      { user: 'b', shares: 1 },
      { user: 'c', shares: 1 },
      { user: 'd', shares: 1 },
    ]);
    expect(result.map((s) => s.amountPaise)).toEqual([164000, 82000, 82000, 82000]);
  });

  it('gives leftover paise to the largest remainders (₹1.00 in 1:1:1)', () => {
    const result = splitByShares(100, [
      { user: 'a', shares: 1 },
      { user: 'b', shares: 1 },
      { user: 'c', shares: 1 },
    ]);
    expect(result.map((s) => s.amountPaise)).toEqual([34, 33, 33]);
  });

  it('uses the largest remainder, not just the first person', () => {
    // 1000 * 1/7 = 142.86, 1000 * 6/7 = 857.14 -> the 1-share person has the bigger remainder.
    const result = splitByShares(1000, [
      { user: 'big', shares: 6 },
      { user: 'small', shares: 1 },
    ]);
    expect(result).toEqual([
      { user: 'big', shares: 6, amountPaise: 857 },
      { user: 'small', shares: 1, amountPaise: 143 },
    ]);
  });

  it('always adds up to the total for random share mixes', () => {
    for (let i = 0; i < 500; i += 1) {
      const amount = 1 + Math.floor(Math.random() * 1_000_000);
      const items = Array.from({ length: 1 + Math.floor(Math.random() * 8) }, (_, j) => ({
        user: `u${j}`,
        shares: 1 + Math.floor(Math.random() * 10),
      }));
      expect(total(splitByShares(amount, items))).toBe(amount);
    }
  });

  it('rejects zero total shares', () => {
    expect(() => splitByShares(100, [{ user: 'a', shares: 0 }])).toThrow('Total shares must be greater than zero');
  });
});

describe('validateExact', () => {
  it('accepts amounts that match the total', () => {
    const splits = [
      { user: 'a', amountPaise: 60000 },
      { user: 'b', amountPaise: 39900 },
    ];
    expect(validateExact(99900, splits)).toEqual(splits);
  });

  it.each([
    ['short', 90000],
    ['over', 100000],
  ])('rejects amounts that are %s', (_label, assigned) => {
    const splits = [
      { user: 'a', amountPaise: assigned - 10000 },
      { user: 'b', amountPaise: 10000 },
    ];
    try {
      validateExact(99900, splits);
      throw new Error('expected validateExact to throw');
    } catch (err) {
      expect(err).toBeInstanceOf(AppError);
      expect(err.status).toBe(422);
      expect(err.details[0].field).toBe('splits');
    }
  });
});

describe('computeSplits', () => {
  it('dispatches on split type', () => {
    expect(computeSplits('equal', 300, [{ user: 'a' }, { user: 'b' }])).toEqual([
      { user: 'a', amountPaise: 150 },
      { user: 'b', amountPaise: 150 },
    ]);
  });

  it('rejects an unknown split type', () => {
    expect(() => computeSplits('percent', 100, [{ user: 'a' }])).toThrow(AppError);
  });
});
