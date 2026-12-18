const Expense = require('../models/Expense');
const Group = require('../models/Group');
const { AppError } = require('../utils/AppError');
const { computeSplits } = require('../utils/splitCalculator');
const { createExpenseSchema } = require('../validators/expense.validators');

const POPULATE = [
  { path: 'paidBy', select: 'name' },
  { path: 'splits.user', select: 'name' },
  { path: 'createdBy', select: 'name' },
];

/** Payer and everyone in the split must belong to the group. */
function assertParticipantsAreMembers(group, { paidBy, splits }) {
  if (!group.hasMember(paidBy)) {
    throw new AppError(422, 'The payer must be a member of this group', {
      details: [{ field: 'paidBy', message: 'Not a group member' }],
    });
  }
  const outsider = splits.find((split) => !group.hasMember(split.user));
  if (outsider) {
    throw new AppError(422, 'Everyone in the split must be a member of this group', {
      details: [{ field: 'splits', message: `User ${outsider.user} is not a group member` }],
    });
  }
}

/** Validated input -> the fields we store (final splits are computed here, never trusted from the client). */
function buildExpenseFields(group, input) {
  assertParticipantsAreMembers(group, input);
  return {
    description: input.description,
    amountPaise: input.amountPaise,
    paidBy: input.paidBy,
    category: input.category,
    date: input.date || new Date(),
    splitType: input.splitType,
    splits: computeSplits(input.splitType, input.amountPaise, input.splits),
  };
}

async function createExpense(group, userId, input) {
  const expense = await Expense.create({ ...buildExpenseFields(group, input), group: group._id, createdBy: userId });
  await touchGroup(group._id);
  return expense.populate(POPULATE);
}

async function listExpenses(group, { category, limit }) {
  const filter = { group: group._id };
  if (category) filter.category = category;
  return Expense.find(filter).sort({ date: -1, createdAt: -1 }).limit(limit).populate(POPULATE);
}

/**
 * Load an expense and check the user can see it (member of its group).
 * @returns {Promise<{ expense: any, group: any }>}
 */
async function getAccessibleExpense(expenseId, userId) {
  const expense = await Expense.findById(expenseId);
  if (!expense) throw new AppError(404, 'Expense not found');

  const group = await Group.findById(expense.group);
  if (!group || !group.hasMember(userId)) {
    throw new AppError(403, 'You are not a member of this group');
  }
  return { expense, group };
}

/** Only the person who added the expense, or the person who paid it, may change it. */
function assertCanModify(expense, userId) {
  const allowed = [String(expense.createdBy), String(expense.paidBy)];
  if (!allowed.includes(String(userId))) {
    throw new AppError(403, 'Only the person who added or paid for this expense can change it');
  }
}

async function getExpense(expenseId, userId) {
  const { expense } = await getAccessibleExpense(expenseId, userId);
  return expense.populate(POPULATE);
}

async function updateExpense(expenseId, userId, changes) {
  const { expense, group } = await getAccessibleExpense(expenseId, userId);
  assertCanModify(expense, userId);

  // Merge the patch with the stored values, then validate the result as if it were new.
  // e.g. changing only the amount of an "equal" expense re-splits it across the same people.
  const merged = createExpenseSchema.parse({
    description: expense.description,
    amountPaise: expense.amountPaise,
    paidBy: String(expense.paidBy),
    category: expense.category,
    date: expense.date,
    splitType: expense.splitType,
    splits: expense.splits.map((split) => ({
      user: String(split.user),
      amountPaise: split.amountPaise,
      ...(split.shares ? { shares: split.shares } : {}),
    })),
    ...changes,
  });

  expense.set(buildExpenseFields(group, merged));
  await expense.save();
  await touchGroup(group._id);
  return expense.populate(POPULATE);
}

async function deleteExpense(expenseId, userId) {
  const { expense, group } = await getAccessibleExpense(expenseId, userId);
  assertCanModify(expense, userId);
  await expense.deleteOne();
  await touchGroup(group._id);
}

/** Bump updatedAt so the dashboard lists recently active groups first. */
function touchGroup(groupId) {
  return Group.updateOne({ _id: groupId }, { $currentDate: { updatedAt: true } });
}

module.exports = { createExpense, listExpenses, getExpense, updateExpense, deleteExpense, touchGroup };
