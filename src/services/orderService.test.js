import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canCancelOrder,
  cancelOrder,
  getOrderById,
  getOrders,
  saveOrder,
} from './orderService.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear(),
  };
}

test('đơn hàng được tách riêng theo tài khoản và chặn thao tác chéo', () => {
  globalThis.localStorage = createMemoryStorage();
  const orderA = saveOrder({ items: [{ id: 'a', price: 100, quantity: 1 }], total: 100, status: 'pending' }, 'user-a');
  const orderB = saveOrder({ items: [{ id: 'b', price: 200, quantity: 1 }], total: 200, status: 'pending' }, 'user-b');

  assert.deepEqual(getOrders('user-a').map((o) => o.id), [orderA.id]);
  assert.deepEqual(getOrders('user-b').map((o) => o.id), [orderB.id]);
  assert.deepEqual(getOrders(), []);
  assert.equal(getOrderById(orderA.id, 'user-b'), null);
  assert.equal(getOrderById(orderA.id), null);
  assert.equal(cancelOrder(orderA.id, 'user-b').ok, false);
  assert.equal(cancelOrder(orderA.id).ok, false);

  assert.equal(cancelOrder(orderA.id, 'user-a').ok, true);
  assert.equal(getOrderById(orderA.id, 'user-a').status, 'cancelled');
  assert.equal(canCancelOrder({ status: 'confirmed' }), false);
  assert.equal(canCancelOrder({ status: 'pending' }), true);
  assert.throws(() => saveOrder({ status: 'pending' }), /Cần xác định tài khoản/);
});
