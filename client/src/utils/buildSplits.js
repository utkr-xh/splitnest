import { toPaise } from './money';
import { previewEqual, previewShares } from './splits';

/**
 * Turn the split rows in the expense form into the API's `splits` payload, and report
 * whether it's valid plus how much is left to assign (for the live "₹0 left" indicator).
 *
 * @param {'equal'|'exact'|'shares'} splitType
 * @param {number|null} totalPaise
 * @param {{ userId: string, included: boolean, exact: string, shares: string|number }[]} rows
 * @returns {{ splits: object[], previews: Record<string, number>, remainingPaise: number, error: string|null }}
 */
export function buildSplits(splitType, totalPaise, rows) {
  const included = rows.filter((row) => row.included);
  const result = { splits: [], previews: {}, remainingPaise: 0, error: null };

  if (included.length === 0) {
    result.error = 'Pick at least one person to split with';
    return result;
  }

  if (splitType === 'equal') {
    const parts = previewEqual(totalPaise || 0, included.length);
    included.forEach((row, i) => (result.previews[row.userId] = parts[i] || 0));
    result.splits = included.map((row) => ({ user: row.userId }));
    return result;
  }

  if (splitType === 'shares') {
    const shares = included.map((row) => Number(row.shares));
    if (shares.some((s) => !Number.isInteger(s) || s < 1)) {
      result.error = 'Shares must be whole numbers of at least 1';
      return result;
    }
    const parts = previewShares(totalPaise || 0, shares);
    included.forEach((row, i) => (result.previews[row.userId] = parts[i]));
    result.splits = included.map((row, i) => ({ user: row.userId, shares: shares[i] }));
    return result;
  }

  // exact
  const amounts = included.map((row) => (row.exact === '' ? 0 : toPaise(row.exact)));
  if (amounts.some((a) => a === null)) {
    result.error = 'Enter amounts like 250 or 250.50';
    return result;
  }
  included.forEach((row, i) => (result.previews[row.userId] = amounts[i]));
  const assigned = amounts.reduce((a, b) => a + b, 0);
  result.remainingPaise = (totalPaise || 0) - assigned;
  if (totalPaise && result.remainingPaise !== 0) {
    result.error = result.remainingPaise > 0 ? 'Assign the remaining amount' : 'You have assigned more than the total';
  }
  result.splits = included.map((row, i) => ({ user: row.userId, amountPaise: amounts[i] }));
  return result;
}
