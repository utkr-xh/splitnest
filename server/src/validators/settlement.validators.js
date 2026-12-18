const { z, objectId, paise } = require('./common');

const createSettlementSchema = z
  .object({
    from: objectId,
    to: objectId,
    amountPaise: paise,
    date: z.coerce.date().optional(),
  })
  .refine((data) => data.from !== data.to, {
    path: ['to'],
    message: 'Payer and receiver must be different people',
  });

const activityQuery = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

module.exports = { createSettlementSchema, activityQuery };
