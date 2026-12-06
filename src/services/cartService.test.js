import assert from 'node:assert/strict';
import test from 'node:test';
import {
  FREE_SHIPPING_THRESHOLD,
  calculateItemCount,
  calculateShippingCost,
  calculateTotal,
} from './cartService.js';

test('tính số lượng và tổng tiền giỏ hàng', () => {
  const items = [
    { price: 500000, quantity: 2 },
    { price: 350000, quantity: 1 },
  ];
  assert.equal(calculateItemCount(items), 3);
  assert.equal(calculateTotal(items), 1350000);
});

test('tính phí vận chuyển khớp ngưỡng freeship 1.500.000₫', () => {
  assert.equal(calculateShippingCost(0, 'standard'), 0);
  assert.equal(calculateShippingCost(FREE_SHIPPING_THRESHOLD - 1, 'standard'), 30000);
  assert.equal(calculateShippingCost(FREE_SHIPPING_THRESHOLD, 'standard'), 0);
  assert.equal(calculateShippingCost(FREE_SHIPPING_THRESHOLD + 500000, 'standard'), 0);
  assert.equal(calculateShippingCost(FREE_SHIPPING_THRESHOLD + 500000, 'express'), 60000);
});
