/**
 * Suggest payments that bring every balance to zero (greedy "minimum cash flow").
 *
 * Repeatedly match the person who owes the most with the person who is owed the most,
 * and transfer the smaller of the two amounts. Each step zeroes at least one person,
 * so the result has at most n - 1 transfers.
 *
 * Finding the true minimum number of transfers is NP-hard (it reduces to subset-sum),
 * so this greedy approach is a well-known, practical approximation — optimal in most real groups.
 *
 * @param {{ user: string, netPaise: number }[]} balances  positive = is owed, negative = owes; must sum to 0
 * @returns {{ from: string, to: string, amountPaise: number }[]}
 */
function suggestSettlements(balances) {
  const creditors = balances
    .filter((b) => b.netPaise > 0)
    .map((b) => ({ user: b.user, amount: b.netPaise }));
  const debtors = balances
    .filter((b) => b.netPaise < 0)
    .map((b) => ({ user: b.user, amount: -b.netPaise }));

  const byAmountDesc = (a, b) => b.amount - a.amount;
  const transfers = [];

  while (creditors.length > 0 && debtors.length > 0) {
    creditors.sort(byAmountDesc);
    debtors.sort(byAmountDesc);

    const creditor = creditors[0];
    const debtor = debtors[0];
    const amount = Math.min(creditor.amount, debtor.amount);

    transfers.push({ from: debtor.user, to: creditor.user, amountPaise: amount });
    creditor.amount -= amount;
    debtor.amount -= amount;

    if (creditor.amount === 0) creditors.shift();
    if (debtor.amount === 0) debtors.shift();
  }

  return transfers;
}

module.exports = { suggestSettlements };
