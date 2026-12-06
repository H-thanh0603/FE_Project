import { configureStore } from '@reduxjs/toolkit';
import cartReducer, { cartActions } from './cartSlice.js';
import { catalogApi } from '../services/productService.js';
import { STORAGE_KEYS } from '../utils/constants.js';
import { calculateTotal } from '../services/cartService.js';
import { validateCoupon } from '../services/couponService.js';

function readStored(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

function getCartKeys(ownerId) {
  return {
    cartKey: `${STORAGE_KEYS.CART}:${ownerId}`,
    couponKey: `${STORAGE_KEYS.COUPON}:${ownerId}`,
  };
}

function loadCartStateForOwner(ownerId) {
  if (!ownerId) {
    return { items: [], coupon: null };
  }
  const { cartKey, couponKey } = getCartKeys(ownerId);
  const savedItems = readStored(cartKey, []);
  const items = Array.isArray(savedItems) ? savedItems.filter((item) =>
    item && typeof item.id === 'string' && Number.isFinite(item.price) &&
    item.price >= 0 && Number.isInteger(item.quantity) && item.quantity > 0,
  ) : [];
  const savedCoupon = readStored(couponKey, null);
  const coupon = items.length && savedCoupon
    ? validateCoupon(savedCoupon.code, calculateTotal(items)).coupon ?? null
    : null;
  return { items, coupon };
}

export const store = configureStore({
  reducer: { cart: cartReducer, [catalogApi.reducerPath]: catalogApi.reducer },
  middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(catalogApi.middleware),
  preloadedState: { cart: { items: [], coupon: null, isDrawerOpen: false, pendingRemovals: [] } },
});

let activeCartOwner = null;
let previousCart = store.getState().cart;

export function switchCartOwner(ownerId) {
  const normalized = ownerId ?? null;
  activeCartOwner = normalized;
  const next = loadCartStateForOwner(normalized);
  store.dispatch(cartActions.hydrateCart(next));
  previousCart = store.getState().cart;
}

store.subscribe(() => {
  const cart = store.getState().cart;
  if (cart.items === previousCart.items && cart.coupon === previousCart.coupon) return;
  previousCart = cart;
  if (!activeCartOwner) return;
  const { cartKey, couponKey } = getCartKeys(activeCartOwner);
  try {
    localStorage.setItem(cartKey, JSON.stringify(cart.items));
    localStorage.setItem(couponKey, JSON.stringify(cart.coupon));
  } catch {
    // Giỏ hàng vẫn dùng được trong phiên khi trình duyệt chặn lưu trữ.
  }
});
