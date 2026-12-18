const { z } = require('zod');

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');

const idParams = z.object({ id: objectId });

/** Money in paise: a positive whole number, capped to keep values sane. */
const paise = z
  .number({ invalid_type_error: 'Amount must be a number' })
  .int('Amount must be a whole number of paise')
  .positive('Amount must be greater than zero')
  .max(1_000_000_000, 'Amount is too large');

module.exports = { z, objectId, idParams, paise };
