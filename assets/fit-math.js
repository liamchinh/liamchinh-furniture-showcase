/**
 * Checks whether a product fits a space or a doorway. Every value is in centimetres.
 *
 * @typedef {{ width: number, depth: number, height: number }} Size
 */

// Half of the 0.1 in shown on the page, so a size typed as displayed still fits
const TOLERANCE = 0.13;

/**
 * Tries the product as it is and turned 90 degrees, and keeps the better direction.
 * @param {Size} item
 * @param {{ width: number, depth: number, height?: number }} space - Height is optional.
 */
export function checkSpace(item, space) {
  const straight = place(item.width, item.depth, item, space);
  const turned = place(item.depth, item.width, item, space);
  const useTurned = turned.over < straight.over;

  return { ...(useTurned ? turned : straight), turned: useTurned };
}

/**
 * A product goes through a doorway end first, so only its two smallest sides matter.
 * @param {Size} item
 * @param {{ width: number, height: number }} doorway
 */
export function checkDoorway(item, doorway) {
  const [small = 0, medium = 0] = [item.width, item.depth, item.height].sort((a, b) => a - b);
  const gap = Math.min(
    Math.min(doorway.width, doorway.height) - small,
    Math.max(doorway.width, doorway.height) - medium
  );

  return { fits: overflow(gap) === 0, spare: Math.max(0, gap), over: overflow(gap) };
}

/**
 * @param {number} width - Product side along the width of the space.
 * @param {number} depth - Product side along the depth of the space.
 * @param {Size} item
 * @param {{ width: number, depth: number, height?: number }} space
 */
function place(width, depth, item, space) {
  const gaps = [space.width - width, space.depth - depth];
  if (space.height !== undefined) gaps.push(space.height - item.height);
  const over = overflow(Math.min(...gaps));

  return {
    fits: over === 0,
    spare: { width: Math.max(0, space.width - width), depth: Math.max(0, space.depth - depth) },
    over,
  };
}

/** @param {number} gap */
function overflow(gap) {
  return gap < -TOLERANCE ? -gap : 0;
}
