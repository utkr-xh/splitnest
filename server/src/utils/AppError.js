const CODE_BY_STATUS = {
  400: 'BAD_REQUEST',
  401: 'UNAUTHENTICATED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  422: 'VALIDATION_ERROR',
  429: 'RATE_LIMITED',
  500: 'INTERNAL',
};

/**
 * An expected, client-facing error. The central error handler turns it into
 * `{ success: false, error: { code, message, details } }` with the given status.
 */
class AppError extends Error {
  /**
   * @param {number} status HTTP status code
   * @param {string} message Human-readable message, safe to show to users
   * @param {{ code?: string, details?: Array<{ field: string, message: string }> }} [options]
   */
  constructor(status, message, { code, details } = {}) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code || CODE_BY_STATUS[status] || 'ERROR';
    this.details = details;
  }
}

module.exports = { AppError, CODE_BY_STATUS };
