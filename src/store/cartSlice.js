import { createSlice } from '@reduxjs/toolkit';
import { calculateTotal } from '../services/cartService.js';

const normalizeColorway = (colorway) =>
  typeof colorway === 'string' ? colorway : colorway?.name ?? null;

const isSameItem = (item, { id, size, colorway }) =>
  item.id === id && item.size === size &&
  (item.colorway ?? null) === normalizeColorway(colorway);

function clearInvalidCoupon(state) {
  if (state.coupon && (!state.items.length || calculateTotal(state.items) < (state.coupon.minSubtotal ?? 0))) {
    state.coupon = null;
  }
}

const cartSlice = createSlice({
  name: 'cart',
  initialState: { items: [], coupon: null, isDrawerOpen: false, pendingRemovals: [] },
  reducers: {
    addItem(state, { payload: { product, size, quantity = 1, colorway = null } }) {
      if (!Number.isInteger(quantity) || quantity <= 0) return;
      const resolvedColorway = colorway ?? product.colorways?.[0] ?? product.colorway ?? null;
      const colorwayName = normalizeColorway(resolvedColorway);
      const existing = state.items.find((item) => isSameItem(item, { id: product.id, size, colorway: colorwayName }));
      if (existing) {
        existing.quantity += quantity;
      } else {
        state.items.push({
          id: product.id,
          name: product.name,
          price: product.price,
          image: resolvedColorway?.image || product.image,
          size,
          ...(colorwayName ? { colorway: colorwayName } : {}),
          quantity,
        });
      }
      clearInvalidCoupon(state);
    },
    updateQuantity(state, { payload }) {
      if (!Number.isInteger(payload.quantity)) return;
      if (payload.quantity <= 0) {
        state.items = state.items.filter((item) => !isSameItem(item, payload));
      } else {
        const item = state.items.find((entry) => isSameItem(entry, payload));
        if (item) item.quantity = payload.quantity;
      }
      clearInvalidCoupon(state);
    },
    removeItem(state, { payload }) {
      const index = state.items.findIndex((item) => isSameItem(item, payload));
      if (index < 0) return;
      const item = state.items[index];
      const coupon = state.coupon;
      state.items = state.items.filter((item) => !isSameItem(item, payload));
      clearInvalidCoupon(state);
      if (payload.undoId !== undefined) {
        state.pendingRemovals.push({
          undoId: payload.undoId,
          expiresAt: payload.expiresAt,
          item,
          index,
          coupon: coupon && !state.coupon ? coupon : null,
        });
      }
    },
    undoRemove(state, { payload: { undoId, now } }) {
      const removal = state.pendingRemovals.find((entry) => entry.undoId === undoId);
      state.pendingRemovals = state.pendingRemovals.filter((entry) => entry.undoId !== undoId);
      if (!removal || now >= removal.expiresAt) return;
      const existing = state.items.find((item) => isSameItem(item, removal.item));
      if (existing) existing.quantity += removal.item.quantity;
      else state.items.splice(removal.index, 0, removal.item);
      if (!state.coupon && removal.coupon && calculateTotal(state.items) >= (removal.coupon.minSubtotal ?? 0)) {
        state.coupon = removal.coupon;
      }
    },
    forgetRemoval(state, { payload: undoId }) {
      state.pendingRemovals = state.pendingRemovals.filter((entry) => entry.undoId !== undoId);
    },
    clearCart(state) {
      state.items = [];
      state.coupon = null;
      state.pendingRemovals = [];
    },
    hydrateCart(state, { payload }) {
      state.items = Array.isArray(payload?.items) ? payload.items : [];
      state.coupon = payload?.coupon ?? null;
      state.pendingRemovals = [];
      state.isDrawerOpen = false;
      clearInvalidCoupon(state);
    },
    syncCart(state, { payload }) {
      state.items = Array.isArray(payload?.items) ? payload.items : [];
      state.coupon = payload?.coupon ?? null;
      clearInvalidCoupon(state);
    },
    setCoupon(state, { payload }) {
      state.coupon = payload;
      clearInvalidCoupon(state);
    },
    openDrawer(state) { state.isDrawerOpen = true; },
    closeDrawer(state) { state.isDrawerOpen = false; },
  },
});

export const cartActions = cartSlice.actions;
export default cartSlice.reducer;
