const mongoose = require('mongoose');
const Expense = require('../models/Expense');
const Settlement = require('../models/Settlement');
const User = require('../models/User');

/**
 * Net balance per user in a group, in paise.
 *   expense:    payer += amount, every split user -= their share
 *   settlement: from += amount (paid off debt), to -= amount (got paid back)
 * Positive = the group owes you; negative = you owe the group. The sum over all users is always 0.
 *
 * Balances are computed on demand rather than stored, so they can never drift out of sync.
 *
 * @param {string|mongoose.Types.ObjectId} groupId
 * @returns {Promise<Map<string, number>>}
 */
async function computeNetMap(groupId) {
  const group = new mongoose.Types.ObjectId(String(groupId));

  const [expenseNets, settlementNets] = await Promise.all([
    Expense.aggregate([
      { $match: { group } },
      {
        $project: {
          entries: {
            $concatArrays: [
              [{ user: '$paidBy', value: '$amountPaise' }],
              {
                $map: {
                  input: '$splits',
                  as: 'split',
                  in: { user: '$$split.user', value: { $multiply: ['$$split.amountPaise', -1] } },
                },
              },
            ],
          },
        },
      },
      { $unwind: '$entries' },
      { $group: { _id: '$entries.user', net: { $sum: '$entries.value' } } },
    ]),
    Settlement.aggregate([
      { $match: { group } },
      {
        $project: {
          entries: [
            { user: '$from', value: '$amountPaise' },
            { user: '$to', value: { $multiply: ['$amountPaise', -1] } },
          ],
        },
      },
      { $unwind: '$entries' },
      { $group: { _id: '$entries.user', net: { $sum: '$entries.value' } } },
    ]),
  ]);

  const nets = new Map();
  for (const row of [...expenseNets, ...settlementNets]) {
    const key = String(row._id);
    nets.set(key, (nets.get(key) || 0) + row.net);
  }
  return nets;
}

/**
 * Balances for every current member (members with no activity show 0), plus any
 * former member who still has a non-zero balance.
 * @param {import('mongoose').Document & { _id: any, members: any[] }} group
 * @returns {Promise<{ user: { _id: string, name: string }, netPaise: number }[]>}
 */
async function getGroupBalances(group) {
  const nets = await computeNetMap(group._id);
  const userIds = new Set(group.members.map((member) => String(member._id || member)));
  for (const [userId, net] of nets) {
    if (net !== 0) userIds.add(userId);
  }

  const users = await User.find({ _id: { $in: [...userIds] } }).select('name');
  const nameById = new Map(users.map((user) => [String(user._id), user.name]));

  return [...userIds]
    .map((id) => ({ user: { _id: id, name: nameById.get(id) || 'Former member' }, netPaise: nets.get(id) || 0 }))
    .sort((a, b) => b.netPaise - a.netPaise);
}

/** @returns {Promise<number>} the user's net balance in the group */
async function getUserBalance(groupId, userId) {
  const nets = await computeNetMap(groupId);
  return nets.get(String(userId)) || 0;
}

module.exports = { computeNetMap, getGroupBalances, getUserBalance };
