import { configureStore } from '@reduxjs/toolkit';
import cartReducer from './cartSlice.js';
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

const savedItems = readStored(STORAGE_KEYS.CART, []);
const items = Array.isArray(savedItems) ? savedItems.filter((item) =>
  item && typeof item.id === 'string' && Number.isFinite(item.price) &&
  item.price >= 0 && Number.isInteger(item.quantity) && item.quantity > 0,
) : [];
const savedCoupon = readStored(STORAGE_KEYS.COUPON, null);
const coupon = items.length && savedCoupon
  ? validateCoupon(savedCoupon.code, calculateTotal(items)).coupon ?? null
  : null;

export const store = configureStore({
  reducer: { cart: cartReducer, [catalogApi.reducerPath]: catalogApi.reducer },
  middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(catalogApi.middleware),
  preloadedState: { cart: { items, coupon, isDrawerOpen: false, pendingRemovals: [] } },
});

let previousCart = store.getState().cart;
store.subscribe(() => {
  const cart = store.getState().cart;
  if (cart.items === previousCart.items && cart.coupon === previousCart.coupon) return;
  previousCart = cart;
  try {
    localStorage.setItem(STORAGE_KEYS.CART, JSON.stringify(cart.items));
    localStorage.setItem(STORAGE_KEYS.COUPON, JSON.stringify(cart.coupon));
  } catch {
    // Giỏ hàng vẫn dùng được trong phiên khi trình duyệt chặn lưu trữ.
  }
});
