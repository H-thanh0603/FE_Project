import assert from 'node:assert/strict';
import test from 'node:test';
import reducer, { cartActions as actions } from './cartSlice.js';

const product = { id: 'shoe', name: 'Giày', price: 250000, image: '/shoe.jpg' };
const add = (size, colorway, quantity = 1) => actions.addItem({ product, size, colorway, quantity });

test('gộp đúng size và phối màu, giữ riêng các biến thể', () => {
  let state = reducer(undefined, add(40, { name: 'Đen', image: '/black.jpg' }));
  state = reducer(state, add(40, 'Đen', 2));
  state = reducer(state, add(41, 'Đen'));
  state = reducer(state, add(40, 'Trắng'));
  assert.equal(state.items.length, 3);
  assert.equal(state.items[0].quantity, 3);
  assert.equal(state.items[0].image, '/black.jpg');
  state = reducer(state, actions.removeItem({ id: 'shoe', size: 40, colorway: { name: 'Đen' } }));
  assert.deepEqual(state.items.map((item) => [item.size, item.colorway]), [[41, 'Đen'], [40, 'Trắng']]);
});

test('giỏ hàng cũ không có phối màu vẫn tăng, giảm và xóa được', () => {
  let state = reducer(undefined, add(40, null));
  state = reducer(state, actions.updateQuantity({ id: 'shoe', size: 40, quantity: 3 }));
  assert.equal(state.items[0].quantity, 3);
  state = reducer(state, actions.updateQuantity({ id: 'shoe', size: 40, quantity: 0 }));
  assert.deepEqual(state.items, []);
});

test('tự bỏ coupon khi tổng tiền xuống dưới điều kiện', () => {
  let state = reducer(undefined, add(40, null, 4));
  state = reducer(state, actions.setCoupon({ code: 'KINETIC200', minSubtotal: 1000000 }));
  assert.ok(state.coupon);
  state = reducer(state, actions.updateQuantity({ id: 'shoe', size: 40, quantity: 3 }));
  assert.equal(state.coupon, null);
});

test('không nhận số lượng không hợp lệ; xóa giỏ đồng thời bỏ coupon', () => {
  let state = reducer(undefined, add(40, null));
  for (const quantity of [0, -1, 1.5, NaN, Infinity]) {
    assert.strictEqual(reducer(state, add(40, null, quantity)), state);
  }
  assert.strictEqual(reducer(state, actions.updateQuantity({ id: 'shoe', size: 40, quantity: NaN })), state);
  state = reducer(state, actions.setCoupon({ code: 'WELCOME10', minSubtotal: 0 }));
  state = reducer(state, actions.openDrawer());
  state = reducer(state, actions.closeDrawer());
  assert.equal(state.isDrawerOpen, false);
  state = reducer(state, actions.clearCart());
  assert.deepEqual(state.items, []);
  assert.equal(state.coupon, null);
});

test('hoàn tác trước 5 giây khôi phục đúng vị trí, biến thể, số lượng và coupon', () => {
  let state = reducer(undefined, add(40, { name: 'Đen', image: '/black.jpg' }, 4));
  state = reducer(state, add(41, 'Trắng'));
  state = reducer(state, actions.setCoupon({ code: 'KINETIC200', minSubtotal: 1000000 }));
  const originalItems = state.items;
  state = reducer(state, actions.removeItem({ id: 'shoe', size: 40, colorway: 'Đen', undoId: 1, expiresAt: 6000 }));
  assert.equal(state.coupon, null);
  state = reducer(state, actions.undoRemove({ undoId: 1, now: 5999 }));
  assert.deepEqual(state.items, originalItems);
  assert.equal(state.coupon.code, 'KINETIC200');
  assert.deepEqual(state.pendingRemovals, []);
  state = reducer(state, actions.undoRemove({ undoId: 1, now: 5999 }));
  assert.deepEqual(state.items, originalItems);
});

test('không hoàn tác khi hết hạn hoặc đã đóng thông báo', () => {
  for (const expired of [true, false]) {
    let state = reducer(undefined, add(40, null));
    state = reducer(state, actions.removeItem({ id: 'shoe', size: 40, undoId: 1, expiresAt: 6000 }));
    if (!expired) state = reducer(state, actions.forgetRemoval(1));
    state = reducer(state, actions.undoRemove({ undoId: 1, now: expired ? 6000 : 5999 }));
    assert.deepEqual(state.items, []);
    assert.deepEqual(state.pendingRemovals, []);
  }
});

test('hoàn tác gộp với món thêm lại, giữ nguyên các biến thể và coupon mới', () => {
  let state = reducer(undefined, add(40, 'Đen', 4));
  state = reducer(state, actions.setCoupon({ code: 'KINETIC200', minSubtotal: 1000000 }));
  state = reducer(state, actions.removeItem({ id: 'shoe', size: 40, colorway: 'Đen', undoId: 1, expiresAt: 6000 }));
  state = reducer(state, add(40, 'Đen', 2));
  state = reducer(state, add(40, 'Trắng'));
  state = reducer(state, actions.setCoupon({ code: 'WELCOME10', minSubtotal: 0 }));
  state = reducer(state, actions.undoRemove({ undoId: 1, now: 5999 }));
  assert.equal(state.items.length, 2);
  assert.equal(state.items[0].quantity, 6);
  assert.equal(state.items[1].quantity, 1);
  assert.equal(state.coupon.code, 'WELCOME10');
});

test('mỗi lần xóa hoàn tác độc lập, xóa toàn bộ giỏ hủy các lần hoàn tác cũ', () => {
  let state = reducer(undefined, add(40, null));
  state = reducer(state, add(41, null));
  state = reducer(state, actions.removeItem({ id: 'shoe', size: 40, undoId: 1, expiresAt: 6000 }));
  state = reducer(state, actions.removeItem({ id: 'shoe', size: 41, undoId: 2, expiresAt: 6100 }));
  state = reducer(state, actions.undoRemove({ undoId: 2, now: 5999 }));
  assert.equal(state.items[0].size, 41);
  assert.equal(state.pendingRemovals[0].undoId, 1);
  state = reducer(state, actions.clearCart());
  state = reducer(state, actions.undoRemove({ undoId: 1, now: 5999 }));
  assert.deepEqual(state.items, []);
  assert.deepEqual(state.pendingRemovals, []);
});

test('hydrateCart nạp lại giỏ theo tài khoản và đóng drawer', () => {
  let state = reducer(undefined, add(40, null, 2));
  state = reducer(state, actions.openDrawer());
  state = reducer(state, actions.hydrateCart({
    items: [{ id: 'shoe', name: 'Giày', price: 250000, size: 42, quantity: 1 }],
    coupon: { code: 'KINETIC200', minSubtotal: 1000000 },
  }));
  assert.equal(state.isDrawerOpen, false);
  assert.equal(state.items.length, 1);
  assert.equal(state.items[0].size, 42);
  assert.equal(state.coupon, null);
});
