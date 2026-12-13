/**
 * The shopper's unit and space, shared by the specifications, the fit check and the space
 * finder, and kept for later pages. Sizes are in centimetres.
 *
 * @typedef {{ width?: number, depth?: number }} Space
 */

export const UNITS = ['metric', 'imperial'];
export const UNIT_CHANGE_EVENT = 'product-specs:unit-change';
export const SPACE_CHANGE_EVENT = 'fit-preferences:space-change';

const UNIT_KEY = 'product-specs-unit';
const SPACE_KEY = 'fit-check-space';

/** @returns {string | null} */
export function readUnit() {
  const unit = read(UNIT_KEY);
  return unit && UNITS.includes(unit) ? unit : null;
}

/** @param {string} unit */
export function saveUnit(unit) {
  write(UNIT_KEY, unit);
  document.dispatchEvent(new CustomEvent(UNIT_CHANGE_EVENT, { detail: { unit } }));
}

/** @returns {Space} */
export function readSpace() {
  try {
    return onlySizes(JSON.parse(read(SPACE_KEY) ?? '{}'));
  } catch {
    return {};
  }
}

/** @param {Space} space */
export function saveSpace(space) {
  const sizes = onlySizes(space);
  write(SPACE_KEY, JSON.stringify(sizes));
  document.dispatchEvent(new CustomEvent(SPACE_CHANGE_EVENT, { detail: { space: sizes } }));
}

/**
 * Keeps the sides that are a real size.
 * @param {any} value
 * @returns {Space}
 */
function onlySizes(value) {
  /** @type {Space} */
  const space = {};
  if (Number.isFinite(value?.width) && value.width > 0) space.width = value.width;
  if (Number.isFinite(value?.depth) && value.depth > 0) space.depth = value.depth;
  return space;
}

/** @param {string} key */
function read(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/**
 * @param {string} key
 * @param {string} value
 */
function write(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage can be unavailable (private mode). The choice still works for this page.
  }
}
