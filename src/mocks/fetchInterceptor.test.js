import test from 'node:test';
import assert from 'node:assert/strict';
import { installMockFetch } from './fetchInterceptor.js';

test('fetchInterceptor định tuyến request /api/* (string và Request) sang mockRequest và cho qua request ngoài API', async () => {
  const passedThrough = [];
  const mockedCalls = [];

  const target = {
    fetch: async (input) => {
      passedThrough.push(typeof input === 'string' ? input : input.url);
      return new Response('ok', { status: 200 });
    },
  };

  const restore = installMockFetch({
    target,
    origin: 'https://kinetic.local',
    baseUrl: '/',
    mockRequest: async (req) => {
      mockedCalls.push(req);
      return { status: 200, raw: JSON.stringify({ ok: true, url: req.url }) };
    },
  });

  try {
    // 1. String URL nội bộ /api/
    const res1 = await target.fetch('/api/products?brand=kinetic', {
      method: 'GET',
      headers: { Authorization: 'Bearer token-123' },
    });
    assert.equal(res1.status, 200);
    assert.deepEqual(await res1.json(), { ok: true, url: '/api/products?brand=kinetic' });
    assert.equal(mockedCalls[0].headers.authorization, 'Bearer token-123');

    // 2. Request instance (kiểu RTK Query fetchBaseQuery)
    const reqObj = new Request('https://kinetic.local/api/cart/items', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer abc' },
      body: JSON.stringify({ productId: 'p1', quantity: 2 }),
    });
    const res2 = await target.fetch(reqObj);
    assert.equal(res2.status, 200);
    assert.equal(mockedCalls[1].method, 'POST');
    assert.equal(mockedCalls[1].url, '/api/cart/items');
    assert.equal(mockedCalls[1].body, JSON.stringify({ productId: 'p1', quantity: 2 }));
    assert.equal(mockedCalls[1].headers.authorization, 'Bearer abc');

    // 3. Request ngoài /api/ phải đi thẳng qua fetch gốc
    const res3 = await target.fetch('/images/logo.svg');
    assert.equal(await res3.text(), 'ok');
    assert.deepEqual(passedThrough, ['/images/logo.svg']);

    // 4. Request khác origin phải đi thẳng qua fetch gốc
    await target.fetch('https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro');
    assert.equal(passedThrough.length, 2);
  } finally {
    restore();
  }

  // Đảm bảo khôi phục đúng fetch gốc sau khi gỡ
  await target.fetch('/api/products');
  assert.equal(passedThrough.length, 3);
});
