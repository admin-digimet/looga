const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readChoice, saveChoice } = require('../lib/experience/selection.ts');
const storage = new Map();
global.sessionStorage = {
  getItem: (k) => storage.get(k),
  setItem: (k, v) => storage.set(k, v),
  removeItem: (k) => storage.delete(k),
};
const choice = {
  owner: 'a',
  at: Date.now(),
  ticket: 'ticket',
  quantity: 2,
  resume: false,
};
test('selection scoped by event and user', () => {
  saveChoice('e', choice);
  assert.deepEqual(readChoice('e', 'a'), choice);
  assert.equal(readChoice('e', 'b'), null);
  assert.equal(readChoice('other', 'a'), null);
});
test('invalid and expired selections cannot be resumed', () => {
  for (const patch of [
    { quantity: 0 },
    { quantity: 11 },
    { quantity: 1.5 },
    { at: 0 },
  ]) {
    saveChoice('e', { ...choice, ...patch });
    assert.equal(readChoice('e', 'a'), null);
  }
});
test('guest resume requires explicit intent and successful clear', () => {
  saveChoice('e', { ...choice, owner: null });
  assert.equal(readChoice('e', 'a'), null);
  saveChoice('e', { ...choice, owner: null, resume: true });
  assert.equal(readChoice('e', 'a').quantity, 2);
  saveChoice('e', null);
  assert.equal(readChoice('e', 'a'), null);
});
