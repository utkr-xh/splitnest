/**
 * Money helpers. The API works in integer paise; the UI shows rupees.
 */

/**
 * Parse what a user typed ("1,234.5", "₹ 99") into paise.
 * Returns null for anything that isn't a positive amount with at most 2 decimals.
 * @param {string|number} input
 * @returns {number|null}
 */
export function toPaise(input) {
  const cleaned = String(input ?? '').replace(/[₹,\s]/g, '');
  if (!/^\d+(\.\d{0,2})?$/.test(cleaned)) return null;
  const [rupees, decimals = ''] = cleaned.split('.');
  // Build the integer directly from the digits, avoiding float multiplication (0.29 * 100 = 28.999…).
  const paise = Number(rupees) * 100 + Number(decimals.padEnd(2, '0'));
  return Number.isSafeInteger(paise) ? paise : null;
}

/** 410000 -> "₹4,100.00" */
export function formatMoney(paise, currency = 'INR') {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency }).format((paise || 0) / 100);
}

/** 410000 -> "4100.00", for pre-filling inputs. */
export function paiseToInput(paise) {
  return ((paise || 0) / 100).toFixed(2);
}
