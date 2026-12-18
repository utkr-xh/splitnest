const Settlement = require('../models/Settlement');
const Expense = require('../models/Expense');
const { AppError } = require('../utils/AppError');
const { formatPaise } = require('../utils/money');
const { suggestSettlements } = require('../utils/settleUp');
const balanceService = require('./balance.service');
const { touchGroup } = require('./expense.service');

/** Suggested payments to settle the whole group, with names attached for display. */
async function getSuggestions(group) {
  const balances = await balanceService.getGroupBalances(group);
  const nameById = new Map(balances.map((b) => [b.user._id, b.user.name]));

  const transfers = suggestSettlements(balances.map((b) => ({ user: b.user._id, netPaise: b.netPaise })));
  return transfers.map((t) => ({
    from: { _id: t.from, name: nameById.get(t.from) },
    to: { _id: t.to, name: nameById.get(t.to) },
    amountPaise: t.amountPaise,
  }));
}

/**
 * Record a payment. Rules:
 *  - both people must be members
 *  - the payer must actually owe money, and can't pay more than they owe
 *  - the receiver must actually be owed money, and can't receive more than they're owed
 */
async function createSettlement(group, userId, { from, to, amountPaise, date }) {
  if (!group.hasMember(from) || !group.hasMember(to)) {
    throw new AppError(422, 'Both people must be members of this group');
  }

  const nets = await balanceService.computeNetMap(group._id);
  const owes = -(nets.get(String(from)) || 0);
  const owed = nets.get(String(to)) || 0;

  if (owes <= 0) {
    throw new AppError(422, 'This person does not owe anything in this group', {
      details: [{ field: 'from', message: 'Nothing to settle' }],
    });
  }
  if (owed <= 0) {
    throw new AppError(422, 'The receiver is not owed anything in this group', {
      details: [{ field: 'to', message: 'Nothing to receive' }],
    });
  }
  const maxAmount = Math.min(owes, owed);
  if (amountPaise > maxAmount) {
    throw new AppError(422, `Amount is more than what can be settled (${formatPaise(maxAmount, group.currency)})`, {
      details: [{ field: 'amountPaise', message: `Maximum is ${formatPaise(maxAmount, group.currency)}` }],
    });
  }

  const settlement = await Settlement.create({
    group: group._id,
    from,
    to,
    amountPaise,
    date: date || new Date(),
    createdBy: userId,
  });
  await touchGroup(group._id);
  return settlement.populate([
    { path: 'from', select: 'name' },
    { path: 'to', select: 'name' },
  ]);
}

/** Expenses and settlements merged into a single newest-first feed. */
async function getActivity(group, { limit }) {
  const [expenses, settlements] = await Promise.all([
    Expense.find({ group: group._id })
      .sort({ date: -1, createdAt: -1 })
      .limit(limit)
      .populate([
        { path: 'paidBy', select: 'name' },
        { path: 'splits.user', select: 'name' },
      ]),
    Settlement.find({ group: group._id })
      .sort({ date: -1, createdAt: -1 })
      .limit(limit)
      .populate([
        { path: 'from', select: 'name' },
        { path: 'to', select: 'name' },
      ]),
  ]);

  return [
    ...expenses.map((e) => ({ type: 'expense', _id: e._id, date: e.date, createdAt: e.createdAt, expense: e })),
    ...settlements.map((s) => ({ type: 'settlement', _id: s._id, date: s.date, createdAt: s.createdAt, settlement: s })),
  ]
    .sort((a, b) => b.date - a.date || b.createdAt - a.createdAt)
    .slice(0, limit);
}

module.exports = { getSuggestions, createSettlement, getActivity };
