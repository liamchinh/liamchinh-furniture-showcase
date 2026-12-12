import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkSpace, checkDoorway } from '../assets/fit-math.js';

const sofa = { width: 180, depth: 92, height: 82 };

test('space: fits and reports the room left', () => {
  assert.deepEqual(checkSpace(sofa, { width: 200, depth: 100 }), {
    fits: true,
    turned: false,
    spare: { width: 20, depth: 8 },
    over: 0,
  });
});

test('space: fits only when turned 90 degrees', () => {
  const result = checkSpace(sofa, { width: 100, depth: 200 });
  assert.equal(result.fits, true);
  assert.equal(result.turned, true);
  assert.deepEqual(result.spare, { width: 8, depth: 20 });
});

test('space: reports the smallest overflow of both directions', () => {
  const result = checkSpace(sofa, { width: 90, depth: 170 });
  assert.equal(result.fits, false);
  assert.equal(result.over, 10);
});

test('space: height counts only when given', () => {
  assert.equal(checkSpace(sofa, { width: 200, depth: 100, height: 80 }).fits, false);
  assert.equal(checkSpace(sofa, { width: 200, depth: 100, height: 80 }).over, 2);
  assert.equal(checkSpace(sofa, { width: 200, depth: 100, height: undefined }).fits, true);
});

test('doorway: compares the two smallest sides, in either direction', () => {
  assert.deepEqual(checkDoorway(sofa, { width: 80, height: 200 }), { fits: false, spare: 0, over: 2 });
  assert.deepEqual(checkDoorway(sofa, { width: 90, height: 200 }), { fits: true, spare: 8, over: 0 });
  assert.equal(checkDoorway(sofa, { width: 200, height: 90 }).fits, true);
});

test('doorway: spare is the tighter of the two sides', () => {
  assert.equal(checkDoorway(sofa, { width: 90, height: 95 }).spare, 3);
});

test('an exact match fits, also after rounding to a tenth of an inch', () => {
  assert.equal(checkSpace(sofa, { width: 180, depth: 92 }).fits, true);
  // 92 cm shows as 36.2 in, which is 91.948 cm
  const result = checkSpace(sofa, { width: 80 * 2.54, depth: 36.2 * 2.54 });
  assert.equal(result.fits, true);
  assert.equal(result.spare.depth, 0);
});
