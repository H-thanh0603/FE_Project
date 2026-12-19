import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getRestockSubscriptions,
  getSizeStock,
  isSubscribedRestock,
  subscribeRestock,
} from './stockService.js';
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

test('không báo tồn cho size không thuộc sản phẩm', () => {
  globalThis.localStorage = createMemoryStorage();
  assert.equal(getSizeStock({ id: 'shoe-test', sizes: [40, 41] }, 42), 0);
  assert.equal(getSizeStock({
    id: 'shoe-test',
    sizes: [40],
    stockBySize: { 42: 9 },
  }, 42), 0);
  assert.equal(getSizeStock({ id: 'shoe-test' }, 40), 0);
});

test('tồn kho phía client luôn là số nguyên không âm', () => {
  globalThis.localStorage = createMemoryStorage();
  assert.equal(getSizeStock({
    id: 'shoe-test',
    sizes: [40],
    stockBySize: { 40: 3.7 },
  }, 40), 3);
  assert.equal(getSizeStock({
    id: 'shoe-test',
    sizes: [40],
    stockBySize: { 40: -2 },
  }, 40), 0);
});

test('đăng ký báo có hàng được tách theo email người nhận', () => {
  globalThis.localStorage = createMemoryStorage();
  subscribeRestock({ productId: 'shoe-test', size: 40, email: 'alice@example.com' });

  assert.equal(isSubscribedRestock('shoe-test', 40, 'ALICE@example.com'), true);
  assert.equal(isSubscribedRestock('shoe-test', 40, 'bob@example.com'), false);
  assert.equal(getRestockSubscriptions('alice@example.com').length, 1);
  assert.deepEqual(getRestockSubscriptions(), []);
  assert.equal(globalThis.localStorage.getItem(STORAGE_KEYS.RESTOCK_SUBSCRIPTIONS), null);

  subscribeRestock({ productId: 'shoe-test', size: 40, email: 'bob@example.com' });
  assert.equal(isSubscribedRestock('shoe-test', 40, 'bob@example.com'), true);
  assert.equal(getRestockSubscriptions('alice@example.com').length, 1);
  assert.equal(getRestockSubscriptions('bob@example.com').length, 1);
});
