/**
 * Validate request parts with zod schemas.
 * - body: replaced with the parsed (trimmed, defaulted, unknown-keys-stripped) value
 * - params / query: parsed values are stored on req.validated (Express 5 makes req.query read-only)
 * A ZodError is thrown on failure and turned into a 422 by the error handler.
 *
 * @param {{ body?: import('zod').ZodTypeAny, params?: import('zod').ZodTypeAny, query?: import('zod').ZodTypeAny }} schemas
 */
const validate = (schemas) => (req, res, next) => {
  req.validated = req.validated || {};
  if (schemas.params) req.validated.params = schemas.params.parse(req.params);
  if (schemas.query) req.validated.query = schemas.query.parse(req.query);
  if (schemas.body) req.body = schemas.body.parse(req.body ?? {});
  next();
};

module.exports = validate;
