import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { SPACE_CHANGE_EVENT, readSpace, readUnit, saveSpace } from '../assets/fit-preferences.js';

beforeEach(() => {
  const values = new Map();
  globalThis.document = new EventTarget();
  globalThis.localStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
});

test('space: is read back as saved', () => {
  saveSpace({ width: 200, depth: 100 });
  assert.deepEqual(readSpace(), { width: 200, depth: 100 });
});

test('space: drops values that are not a size', () => {
  saveSpace({ width: 200, depth: NaN });
  assert.deepEqual(readSpace(), { width: 200 });
  localStorage.setItem('fit-check-space', '{"width":-5,"depth":"abc"}');
  assert.deepEqual(readSpace(), {});
});

test('space: broken JSON reads as empty', () => {
  for (const value of ['{oops', 'null', '5']) {
    localStorage.setItem('fit-check-space', value);
    assert.deepEqual(readSpace(), {});
  }
});

test('blocked storage: saving still announces the change', () => {
  const blocked = () => {
    throw new Error('blocked');
  };
  globalThis.localStorage = { getItem: blocked, setItem: blocked };
  let received;
  document.addEventListener(SPACE_CHANGE_EVENT, (event) => (received = event.detail.space));

  saveSpace({ width: 200, depth: 100 });
  assert.deepEqual(received, { width: 200, depth: 100 });
  assert.deepEqual(readSpace(), {});
});

test('unit: unknown values are ignored', () => {
  localStorage.setItem('product-specs-unit', 'furlongs');
  assert.equal(readUnit(), null);
  localStorage.setItem('product-specs-unit', 'imperial');
  assert.equal(readUnit(), 'imperial');
});
