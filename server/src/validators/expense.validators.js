const { z, objectId, paise } = require('./common');
const { CATEGORIES, SPLIT_TYPES } = require('../models/Expense');

const splitInput = z.object({
  user: objectId,
  amountPaise: z.number().int('Split amounts must be whole paise').min(0).optional(),
  shares: z.number().int('Shares must be whole numbers').min(1, 'Shares must be at least 1').max(1000).optional(),
});

const expenseFields = {
  description: z.string().trim().min(1, 'Description is required').max(100),
  amountPaise: paise,
  paidBy: objectId,
  category: z.enum(CATEGORIES).default('other'),
  date: z.coerce.date().optional(),
  splitType: z.enum(SPLIT_TYPES),
  splits: z.array(splitInput).min(1, 'At least one participant is required').max(50),
};

/** Cross-field rules shared by create and (merged) update. */
function checkSplits(data, ctx) {
  const users = data.splits.map((split) => split.user);
  if (new Set(users).size !== users.length) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['splits'], message: 'A person appears twice in the split' });
  }
  if (data.splitType === 'exact' && data.splits.some((split) => split.amountPaise === undefined)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['splits'], message: 'Every person needs an amount for an exact split' });
  }
  if (data.splitType === 'shares' && data.splits.some((split) => split.shares === undefined)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['splits'], message: 'Every person needs a share count for a shares split' });
  }
}

const createExpenseSchema = z.object(expenseFields).superRefine(checkSplits);

// PATCH accepts any subset; the service merges it with the stored expense and
// re-validates the result with createExpenseSchema.
const updateExpenseSchema = z
  .object(expenseFields)
  .partial()
  .refine((data) => Object.keys(data).length > 0, { message: 'Provide at least one field to update' });

const listExpensesQuery = z.object({
  category: z.enum(CATEGORIES).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

module.exports = { createExpenseSchema, updateExpenseSchema, listExpensesQuery };
