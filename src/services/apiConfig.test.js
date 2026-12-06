import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { configureStore } from '@reduxjs/toolkit';
import { getApiBaseUrl, isMockApiEnabled } from './apiConfig.js';
import { catalogApi } from './productService.js';

const NativeRequest = globalThis.Request;
before(() => {
  globalThis.Request = class extends NativeRequest {
    constructor(input, options) {
      super(typeof input === 'string' ? new URL(input, 'http://localhost') : input, options);
    }
  };
});
after(() => { globalThis.Request = NativeRequest; });

test('đọc VITE_API_BASE_URL và VITE_USE_MOCK_API đúng quy ước', () => {
  assert.equal(getApiBaseUrl({}), '/api/');
  assert.equal(getApiBaseUrl({ BASE_URL: '/shop/' }), '/shop/api/');
  assert.equal(
    getApiBaseUrl({ VITE_API_BASE_URL: 'https://api.kinetic.vn/v1' }),
    'https://api.kinetic.vn/v1/',
  );
  assert.equal(
    getApiBaseUrl({ VITE_API_BASE_URL: 'https://api.kinetic.vn/v1/' }),
    'https://api.kinetic.vn/v1/',
  );

  assert.equal(isMockApiEnabled({}), true);
  assert.equal(isMockApiEnabled({ VITE_USE_MOCK_API: 'true' }), true);
  assert.equal(isMockApiEnabled({ VITE_USE_MOCK_API: 'false' }), false);
  assert.equal(isMockApiEnabled({ VITE_USE_MOCK_API: 'FALSE' }), false);
});

test('tự đính kèm header Authorization khi có session token', async (t) => {
  const storage = new Map([['shoe_store_session', JSON.stringify({ token: 'demo-jwt-token' })]]);
  globalThis.localStorage = {
    getItem: (k) => (storage.has(k) ? storage.get(k) : null),
    setItem: (k, v) => storage.set(k, String(v)),
    removeItem: (k) => storage.delete(k),
  };

  let receivedAuth = null;
  t.mock.method(globalThis, 'fetch', async (request) => {
    receivedAuth = request.headers.get('authorization');
    return Response.json([{ id: 'brand-1', name: 'Kinetic' }]);
  });

  const store = configureStore({
    reducer: { [catalogApi.reducerPath]: catalogApi.reducer },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(catalogApi.middleware),
  });
  t.after(() => {
    store.dispatch(catalogApi.util.resetApiState());
    storage.clear();
  });

  await store.dispatch(catalogApi.endpoints.getBrands.initiate(undefined, { forceRefetch: true })).unwrap();
  assert.equal(receivedAuth, 'Bearer demo-jwt-token');
});
