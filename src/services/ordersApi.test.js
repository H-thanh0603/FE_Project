import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { configureStore } from '@reduxjs/toolkit';
import { catalogApi } from './productService.js';
import { ordersApi } from './ordersApi.js';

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

test('gọi GET, POST, PATCH đơn hàng qua Fetch và tự động làm mới cache theo tag', async (t) => {
  const db = [];
  const calls = [];
  let receivedIdempotencyKey;
  t.mock.method(globalThis, 'fetch', async (request) => {
    const url = new URL(request.url);
    calls.push([request.method, url.pathname + url.search]);
    if (request.method === 'GET' && url.pathname === '/api/orders') {
      const uid = url.searchParams.get('userId');
      return Response.json(db.filter((o) => !uid || o.userId === uid));
    }
    if (request.method === 'POST' && url.pathname === '/api/orders') {
      const body = await request.json();
      receivedIdempotencyKey = request.headers.get('Idempotency-Key');
      const created = { ...body, id: 'order-1', status: 'pending' };
      db.unshift(created);
      return Response.json(created, { status: 201 });
    }
    if (request.method === 'PATCH' && url.pathname === '/api/orders/order-1/status') {
      const body = await request.json();
      db[0] = { ...db[0], status: body.status };
      return Response.json(db[0]);
    }
    return Response.json({ error: 'Not found' }, { status: 404 });
  });

  const store = makeStore(t);
  const sub = store.dispatch(ordersApi.endpoints.getOrders.initiate('user-1'));
  assert.deepEqual(await sub.unwrap(), []);
  assert.deepEqual(calls[0], ['GET', '/api/orders']);

  const created = await store.dispatch(ordersApi.endpoints.createOrder.initiate({
    userId: 'user-1',
    items: [{ id: 'shoe', price: 250000, quantity: 1 }],
    total: 280000,
    idempotencyKey: 'order-attempt-1',
  })).unwrap();
  assert.equal(created.id, 'order-1');
  assert.equal(receivedIdempotencyKey, 'order-attempt-1');

  // Chờ refetch tự động do invalidatesTags
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(ordersApi.endpoints.getOrders.select('user-1')(store.getState()).data.length, 1);

  const updated = await store.dispatch(ordersApi.endpoints.updateOrderStatus.initiate({
    id: 'order-1',
    status: 'confirmed',
  })).unwrap();
  assert.equal(updated.status, 'confirmed');

  await new Promise((r) => setTimeout(r, 20));
  assert.equal(ordersApi.endpoints.getOrders.select('user-1')(store.getState()).data[0].status, 'confirmed');
  assert.deepEqual(calls.map(([m]) => m), ['GET', 'POST', 'GET', 'PATCH', 'GET']);
  sub.unsubscribe();
});
