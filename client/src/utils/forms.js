/**
 * Copy field-level API errors (422 details) onto react-hook-form fields.
 * Returns true if at least one field error was applied.
 */
export function applyServerErrors(error, setError, fieldMap = {}) {
  let applied = false;
  for (const detail of error?.details || []) {
    const field = fieldMap[detail.field] || detail.field;
    if (field && field !== '_') {
      setError(field, { type: 'server', message: detail.message });
      applied = true;
    }
  }
  return applied;
}
