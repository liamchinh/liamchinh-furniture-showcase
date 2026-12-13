/**
 * Checks whether a product fits a space or a doorway. Every value is in centimetres.
 *
 * @typedef {{ width: number, depth: number, height: number }} Size
 * @typedef {{ options: string[], width: number, depth: number }} VariantSize
 */

const CM_PER_INCH = 2.54;

// Half of the 0.1 in shown on the page, so a size typed as displayed still fits
const TOLERANCE = 0.13;

/**
 * @param {number} value
 * @param {string} unit - `metric` or `imperial`.
 */
export function toCm(value, unit) {
  return unit === 'imperial' ? value * CM_PER_INCH : value;
}

/**
 * Rounds to one decimal, like the specifications.
 * @param {number} cm
 * @param {string} unit - `metric` or `imperial`.
 */
export function fromCm(cm, unit) {
  return Math.round((unit === 'imperial' ? cm / CM_PER_INCH : cm) * 10) / 10;
}

/**
 * Tries the product as it is and turned 90 degrees, and keeps the better direction.
 * @param {Pick<Size, 'width' | 'depth'> & { height?: number }} item - Height is needed when the space has one.
 * @param {{ width: number, depth: number, height?: number }} space - Height is optional.
 */
export function checkSpace(item, space) {
  const straight = place(item.width, item.depth, item, space);
  const turned = place(item.depth, item.width, item, space);
  const useTurned = turned.over < straight.over;

  return { ...(useTurned ? turned : straight), turned: useTurned };
}

/**
 * Sums up how the variants of one product fit a space, by width and depth.
 * @param {VariantSize[]} variants
 * @param {{ width: number, depth: number }} space
 * @returns {{ status: 'fits' | 'turned' | 'some' | 'too-big', value: string | null, over: number }}
 *   `value` is the option value that fits when only some do. `over` is for the closest variant.
 */
export function summarizeFit(variants, space) {
  const results = variants.map((variant) => ({ ...checkSpace(variant, space), options: variant.options }));
  const fitting = results.filter(({ fits }) => fits);

  if (fitting.length === 0) {
    return { status: 'too-big', value: null, over: Math.min(...results.map(({ over }) => over)) };
  }
  if (fitting.length < results.length) {
    const others = results.filter(({ fits }) => !fits);
    return { status: 'some', value: sharedOption(fitting, others), over: 0 };
  }
  return { status: fitting.some(({ turned }) => turned) ? 'turned' : 'fits', value: null, over: 0 };
}

/**
 * The option value that every fitting variant has and no other variant has.
 * @param {{ options: string[] }[]} fitting
 * @param {{ options: string[] }[]} others
 */
function sharedOption(fitting, others) {
  const value = fitting[0]?.options.find(
    (option, index) =>
      fitting.every(({ options }) => options[index] === option) &&
      others.every(({ options }) => options[index] !== option)
  );
  return value ?? null;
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
 * @param {{ height?: number }} item
 * @param {{ width: number, depth: number, height?: number }} space
 */
function place(width, depth, item, space) {
  const gaps = [space.width - width, space.depth - depth];
  if (space.height !== undefined) gaps.push(space.height - (item.height ?? 0));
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
