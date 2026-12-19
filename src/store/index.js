import { configureStore } from '@reduxjs/toolkit';
import { setupListeners } from '@reduxjs/toolkit/query';
import cartReducer, { cartActions } from './cartSlice.js';
import { catalogApi } from '../services/productService.js';

export const store = configureStore({
  reducer: { cart: cartReducer, [catalogApi.reducerPath]: catalogApi.reducer },
  middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(catalogApi.middleware),
  preloadedState: { cart: { items: [], coupon: null, isDrawerOpen: false, pendingRemovals: [] } },
});

setupListeners(store.dispatch);

let activeCartOwner = null;

export function switchCartOwner(ownerId = null) {
  const nextOwner = ownerId ?? null;
  if (nextOwner === activeCartOwner) return;
  activeCartOwner = nextOwner;
  store.dispatch(cartActions.hydrateCart({ items: [], coupon: null }));
}
