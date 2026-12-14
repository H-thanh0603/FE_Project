import assert from 'node:assert/strict';
import test from 'node:test';
import {
  deductStockForItems,
  getSizeStock,
  restoreStockForItems,
  validateStockForItems,
} from './stockService.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear(),
  };
}

const sampleProduct = {
  id: 'shoe-test',
  name: 'Shoe Test',
  sizes: [40, 41, 42],
  stockBySize: { 40: 3, 41: 0, 42: 5 },
};

const lookup = (id) => (id === sampleProduct.id ? sampleProduct : null);

test('trừ tồn khi đặt hàng và hoàn tồn khi hủy đơn', () => {
  globalThis.localStorage = createMemoryStorage();
  assert.equal(getSizeStock(sampleProduct, 40), 3);

  const items = [{ id: 'shoe-test', name: 'Shoe Test', size: 40, quantity: 2 }];
  deductStockForItems(items, lookup);
  assert.equal(getSizeStock(sampleProduct, 40), 1);

  restoreStockForItems(items, lookup);
  assert.equal(getSizeStock(sampleProduct, 40), 3);
});

test('kiểm tra tồn kho cộng gộp nhiều phối màu cùng size', () => {
  globalThis.localStorage = createMemoryStorage();
  const okCheck = validateStockForItems(
    [
      { id: 'shoe-test', name: 'Shoe Test', size: 40, colorway: 'Đen', quantity: 2 },
      { id: 'shoe-test', name: 'Shoe Test', size: 40, colorway: 'Trắng', quantity: 1 },
    ],
    lookup,
  );
  assert.equal(okCheck.ok, true);

  const badCheck = validateStockForItems(
    [
      { id: 'shoe-test', name: 'Shoe Test', size: 40, colorway: 'Đen', quantity: 2 },
      { id: 'shoe-test', name: 'Shoe Test', size: 40, colorway: 'Trắng', quantity: 2 },
      { id: 'shoe-test', name: 'Shoe Test', size: 41, colorway: 'Đen', quantity: 1 },
    ],
    lookup,
  );
  assert.equal(badCheck.ok, false);
  assert.equal(badCheck.shortages.length, 2);
  assert.deepEqual(
    badCheck.shortages.map((s) => [s.size, s.requested, s.available]),
    [[40, 4, 3], [41, 1, 0]],
  );
});

test('không cho checkout sản phẩm đã bị xóa khỏi catalog', () => {
  const result = validateStockForItems(
    [{ id: 'deleted-shoe', name: 'Shoe đã xóa', size: 40, quantity: 1 }],
    lookup,
  );
  assert.equal(result.ok, false);
  assert.deepEqual(result.shortages, [{
    id: 'deleted-shoe',
    name: 'Shoe đã xóa',
    size: 40,
    requested: 1,
    available: 0,
  }]);
});
