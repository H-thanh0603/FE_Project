import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { configureStore } from '@reduxjs/toolkit';
import { catalogApi } from './productService.js';

const NativeRequest = globalThis.Request;
before(() => {
  // Request trong Node cần URL tuyệt đối; trình duyệt tự dùng origin hiện tại.
  globalThis.Request = class extends NativeRequest {
    constructor(input, options) {
      super(typeof input === 'string' ? new URL(input, 'http://localhost') : input, options);
    }
  };
});
after(() => { globalThis.Request = NativeRequest; });

function makeStore(t) {
  const store = configureStore({
    reducer: { [catalogApi.reducerPath]: catalogApi.reducer },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(catalogApi.middleware),
  });
  t.after(() => store.dispatch(catalogApi.util.resetApiState()));
  return store;
}

const products = [{ id: 'shoe', name: 'Giày', brandId: 'brand', category: 'running', price: 250000, tags: [], sizes: [40], colors: [] }];

test('gọi GET qua Fetch và dùng cache khi nhiều component cùng lấy danh mục', async (t) => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (request) => {
    calls.push([request.method, new URL(request.url).pathname]);
    return Response.json(products);
  });
  const store = makeStore(t);
  const first = store.dispatch(catalogApi.endpoints.getProducts.initiate());
  assert.deepEqual(await first.unwrap(), products);
  const second = store.dispatch(catalogApi.endpoints.getProducts.initiate());
  assert.deepEqual(await second.unwrap(), products);
  assert.deepEqual(calls, [['GET', '/api/products']]);
  first.unsubscribe();
  second.unsubscribe();
});

test('làm mới cache sản phẩm khi endpoint Products bị invalidate', async (t) => {
  let currentProducts = products;
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    calls += 1;
    return Response.json(currentProducts);
  });

  const store = makeStore(t);
  const subscription = store.dispatch(catalogApi.endpoints.getProducts.initiate());
  await subscription.unwrap();

  currentProducts = [{ ...products[0], image: '/images/shoes/updated.webp' }];
  store.dispatch(catalogApi.util.invalidateTags(['Products']));
  await new Promise((resolve) => setTimeout(resolve, 30));

  const cachedProducts = catalogApi.endpoints.getProducts.select()(store.getState()).data;
  assert.equal(calls, 2);
  assert.equal(cachedProducts[0].image, '/images/shoes/updated.webp');
  subscription.unsubscribe();
});

test('làm mới cache thương hiệu khi API Docs invalidate Brands', async (t) => {
  let currentBrands = [{ id: 'brand', name: 'Thương hiệu cũ' }];
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    calls += 1;
    return Response.json(currentBrands);
  });

  const store = makeStore(t);
  const subscription = store.dispatch(catalogApi.endpoints.getBrands.initiate());
  await subscription.unwrap();

  currentBrands = [{ id: 'brand', name: 'Thương hiệu mới' }];
  store.dispatch(catalogApi.util.invalidateTags(['Brands']));
  await new Promise((resolve) => setTimeout(resolve, 30));

  const cachedBrands = catalogApi.endpoints.getBrands.select()(store.getState()).data;
  assert.equal(calls, 2);
  assert.equal(cachedBrands[0].name, 'Thương hiệu mới');
  subscription.unsubscribe();
});

test('HTTP lỗi và lỗi mạng được đưa vào trạng thái lỗi; thử lại thành công', async (t) => {
  let attempt = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    attempt += 1;
    if (attempt === 1) return Response.json({ error: 'Server error' }, { status: 503 });
    if (attempt === 2) throw new TypeError('Network error');
    return Response.json(products);
  });
  const store = makeStore(t);
  const fetchProducts = () => store.dispatch(catalogApi.endpoints.getProducts.initiate(undefined, { forceRefetch: true, subscribe: false }));
  assert.equal((await fetchProducts()).error.status, 503);
  assert.equal((await fetchProducts()).error.status, 'FETCH_ERROR');
  assert.deepEqual(await fetchProducts().unwrap(), products);
});

test('từ chối JSON sai cấu trúc thay vì làm hỏng component', async (t) => {
  let data = { products };
  t.mock.method(globalThis, 'fetch', async () => Response.json(data));
  const store = makeStore(t);
  const fetchProducts = () => store.dispatch(catalogApi.endpoints.getProducts.initiate(undefined, { forceRefetch: true, subscribe: false }));
  assert.equal((await fetchProducts()).error.status, 'CUSTOM_ERROR');
  data = [{ ...products[0], sizes: null }];
  assert.equal((await fetchProducts()).error.status, 'CUSTOM_ERROR');
  data = [{ id: 'brand', name: 'Thương hiệu' }];
  assert.deepEqual(await store.dispatch(catalogApi.endpoints.getBrands.initiate()).unwrap(), data);
});
