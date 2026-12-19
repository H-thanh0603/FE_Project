import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getAccountStorageKey,
  readAccountStorage,
  writeAccountStorage,
} from './accountStorage.js';

function createMemoryStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
  };
}

test('account-scoped storage keeps each account data in a separate key', () => {
  const storage = createMemoryStorage();
  const aliceKey = getAccountStorageKey('shoe_store_compare', 'user/alice');
  const bobKey = getAccountStorageKey('shoe_store_compare', 'user:bob');

  writeAccountStorage(storage, aliceKey, ['shoe-a']);
  writeAccountStorage(storage, bobKey, ['shoe-b']);

  assert.notEqual(aliceKey, bobKey);
  assert.deepEqual(readAccountStorage(storage, aliceKey, []), ['shoe-a']);
  assert.deepEqual(readAccountStorage(storage, bobKey, []), ['shoe-b']);
});
