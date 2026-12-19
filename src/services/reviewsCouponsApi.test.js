import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { configureStore } from '@reduxjs/toolkit';
import { catalogApi } from './productService.js';
import { reviewsApi } from './reviewsApi.js';
import { couponsApi } from './couponsApi.js';

const NativeRequest = globalThis.Request;
before(() => {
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

test('gọi GET và POST đánh giá sản phẩm qua Fetch và làm mới cache theo productId', async (t) => {
  const list = [];
  let productFetches = 0;
  t.mock.method(globalThis, 'fetch', async (request) => {
    const url = new URL(request.url);
    if (request.method === 'GET' && url.pathname === '/api/products') {
      productFetches += 1;
      return Response.json([]);
    }
    if (request.method === 'GET' && url.pathname === '/api/reviews') {
      const pid = url.searchParams.get('productId');
      return Response.json(list.filter((r) => r.productId === pid));
    }
    if (request.method === 'POST' && url.pathname === '/api/reviews') {
      const body = await request.json();
      const created = { id: 'rev-1', ...body, date: '06/12/2026' };
      list.unshift(created);
      return Response.json(created, { status: 201 });
    }
    return Response.json({ error: 'Not found' }, { status: 404 });
  });

  const store = makeStore(t);
  const sub = store.dispatch(reviewsApi.endpoints.getReviews.initiate('shoe-1'));
  const productsSub = store.dispatch(catalogApi.endpoints.getProducts.initiate());
  assert.deepEqual(await sub.unwrap(), []);
  assert.deepEqual(await productsSub.unwrap(), []);
  assert.equal(productFetches, 1);

  await store.dispatch(reviewsApi.endpoints.addReview.initiate({
    productId: 'shoe-1',
    author: 'Minh',
    rating: 5,
    comment: 'Êm chân',
  })).unwrap();

  const startedAt = Date.now();
  while (
    (productFetches < 2 ||
      reviewsApi.endpoints.getReviews.select('shoe-1')(store.getState()).data?.length !== 1) &&
    Date.now() - startedAt < 1000
  ) {
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  assert.equal(productFetches, 2);
  const cached = reviewsApi.endpoints.getReviews.select('shoe-1')(store.getState()).data;
  assert.equal(cached.length, 1);
  assert.equal(cached[0].comment, 'Êm chân');
  sub.unsubscribe();
  productsSub.unsubscribe();
});

test('gọi GET danh sách mã và POST kiểm tra mã giảm giá qua Fetch', async (t) => {
  const coupons = [
    { code: 'WELCOME10', type: 'percent', value: 10, minSubtotal: 0, label: 'Giảm 10%' },
    { code: 'KINETIC200', type: 'amount', value: 200000, minSubtotal: 1000000, label: 'Giảm 200k' },
  ];
  t.mock.method(globalThis, 'fetch', async (request) => {
    const url = new URL(request.url);
    if (request.method === 'GET' && url.pathname === '/api/coupons') {
      return Response.json(coupons);
    }
    if (request.method === 'POST' && url.pathname === '/api/coupons/validate') {
      const { code, subtotal } = await request.json();
      const found = coupons.find((c) => c.code === String(code).toUpperCase());
      if (!found) return Response.json({ error: 'Mã giảm giá không tồn tại.' }, { status: 404 });
      if (subtotal < found.minSubtotal) {
        return Response.json({ error: 'Chưa đạt giá trị tối thiểu.' }, { status: 422 });
      }
      return Response.json({ ok: true, coupon: found });
    }
    return Response.json({ error: 'Not found' }, { status: 404 });
  });

  const store = makeStore(t);
  const loaded = await store.dispatch(couponsApi.endpoints.getCoupons.initiate()).unwrap();
  assert.equal(loaded.length, 2);

  const okRes = await store.dispatch(couponsApi.endpoints.validateCoupon.initiate({
    code: 'welcome10',
    subtotal: 500000,
  })).unwrap();
  assert.equal(okRes.coupon.code, 'WELCOME10');

  const failRes = await store.dispatch(couponsApi.endpoints.validateCoupon.initiate({
    code: 'KINETIC200',
    subtotal: 500000,
  }));
  assert.equal(failRes.error.status, 422);
});
