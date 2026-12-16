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

/**
 * The CSS transform that shrinks and moves box `to` so it sits exactly over
 * box `from`, assuming `transform-origin: 0 0`. Used to zoom the clue card
 * out of the tile that was clicked. Boxes are DOMRect-like
 * ({ left, top, width, height }). Returns null if either box has no size,
 * e.g. a tile on the board that isn't showing.
 *
 * @returns {string | null}
 */
export function transformBetween(from, to) {
  const sized = (box) => box?.width > 0 && box?.height > 0;
  if (!sized(from) || !sized(to)) return null;
  const scaleX = from.width / to.width;
  const scaleY = from.height / to.height;
  return `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${scaleX}, ${scaleY})`;
}
