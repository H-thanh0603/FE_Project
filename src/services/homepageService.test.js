import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { configureStore } from '@reduxjs/toolkit';
import { catalogApi } from './productService.js';
import {
  homepageApi,
  useGetHomepageQuery,
  useGetHotProductQuery,
  useSubscribeNewsletterMutation,
} from './homepageService.js';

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

const homepageSeed = {
  hero: {
    productId: 'kinetic-nitro-x-pro-runner',
    titleLines: ['BƯỚC CHẠY'],
  },
  categories: {
    items: [
      { category: 'running', name: 'Chạy bộ' },
      { category: 'streetwear', name: 'Đường phố' },
    ],
  },
  hotProduct: { title: 'Sản phẩm hot' },
  featured: { tabs: [{ id: 'new', label: 'Mới về' }] },
  tech: { hotspots: [] },
  trustBadges: [],
  community: { posts: [] },
  newsletter: { title: 'Nhận mã WELCOME15' },
};

function makeHomepageResponse() {
  const homepage = JSON.parse(JSON.stringify(homepageSeed));
  homepage.categories.items = homepage.categories.items.map((item, index) => ({
    ...item,
    productCount: index + 1,
    badge: `${index + 1} mẫu`,
  }));
  return homepage;
}

const hotProduct = {
  id: 'hot-shoe',
  sku: 'HOT-01',
  name: 'Hot Shoe',
  brandId: 'kinetic',
  category: 'running',
  tags: ['bestseller'],
  price: 1500000,
  sizes: [40],
  colors: [],
  stockBySize: { 40: 3 },
  rating: 4.9,
  reviews: 10,
};

async function waitFor(predicate, timeout = 1000) {
  const startedAt = Date.now();
  while (!predicate()) {
    if (Date.now() - startedAt > timeout) {
      throw new Error('Hết thời gian chờ request làm mới cache.');
    }
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
}

test('homepageService gọi fake API, dùng cache và tự làm mới khi Products bị invalidate', async (t) => {
  const calls = [];
  const homepage = makeHomepageResponse();
  t.mock.method(globalThis, 'fetch', async (request) => {
    const url = new URL(request.url);
    const path = url.pathname;
    if (request.method === 'GET' && path === '/api/homepage') {
      calls.push([request.method, path]);
      return Response.json(homepage);
    }
    if (request.method === 'GET' && path === '/api/products/hot') {
      calls.push([request.method, path]);
      return Response.json({
        product: hotProduct,
        soldCount: 0,
        rankingBasis: 'bestseller',
      });
    }
    if (request.method === 'POST' && path === '/api/newsletter/subscriptions') {
      const body = await request.json();
      calls.push([request.method, path, body]);
      return Response.json(
        {
          subscription: { id: 'newsletter-1', email: body.email, source: body.source },
          alreadySubscribed: false,
          promoCode: 'WELCOME15',
        },
        { status: 201 },
      );
    }
    return Response.json({ error: 'Not found' }, { status: 404 });
  });

  const store = makeStore(t);
  const firstHomepage = store.dispatch(homepageApi.endpoints.getHomepage.initiate());
  assert.equal((await firstHomepage.unwrap()).hero.productId, homepageSeed.hero.productId);
  const secondHomepage = store.dispatch(homepageApi.endpoints.getHomepage.initiate());
  assert.equal((await secondHomepage.unwrap()).categories.items[0].badge, '1 mẫu');
  assert.equal(calls.filter(([, path]) => path === '/api/homepage').length, 1);

  const hotSubscription = store.dispatch(homepageApi.endpoints.getHotProduct.initiate());
  const hot = await hotSubscription.unwrap();
  assert.equal(hot.product.id, 'hot-shoe');
  assert.equal(hot.rankingBasis, 'bestseller');

  const newsletter = await store
    .dispatch(
      homepageApi.endpoints.subscribeNewsletter.initiate({
        email: 'member@example.com',
        source: 'footer',
      }),
    )
    .unwrap();
  assert.equal(newsletter.promoCode, 'WELCOME15');
  assert.deepEqual(calls.at(-1), [
    'POST',
    '/api/newsletter/subscriptions',
    { email: 'member@example.com', source: 'footer' },
  ]);

  store.dispatch(catalogApi.util.invalidateTags(['Products']));
  await waitFor(
    () =>
      calls.filter(([, path]) => path === '/api/homepage').length === 2 &&
      calls.filter(([, path]) => path === '/api/products/hot').length === 2,
  );

  firstHomepage.unsubscribe();
  secondHomepage.unsubscribe();
  hotSubscription.unsubscribe();
});

test('homepageService từ chối dữ liệu trang chủ và sản phẩm hot sai cấu trúc', async (t) => {
  t.mock.method(globalThis, 'fetch', async (request) => {
    const url = new URL(request.url);
    if (url.pathname === '/api/products/hot') {
      return Response.json({ product: { id: 1 }, soldCount: -1, rankingBasis: 'unknown' });
    }
    return Response.json({ hero: { productId: 123 } });
  });

  const store = makeStore(t);
  const homepageError = await store
    .dispatch(homepageApi.endpoints.getHomepage.initiate(undefined, { forceRefetch: true }))
    .unwrap()
    .catch((error) => error);
  assert.equal(homepageError.status, 'CUSTOM_ERROR');

  const hotError = await store
    .dispatch(homepageApi.endpoints.getHotProduct.initiate(undefined, { forceRefetch: true }))
    .unwrap()
    .catch((error) => error);
  assert.equal(hotError.status, 'CUSTOM_ERROR');
});

test('homepageService export đủ hook cho trang chủ và newsletter', () => {
  assert.equal(typeof useGetHomepageQuery, 'function');
  assert.equal(typeof useGetHotProductQuery, 'function');
  assert.equal(typeof useSubscribeNewsletterMutation, 'function');
});
