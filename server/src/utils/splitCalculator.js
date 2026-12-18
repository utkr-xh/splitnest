const { AppError } = require('./AppError');
const { sum, formatPaise } = require('./money');

/**
 * Split a total equally. Leftover paise (0..n-1) go one each to the first participants,
 * so the parts always add up to exactly the total.
 * Example: 10000 paise / 3 -> [3334, 3333, 3333].
 *
 * @param {number} totalPaise
 * @param {string[]} userIds
 * @returns {{ user: string, amountPaise: number }[]}
 */
function splitEqual(totalPaise, userIds) {
  if (userIds.length === 0) {
    throw new AppError(422, 'At least one participant is required');
  }
  const base = Math.floor(totalPaise / userIds.length);
  let remainder = totalPaise - base * userIds.length;

  return userIds.map((user) => {
    const extra = remainder > 0 ? 1 : 0;
    remainder -= extra;
    return { user, amountPaise: base + extra };
  });
}

/**
 * Split a total by weights using the largest-remainder method:
 * 1. Give everyone floor(total * shares / totalShares).
 * 2. Give the leftover paise, one each, to the people with the largest discarded remainders.
 * All arithmetic is on integers, so there is no floating-point drift.
 *
 * @param {number} totalPaise
 * @param {{ user: string, shares: number }[]} items
 * @returns {{ user: string, shares: number, amountPaise: number }[]}
 */
function splitByShares(totalPaise, items) {
  if (items.length === 0) {
    throw new AppError(422, 'At least one participant is required');
  }
  const totalShares = sum(items.map((item) => item.shares));
  if (totalShares <= 0) {
    throw new AppError(422, 'Total shares must be greater than zero');
  }

  const parts = items.map((item, index) => {
    const numerator = totalPaise * item.shares;
    return {
      index,
      amount: Math.floor(numerator / totalShares),
      remainder: numerator % totalShares,
    };
  });

  let leftover = totalPaise - sum(parts.map((part) => part.amount));
  // Largest remainder first; ties broken by original order so results are deterministic.
  const byRemainder = [...parts].sort((a, b) => b.remainder - a.remainder || a.index - b.index);
  for (const part of byRemainder) {
    if (leftover === 0) break;
    part.amount += 1;
    leftover -= 1;
  }

  return items.map((item, index) => ({
    user: item.user,
    shares: item.shares,
    amountPaise: parts[index].amount,
  }));
}

/**
 * Exact amounts must add up to the expense total.
 * @param {number} totalPaise
 * @param {{ user: string, amountPaise: number }[]} splits
 */
function validateExact(totalPaise, splits) {
  const assigned = sum(splits.map((split) => split.amountPaise));
  if (assigned !== totalPaise) {
    throw new AppError(422, 'Splits must add up to the total amount', {
      details: [
        {
          field: 'splits',
          message: `Splits total ${formatPaise(assigned)} but amount is ${formatPaise(totalPaise)}`,
        },
      ],
    });
  }
  return splits.map(({ user, amountPaise }) => ({ user, amountPaise }));
}

/**
 * Turn the client's split input into the final stored splits.
 * @param {'equal'|'exact'|'shares'} splitType
 * @param {number} totalPaise
 * @param {{ user: string, amountPaise?: number, shares?: number }[]} splits
 */
function computeSplits(splitType, totalPaise, splits) {
  switch (splitType) {
    case 'equal':
      return splitEqual(totalPaise, splits.map((split) => split.user));
    case 'exact':
      return validateExact(totalPaise, splits);
    case 'shares':
      return splitByShares(totalPaise, splits);
    default:
      throw new AppError(422, `Unknown split type "${splitType}"`);
  }
}

module.exports = { splitEqual, splitByShares, validateExact, computeSplits };
