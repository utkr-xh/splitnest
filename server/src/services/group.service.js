const Group = require('../models/Group');
const Expense = require('../models/Expense');
const Settlement = require('../models/Settlement');
const { AppError } = require('../utils/AppError');
const { generateJoinCode } = require('../utils/joinCode');
const { formatPaise } = require('../utils/money');
const balanceService = require('./balance.service');

const MAX_JOIN_CODE_ATTEMPTS = 5;

async function createGroup(userId, { name, emoji, currency }) {
  // A random 6-char code can collide with an existing one; the unique index catches
  // that (E11000) and we simply retry with a new code.
  for (let attempt = 1; attempt <= MAX_JOIN_CODE_ATTEMPTS; attempt += 1) {
    try {
      return await Group.create({
        name,
        emoji,
        currency,
        joinCode: generateJoinCode(),
        members: [userId],
        createdBy: userId,
      });
    } catch (err) {
      const isJoinCodeClash = err.code === 11000 && err.keyPattern && err.keyPattern.joinCode;
      if (!isJoinCodeClash || attempt === MAX_JOIN_CODE_ATTEMPTS) throw err;
    }
  }
  throw new AppError(500, 'Could not generate a unique join code');
}

/** The user's groups, newest first, each with the user's own balance. */
async function listGroupsForUser(userId) {
  const groups = await Group.find({ members: userId }).sort({ updatedAt: -1 });
  return Promise.all(
    groups.map(async (group) => ({
      _id: group._id,
      name: group.name,
      emoji: group.emoji,
      currency: group.currency,
      memberCount: group.members.length,
      myBalancePaise: await balanceService.getUserBalance(group._id, userId),
    })),
  );
}

async function getGroupDetails(group) {
  await group.populate('members', 'name email');
  return group;
}

async function joinGroup(userId, joinCode) {
  const group = await Group.findOne({ joinCode });
  if (!group) {
    throw new AppError(404, 'No group found with that join code');
  }
  if (group.hasMember(userId)) {
    throw new AppError(409, 'You are already a member of this group');
  }
  // $addToSet keeps this safe even if the same request is sent twice concurrently.
  const updated = await Group.findByIdAndUpdate(group._id, { $addToSet: { members: userId } }, { new: true });
  return updated.populate('members', 'name email');
}

async function updateGroup(group, changes) {
  Object.assign(group, changes);
  await group.save();
  return group.populate('members', 'name email');
}

/** A member can only leave once they are fully settled up. The last member out deletes the group. */
async function leaveGroup(group, userId) {
  const balance = await balanceService.getUserBalance(group._id, userId);
  if (balance !== 0) {
    const direction = balance > 0 ? 'are owed' : 'owe';
    throw new AppError(409, `Settle up first — you ${direction} ${formatPaise(Math.abs(balance), group.currency)}`);
  }

  const remaining = group.members.filter((member) => String(member) !== String(userId));
  if (remaining.length === 0) {
    await Promise.all([
      Expense.deleteMany({ group: group._id }),
      Settlement.deleteMany({ group: group._id }),
      Group.deleteOne({ _id: group._id }),
    ]);
    return { deleted: true };
  }

  await Group.updateOne({ _id: group._id }, { $pull: { members: userId } });
  return { deleted: false };
}

module.exports = { createGroup, listGroupsForUser, getGroupDetails, joinGroup, updateGroup, leaveGroup };
