/**
 * How many columns to use so `count` items fill their rows evenly instead of
 * leaving a lonely short row (10 teams → 2 rows of 5, not 8 + 2).
 *
 * @param {number} count items to lay out
 * @param {number} maxColumns the most columns that fit
 */
export function balancedColumns(count, maxColumns) {
  const max = Math.max(1, Math.floor(maxColumns) || 1);
  if (!(count > 0)) return 1;
  const rows = Math.ceil(count / max);
  return Math.ceil(count / rows);
}
