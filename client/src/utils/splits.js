/**
 * Client-side split preview. Mirrors server/src/utils/splitCalculator.js so the form can show
 * each person's share live; the server always recomputes and is the source of truth.
 */

export function previewEqual(totalPaise, count) {
  if (!count || !totalPaise) return [];
  const base = Math.floor(totalPaise / count);
  let remainder = totalPaise - base * count;
  return Array.from({ length: count }, () => {
    const extra = remainder > 0 ? 1 : 0;
    remainder -= extra;
    return base + extra;
  });
}

export function previewShares(totalPaise, shares) {
  const totalShares = shares.reduce((a, b) => a + b, 0);
  if (!totalPaise || totalShares <= 0) return shares.map(() => 0);
  const parts = shares.map((s, index) => ({
    index,
    amount: Math.floor((totalPaise * s) / totalShares),
    remainder: (totalPaise * s) % totalShares,
  }));
  let leftover = totalPaise - parts.reduce((a, p) => a + p.amount, 0);
  [...parts]
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index)
    .forEach((part) => {
      if (leftover > 0) {
        part.amount += 1;
        leftover -= 1;
      }
    });
  return parts.map((p) => p.amount);
}

export const CATEGORIES = [
  { value: 'groceries', label: 'Groceries', icon: '🛒', color: '#14b8a6' },
  { value: 'utilities', label: 'Utilities', icon: '⚡', color: '#f59e0b' },
  { value: 'rent', label: 'Rent & home', icon: '🏠', color: '#6366f1' },
  { value: 'food', label: 'Food & drinks', icon: '🍕', color: '#ec4899' },
  { value: 'travel', label: 'Travel', icon: '✈️', color: '#0ea5e9' },
  { value: 'entertainment', label: 'Entertainment', icon: '🎬', color: '#8b5cf6' },
  { value: 'other', label: 'Other', icon: '📦', color: '#64748b' },
];

export const categoryOf = (value) => CATEGORIES.find((c) => c.value === value) || CATEGORIES.at(-1);
