import assert from 'node:assert/strict';
import test from 'node:test';
import { getSizeStock } from './stockService.js';
import { STORAGE_KEYS } from '../utils/constants.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => map.set(key, String(value)),
  };
}

test('tồn kho trong product từ fake API ghi đè cache tồn cũ phía client', () => {
  globalThis.localStorage = createMemoryStorage();
  globalThis.localStorage.setItem(
    STORAGE_KEYS.STOCK_OVERRIDES,
    JSON.stringify({ 'shoe-test:40': 4 }),
  );

  assert.equal(getSizeStock({
    id: 'shoe-test',
    sizes: [40],
    stockBySize: { 40: 1 },
  }, 40), 1);
});

test('đọc stock override cũ để migrate tồn kho sang mock DB', () => {
  globalThis.localStorage = createMemoryStorage();
  globalThis.localStorage.setItem(
    STORAGE_KEYS.STOCK_OVERRIDES,
    JSON.stringify({ 'shoe-test:40': 2 }),
  );

  assert.equal(getSizeStock({ id: 'shoe-test', sizes: [40] }, 40), 2);
});
