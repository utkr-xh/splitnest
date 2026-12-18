/**
 * All money in SplitNest is stored and computed as integer paise (1 INR = 100 paise).
 * Floats cannot represent values like 0.1 exactly, so we never use them for money.
 */

/** @param {number[]} values */
const sum = (values) => values.reduce((total, value) => total + value, 0);

/**
 * Format paise for messages, e.g. 410000 -> "₹4,100.00".
 * @param {number} paise
 * @param {string} [currency]
 */
function formatPaise(paise, currency = 'INR') {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency }).format(paise / 100);
}

module.exports = { sum, formatPaise };
