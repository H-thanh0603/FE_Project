import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServer } from 'vite';

test('nâng cấp mock catalog cũ và khôi phục sản phẩm bị thiếu', async () => {
  const previousLocalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const values = new Map([
    ['shoe_store_mock_db', JSON.stringify({
      products: [{
        id: 'nike-air-zoom-pegasus-41',
        image: '/images/shoes/nike-air-zoom-pegasus-41.jpg',
      }, {
        id: 'adidas-ultraboost-light',
        image: 'images/shoes/ultraboost-light-shoes.webp',
      }],
    })],
  ]);
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, String(value)),
      removeItem: (key) => values.delete(key),
    },
  });

  const vite = await createServer({
    server: { middlewareMode: true },
    appType: 'custom',
  });

  try {
    const { request } = await vite.ssrLoadModule('/src/services/mockApi.js');
    const oldImageResponse = await request({
      method: 'GET',
      url: '/api/products/nike-air-zoom-pegasus-41',
    });
    assert.equal(oldImageResponse.status, 200);
    assert.equal(oldImageResponse.data.image, '/images/shoes/nike-air-zoom-pegasus-41.avif');

    const relativeImageResponse = await request({
      method: 'GET',
      url: '/api/products/adidas-ultraboost-light',
    });
    assert.equal(relativeImageResponse.status, 200);
    assert.equal(relativeImageResponse.data.image, '/images/shoes/ultraboost-light-shoes.webp');

    globalThis.localStorage.setItem('shoe_store_mock_db', JSON.stringify({ products: [] }));
    const missingProductResponse = await request({
      method: 'GET',
      url: '/api/products/nike-air-zoom-pegasus-41',
    });
    assert.equal(missingProductResponse.status, 200);
    assert.equal(missingProductResponse.data.name, 'Nike Air Zoom Pegasus 41');

    globalThis.localStorage.setItem('shoe_store_mock_db', JSON.stringify({
      catalogVersion: 2,
      products: [{
        id: 'nike-air-zoom-pegasus-41',
        image: '/images/shoes/nike-air-zoom-pegasus-41.avif',
      }],
    }));
    const dunkResponse = await request({
      method: 'GET',
      url: '/api/products/nike-dunk-low-retro',
    });
    assert.equal(dunkResponse.status, 200);
    assert.equal(dunkResponse.data.name, 'Nike Dunk Low Retro');
    assert.equal(dunkResponse.data.image, '/images/shoes/nike-dunk-low-retro.avif');

    globalThis.localStorage.setItem('shoe_store_mock_db', JSON.stringify({
      catalogVersion: 5,
      sourceProductIds: ['nike-air-zoom-pegasus-41'],
      products: [{
        id: 'nike-air-zoom-pegasus-41',
        image: '/images/shoes/nike-air-zoom-pegasus-41.avif',
      }],
    }));
    const dynamicallyAddedProductResponse = await request({
      method: 'GET',
      url: '/api/products/nike-dunk-low-retro',
    });
    assert.equal(dynamicallyAddedProductResponse.status, 200);
    assert.equal(dynamicallyAddedProductResponse.data.name, 'Nike Dunk Low Retro');

    globalThis.localStorage.setItem('shoe_store_mock_db', JSON.stringify({
      catalogVersion: 5,
      sourceProductIds: ['nike-dunk-low-retro'],
      products: [],
    }));
    const deletedProductResponse = await request({
      method: 'GET',
      url: '/api/products/nike-dunk-low-retro',
    });
    assert.equal(deletedProductResponse.status, 404);

    globalThis.localStorage.setItem('shoe_store_mock_db', JSON.stringify({
      catalogVersion: 5,
      sourceProductIds: ['nike-lebron-witness-8'],
      sourceProductImages: { 'nike-lebron-witness-8': '' },
      products: [{ id: 'nike-lebron-witness-8', image: '' }],
    }));
    const updatedSourceImageResponse = await request({
      method: 'GET',
      url: '/api/products/nike-lebron-witness-8',
    });
    assert.equal(updatedSourceImageResponse.status, 200);
    assert.equal(
      updatedSourceImageResponse.data.image,
      '/images/shoes/nike-lebron-witness-8.avif',
    );
  } finally {
    await vite.close();
    if (previousLocalStorage) {
      Object.defineProperty(globalThis, 'localStorage', previousLocalStorage);
    } else {
      delete globalThis.localStorage;
    }
  }
});

test('fake coupon API enforces expiry, total quota, one use per user and first-order eligibility', async () => {
  const previousLocalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const values = new Map();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, String(value)),
      removeItem: (key) => values.delete(key),
    },
  });

  const vite = await createServer({
    server: { middlewareMode: true },
    appType: 'custom',
  });

  try {
    const { request } = await vite.ssrLoadModule('/src/services/mockApi.js');
    const createUser = async (name, email) => {
      const registration = await request({
        method: 'POST',
        url: '/api/auth/register',
        body: { name, email, phone: '0987654321', password: 'password123' },
      });
      const login = await request({
        method: 'POST',
        url: '/api/auth/login',
        body: { email, password: 'password123' },
      });
      return {
        id: registration.data.id,
        headers: { authorization: `Bearer ${login.data.token}` },
      };
    };
    const firstUser = await createUser('Coupon Owner', 'coupon-owner@example.com');
    const secondUser = await createUser('Second Owner', 'second-owner@example.com');
    const db = JSON.parse(globalThis.localStorage.getItem('shoe_store_mock_db'));
    const productId = 'kinetic-phantom-velocity';
    const product = db.products.find((entry) => entry.id === productId);
    product.stockBySize = { 40: 10 };
    db.inventory[`${productId}:40`] = 10;
    db.coupons.find((coupon) => coupon.code === 'WELCOME10').usageLimit = 1;
    db.coupons.find((coupon) => coupon.code === 'KINETIC200').minSubtotal = 0;
    const expiredCoupon = db.coupons.find((coupon) => coupon.code === 'SUMMER15');
    expiredCoupon.minSubtotal = 0;
    expiredCoupon.expiresAt = '2020-01-01T00:00:00.000Z';
    globalThis.localStorage.setItem('shoe_store_mock_db', JSON.stringify(db));

    const unauthenticatedValidation = await request({
      method: 'POST',
      url: '/api/coupons/validate',
      body: { code: 'WELCOME10', subtotal: product.price },
    });
    assert.equal(unauthenticatedValidation.status, 401);

    const listedCoupons = await request({ method: 'GET', url: '/api/coupons' });
    assert.equal(listedCoupons.data.find((coupon) => coupon.code === 'WELCOME10').remainingUses, 1);
    const authenticatedValidation = await request({
      method: 'POST',
      url: '/api/coupons/validate',
      headers: firstUser.headers,
      body: { code: 'WELCOME10', subtotal: product.price },
    });
    assert.equal(authenticatedValidation.status, 200);
    assert.equal(authenticatedValidation.data.coupon.code, 'WELCOME10');

    const addItem = (user) => request({
      method: 'POST',
      url: '/api/cart/items',
      headers: user.headers,
      body: { productId, size: 40, quantity: 1 },
    });
    const applyCoupon = (user, code) => request({
      method: 'POST',
      url: '/api/cart/coupon',
      headers: user.headers,
      body: { code },
    });
    const placeOrder = async (user, code) => {
      const key = `coupon-checkout-${user.id}-${code}`;
      const quote = await request({
        method: 'GET',
        url: '/api/checkout/quote?shippingId=standard',
        headers: user.headers,
      });
      assert.equal(quote.status, 200);
      const reservation = await request({
        method: 'POST',
        url: '/api/inventory/reservations',
        headers: { ...user.headers, 'idempotency-key': `${key}-reserve` },
        body: { shippingId: 'standard', quoteFingerprint: quote.data.fingerprint },
      });
      assert.equal(reservation.status, 201);
      return request({
        method: 'POST',
        url: '/api/orders',
        headers: { ...user.headers, 'idempotency-key': key },
        body: {
          reservationId: reservation.data.reservationId,
          shippingId: 'standard',
          customer: {
            name: 'Coupon Customer',
            phone: '0987654321',
            email: `${user.id}@example.com`,
            address: '1 Mock Street',
          },
          payment: { id: 'cod' },
        },
      });
    };

    assert.equal((await addItem(firstUser)).status, 200);
    assert.equal((await applyCoupon(firstUser, 'WELCOME10')).status, 200);
    const firstOrder = await placeOrder(firstUser, 'WELCOME10');
    assert.equal(firstOrder.status, 201);
    assert.equal(firstOrder.data.discount.code, 'WELCOME10');

    const legacyDb = JSON.parse(globalThis.localStorage.getItem('shoe_store_mock_db'));
    delete legacyDb.couponRedemptions;
    globalThis.localStorage.setItem('shoe_store_mock_db', JSON.stringify(legacyDb));
    const couponsAfterOrder = await request({ method: 'GET', url: '/api/coupons' });
    const welcome10 = couponsAfterOrder.data.find((coupon) => coupon.code === 'WELCOME10');
    assert.equal(welcome10.usageCount, 1);
    assert.equal(welcome10.remainingUses, 0);

    assert.equal((await addItem(secondUser)).status, 200);
    const exhaustedCoupon = await applyCoupon(secondUser, 'WELCOME10');
    assert.equal(exhaustedCoupon.status, 422);
    assert.match(exhaustedCoupon.data.error, /hết lượt/i);

    const firstOrderOnlyCoupon = await applyCoupon(firstUser, 'WELCOME15');
    assert.equal(firstOrderOnlyCoupon.status, 422);
    assert.match(firstOrderOnlyCoupon.data.error, /đơn hàng đầu tiên/i);
    const expiredCouponResponse = await applyCoupon(secondUser, 'SUMMER15');
    assert.equal(expiredCouponResponse.status, 422);
    assert.match(expiredCouponResponse.data.error, /hết hạn/i);

    assert.equal((await applyCoupon(secondUser, 'KINETIC200')).status, 200);
    assert.equal((await placeOrder(secondUser, 'KINETIC200')).status, 201);
    assert.equal((await addItem(secondUser)).status, 200);
    const repeatedCoupon = await applyCoupon(secondUser, 'KINETIC200');
    assert.equal(repeatedCoupon.status, 422);
    assert.match(repeatedCoupon.data.error, /tối đa số lần/i);
  } finally {
    await vite.close();
    if (previousLocalStorage) {
      Object.defineProperty(globalThis, 'localStorage', previousLocalStorage);
    } else {
      delete globalThis.localStorage;
    }
  }
});

test('checkout quote, reservation expiry, stock contention, cancellation restock and order idempotency', async () => {
  const previousLocalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const values = new Map();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, String(value)),
      removeItem: (key) => values.delete(key),
    },
  });

  const vite = await createServer({
    server: { middlewareMode: true },
    appType: 'custom',
  });

  try {
    const { request } = await vite.ssrLoadModule('/src/services/mockApi.js');
    const createUser = async (name, email) => {
      const registration = await request({
        method: 'POST',
        url: '/api/auth/register',
        body: { name, email, phone: '0987654321', password: 'password123' },
      });
      const login = await request({
        method: 'POST',
        url: '/api/auth/login',
        body: { email, password: 'password123' },
      });
      return {
        id: registration.data.id,
        headers: { authorization: `Bearer ${login.data.token}` },
      };
    };
    const firstUser = await createUser('First Buyer', 'first-buyer@example.com');
    const secondUser = await createUser('Second Buyer', 'second-buyer@example.com');
    const productId = 'kinetic-phantom-velocity';
    const db = JSON.parse(globalThis.localStorage.getItem('shoe_store_mock_db'));
    db.inventory[`${productId}:40`] = 1;
    globalThis.localStorage.setItem('shoe_store_mock_db', JSON.stringify(db));

    const addItem = (user) => request({
      method: 'POST',
      url: '/api/cart/items',
      headers: user.headers,
      body: { productId, size: 40, quantity: 1 },
    });
    assert.equal((await addItem(firstUser)).status, 200);
    assert.equal((await addItem(secondUser)).status, 200);

    const getQuote = (user) => request({
      method: 'GET',
      url: '/api/checkout/quote?shippingId=standard',
      headers: user.headers,
    });
    const firstQuote = await getQuote(firstUser);
    const secondQuote = await getQuote(secondUser);
    assert.equal(firstQuote.status, 200);
    assert.equal(secondQuote.status, 200);

    const reserve = (user, key, fingerprint) => request({
      method: 'POST',
      url: '/api/inventory/reservations',
      headers: { ...user.headers, 'idempotency-key': key },
      body: { shippingId: 'standard', quoteFingerprint: fingerprint },
    });
    const firstReservation = await reserve(firstUser, 'first-reservation', firstQuote.data.fingerprint);
    assert.equal(firstReservation.status, 201);
    assert.equal(firstReservation.data.expiresAt - Date.now() <= 10 * 60 * 1000, true);
    const reservedProduct = await request({
      method: 'GET',
      url: `/api/products/${productId}`,
    });
    assert.equal(reservedProduct.data.stockBySize[40], 0);

    const reservationRetry = await reserve(firstUser, 'first-reservation', firstQuote.data.fingerprint);
    assert.equal(reservationRetry.status, 200);
    assert.equal(reservationRetry.data.reservationId, firstReservation.data.reservationId);
    const stockConflict = await reserve(secondUser, 'blocked-reservation', secondQuote.data.fingerprint);
    assert.equal(stockConflict.status, 409);

    const expiredDb = JSON.parse(globalThis.localStorage.getItem('shoe_store_mock_db'));
    expiredDb.reservations.find(
      (reservation) => reservation.id === firstReservation.data.reservationId,
    ).expiresAt = Date.now() - 1;
    globalThis.localStorage.setItem('shoe_store_mock_db', JSON.stringify(expiredDb));
    const refreshedSecondQuote = await getQuote(secondUser);
    assert.equal(refreshedSecondQuote.status, 200);
    const secondReservation = await reserve(
      secondUser,
      'second-reservation',
      refreshedSecondQuote.data.fingerprint,
    );
    assert.equal(secondReservation.status, 201);

    const orderBody = {
      userId: secondUser.id,
      reservationId: secondReservation.data.reservationId,
      shippingId: 'standard',
      customer: {
        name: 'Second Buyer',
        phone: '0987654321',
        email: 'second-buyer@example.com',
        address: '2 Mock Street',
      },
      payment: { id: 'bank-transfer', simulatedResult: 'failed' },
      items: [{ id: productId, size: 40, quantity: 99, price: 1 }],
      subtotal: 1,
      total: 1,
    };
    const createOrder = () => request({
      method: 'POST',
      url: '/api/orders',
      headers: { ...secondUser.headers, 'idempotency-key': 'order-attempt-1' },
      body: orderBody,
    });
    const createdOrder = await createOrder();
    assert.equal(createdOrder.status, 201);
    assert.equal(createdOrder.data.payment.status, 'failed');
    assert.equal(createdOrder.data.items[0].quantity, 1);
    assert.equal(createdOrder.data.items[0].price, secondQuote.data.items[0].price);
    assert.equal(createdOrder.data.total, refreshedSecondQuote.data.total);
    const createdOrderNotifications = await request({
      method: 'GET',
      url: '/api/notifications',
      headers: secondUser.headers,
    });
    assert.equal(createdOrderNotifications.status, 200);
    assert.equal(createdOrderNotifications.data.length, 1);
    assert.equal(createdOrderNotifications.data[0].title, 'Thanh toán thất bại');
    assert.equal(createdOrderNotifications.data[0].userId, secondUser.id);
    assert.equal(createdOrderNotifications.data[0].read, false);
    assert.deepEqual((await request({
      method: 'GET',
      url: '/api/notifications',
      headers: firstUser.headers,
    })).data, []);
    const completedReservationRetry = await reserve(
      secondUser,
      'second-reservation',
      refreshedSecondQuote.data.fingerprint,
    );
    assert.equal(completedReservationRetry.status, 200);
    assert.equal(completedReservationRetry.data.completed, true);

    const retriedOrder = await createOrder();
    assert.equal(retriedOrder.status, 200);
    assert.equal(retriedOrder.data.id, createdOrder.data.id);
    const changedRetry = await request({
      method: 'POST',
      url: '/api/orders',
      headers: { ...secondUser.headers, 'idempotency-key': 'order-attempt-1' },
      body: { ...orderBody, customer: { ...orderBody.customer, name: 'Changed Buyer' } },
    });
    assert.equal(changedRetry.status, 409);
    assert.equal((await request({
      method: 'GET',
      url: '/api/notifications',
      headers: secondUser.headers,
    })).data.length, 1);

    const cancelledOrder = await request({
      method: 'PATCH',
      url: `/api/orders/${createdOrder.data.id}/status`,
      headers: secondUser.headers,
      body: { status: 'cancelled' },
    });
    assert.equal(cancelledOrder.status, 200);
    const cancelledOrderNotifications = await request({
      method: 'GET',
      url: '/api/notifications',
      headers: secondUser.headers,
    });
    assert.equal(cancelledOrderNotifications.data.length, 2);
    assert.equal(cancelledOrderNotifications.data[0].title, 'Đơn hàng đã hủy');
    assert.equal(cancelledOrderNotifications.data[1].title, 'Thanh toán thất bại');
    const restockedDb = JSON.parse(globalThis.localStorage.getItem('shoe_store_mock_db'));
    assert.equal(restockedDb.inventory[`${productId}:40`], 1);
    const restockedProduct = await request({
      method: 'GET',
      url: `/api/products/${productId}`,
    });
    assert.equal(restockedProduct.data.stockBySize[40], 1);
    assert.equal(
      restockedDb.reservations.find(
        (reservation) => reservation.id === secondReservation.data.reservationId,
      ).status,
      'released',
    );

    const firstUserQuoteAfterExpiry = await getQuote(firstUser);
    const renewedReservation = await reserve(
      firstUser,
      'first-reservation',
      firstUserQuoteAfterExpiry.data.fingerprint,
    );
    assert.equal(renewedReservation.status, 201);
  } finally {
    await vite.close();
    if (previousLocalStorage) {
      Object.defineProperty(globalThis, 'localStorage', previousLocalStorage);
    } else {
      delete globalThis.localStorage;
    }
  }
});

test('fake cart API tách theo tài khoản, migrate dữ liệu cũ và kiểm tra tồn kho/coupon', async () => {
  const previousLocalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const values = new Map();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, String(value)),
      removeItem: (key) => values.delete(key),
    },
  });

  const vite = await createServer({
    server: { middlewareMode: true },
    appType: 'custom',
  });

  try {
    const { request } = await vite.ssrLoadModule('/src/services/mockApi.js');
    const registerFirst = await request({
      method: 'POST',
      url: '/api/auth/register',
      body: {
        name: 'Cart Owner',
        email: 'cart-owner@example.com',
        phone: '0987654321',
        password: 'password123',
      },
    });
    const firstLogin = await request({
      method: 'POST',
      url: '/api/auth/login',
      body: { email: 'cart-owner@example.com', password: 'password123' },
    });
    const firstHeaders = { authorization: `Bearer ${firstLogin.data.token}` };
    const ownerId = registerFirst.data.id;
    const productId = 'kinetic-phantom-velocity';
    const db = JSON.parse(globalThis.localStorage.getItem('shoe_store_mock_db'));
    const product = db.products.find((entry) => entry.id === productId);
    product.stockBySize = { 40: 5 };
    db.inventory[`${productId}:40`] = 5;
    globalThis.localStorage.setItem('shoe_store_mock_db', JSON.stringify(db));

    globalThis.localStorage.setItem(
      `shoe_store_cart:${ownerId}`,
      JSON.stringify([{
        id: productId,
        name: product.name,
        price: product.price,
        image: product.image,
        size: 40,
        quantity: 2,
      }]),
    );
    globalThis.localStorage.setItem(
      `shoe_store_coupon:${ownerId}`,
      JSON.stringify({ code: 'WELCOME10' }),
    );

    const unauthenticatedCart = await request({ method: 'GET', url: '/api/cart' });
    assert.equal(unauthenticatedCart.status, 401);

    const migratedCart = await request({
      method: 'GET',
      url: '/api/cart',
      headers: firstHeaders,
    });
    assert.equal(migratedCart.status, 200);
    assert.equal(migratedCart.data.items[0].quantity, 2);
    assert.ok(migratedCart.data.items[0].lineId);
    assert.equal(migratedCart.data.coupon.code, 'WELCOME10');
    assert.equal(globalThis.localStorage.getItem(`shoe_store_cart:${ownerId}`), null);

    const added = await request({
      method: 'POST',
      url: '/api/cart/items',
      headers: firstHeaders,
      body: { productId, size: 40, quantity: 2 },
    });
    assert.equal(added.status, 200);
    assert.equal(added.data.cart.items[0].quantity, 4);

    const capped = await request({
      method: 'POST',
      url: '/api/cart/items',
      headers: firstHeaders,
      body: { productId, size: 40, quantity: 10 },
    });
    assert.equal(capped.status, 200);
    assert.equal(capped.data.added, 1);
    assert.equal(capped.data.capped, true);

    const lineId = capped.data.cart.items[0].lineId;
    const tooMany = await request({
      method: 'PATCH',
      url: `/api/cart/items/${lineId}`,
      headers: firstHeaders,
      body: { quantity: 6 },
    });
    assert.equal(tooMany.status, 409);

    const updated = await request({
      method: 'PATCH',
      url: `/api/cart/items/${lineId}`,
      headers: firstHeaders,
      body: { quantity: 3 },
    });
    assert.equal(updated.status, 200);

    const appliedCoupon = await request({
      method: 'POST',
      url: '/api/cart/coupon',
      headers: firstHeaders,
      body: { code: 'KINETIC200' },
    });
    assert.equal(appliedCoupon.status, 200);
    assert.equal(appliedCoupon.data.coupon.code, 'KINETIC200');

    const registerSecond = await request({
      method: 'POST',
      url: '/api/auth/register',
      body: {
        name: 'Another Cart Owner',
        email: 'other-cart-owner@example.com',
        phone: '0987654322',
        password: 'password123',
      },
    });
    const secondLogin = await request({
      method: 'POST',
      url: '/api/auth/login',
      body: { email: 'other-cart-owner@example.com', password: 'password123' },
    });
    const otherCart = await request({
      method: 'GET',
      url: '/api/cart',
      headers: { authorization: `Bearer ${secondLogin.data.token}` },
    });
    assert.equal(otherCart.status, 200);
    assert.deepEqual(otherCart.data, { items: [], coupon: null });
    assert.notEqual(registerSecond.data.id, ownerId);

    const removed = await request({
      method: 'DELETE',
      url: `/api/cart/items/${lineId}`,
      headers: firstHeaders,
    });
    assert.equal(removed.status, 200);
    assert.deepEqual(removed.data, { items: [], coupon: null });

    const addedAgain = await request({
      method: 'POST',
      url: '/api/cart/items',
      headers: firstHeaders,
      body: { productId, size: 40, quantity: 1 },
    });
    assert.equal(addedAgain.status, 200);
    const cleared = await request({
      method: 'DELETE',
      url: '/api/cart',
      headers: firstHeaders,
    });
    assert.deepEqual(cleared.data, { items: [], coupon: null });

    const cartBeforeOrder = await request({
      method: 'POST',
      url: '/api/cart/items',
      headers: firstHeaders,
      body: { productId, size: 40, quantity: 1 },
    });
    assert.equal(cartBeforeOrder.status, 200);
    const repricedDb = JSON.parse(globalThis.localStorage.getItem('shoe_store_mock_db'));
    const repricedProduct = repricedDb.products.find((entry) => entry.id === productId);
    repricedProduct.price += 100000;
    globalThis.localStorage.setItem('shoe_store_mock_db', JSON.stringify(repricedDb));

    const quote = await request({
      method: 'GET',
      url: '/api/checkout/quote?shippingId=standard',
      headers: firstHeaders,
    });
    assert.equal(quote.status, 200);
    assert.equal(quote.data.subtotal, repricedProduct.price);
    const reservation = await request({
      method: 'POST',
      url: '/api/inventory/reservations',
      headers: { ...firstHeaders, 'idempotency-key': 'repriced-reservation' },
      body: { shippingId: 'standard', quoteFingerprint: quote.data.fingerprint },
    });
    assert.equal(reservation.status, 201);
    const orderRequestBody = {
      userId: ownerId,
      reservationId: reservation.data.reservationId,
      customer: {
        name: 'Cart Owner',
        phone: '0987654321',
        email: 'cart-owner@example.com',
        address: '1 Mock Street',
      },
      shippingId: 'standard',
      payment: { id: 'cod' },
      items: [{ id: productId, size: 40, quantity: 1, price: 1 }],
      subtotal: 1,
      total: 1,
    };
    const placedOrder = await request({
      method: 'POST',
      url: '/api/orders',
      headers: { ...firstHeaders, 'idempotency-key': 'repriced-order' },
      body: orderRequestBody,
    });
    assert.equal(placedOrder.status, 201);
    assert.equal(placedOrder.data.items[0].price, repricedProduct.price);
    assert.equal(placedOrder.data.subtotal, repricedProduct.price);
    assert.notEqual(placedOrder.data.total, 1);
    const retriedOrder = await request({
      method: 'POST',
      url: '/api/orders',
      headers: { ...firstHeaders, 'idempotency-key': 'repriced-order' },
      body: orderRequestBody,
    });
    assert.equal(retriedOrder.status, 200);
    assert.equal(retriedOrder.data.id, placedOrder.data.id);
    const cartAfterOrder = await request({
      method: 'GET',
      url: '/api/cart',
      headers: firstHeaders,
    });
    assert.deepEqual(cartAfterOrder.data, { items: [], coupon: null });

    const cartWithRemovedProduct = await request({
      method: 'POST',
      url: '/api/cart/items',
      headers: firstHeaders,
      body: { productId, size: 40, quantity: 1 },
    });
    assert.equal(cartWithRemovedProduct.status, 200);
    const deletedProductDb = JSON.parse(globalThis.localStorage.getItem('shoe_store_mock_db'));
    deletedProductDb.products = deletedProductDb.products.filter((entry) => entry.id !== productId);
    globalThis.localStorage.setItem('shoe_store_mock_db', JSON.stringify(deletedProductDb));
    const invalidQuote = await request({
      method: 'GET',
      url: '/api/checkout/quote?shippingId=standard',
      headers: firstHeaders,
    });
    assert.equal(invalidQuote.status, 409);
  } finally {
    await vite.close();
    if (previousLocalStorage) {
      Object.defineProperty(globalThis, 'localStorage', previousLocalStorage);
    } else {
      delete globalThis.localStorage;
    }
  }
});

test('catalog fake API đọc seed ban đầu, CRUD sản phẩm/thương hiệu và lưu thay đổi vào mock DB', async () => {
  const previousLocalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const values = new Map();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, String(value)),
      removeItem: (key) => values.delete(key),
    },
  });

  const vite = await createServer({
    server: { middlewareMode: true },
    appType: 'custom',
  });

  try {
    const { request } = await vite.ssrLoadModule('/src/services/mockApi.js');
    const products = await request({ method: 'GET', url: '/api/products' });
    const brands = await request({ method: 'GET', url: '/api/brands' });
    assert.equal(products.status, 200);
    assert.equal(products.data.length, 26);
    assert.equal(brands.status, 200);
    assert.equal(brands.data.length, 5);

    const kineticProducts = await request({
      method: 'GET',
      url: '/api/product/kinetic',
    });
    assert.equal(kineticProducts.status, 200);
    assert.ok(kineticProducts.data.length > 0);
    assert.ok(kineticProducts.data.every((product) => product.brandId === 'kinetic'));

    const productsForUnknownBrand = await request({
      method: 'GET',
      url: '/api/product/unknown-brand',
    });
    assert.deepEqual(productsForUnknownBrand.data, []);

    const createdBrand = await request({
      method: 'POST',
      url: '/api/brands',
      body: { id: 'api-brand', name: 'API Brand' },
    });
    assert.equal(createdBrand.status, 201);

    const invalidProduct = await request({
      method: 'POST',
      url: '/api/products',
      body: { id: 'incomplete', name: 'Incomplete product' },
    });
    assert.equal(invalidProduct.status, 422);

    const createdProduct = await request({
      method: 'POST',
      url: '/api/products',
      body: {
        id: 'api-product',
        sku: 'API-001',
        name: 'API Product',
        brandId: 'api-brand',
        category: 'running',
        tags: [],
        price: 250000,
        sizes: [39, 40],
        image: '',
        description: '',
        rating: 0,
        reviews: 0,
        colors: [],
      },
    });
    assert.equal(createdProduct.status, 201);

    const updatedProduct = await request({
      method: 'PATCH',
      url: '/api/products/api-product',
      body: { price: 275000 },
    });
    assert.equal(updatedProduct.status, 200);
    assert.equal(updatedProduct.data.price, 275000);

    const updatedBrand = await request({
      method: 'PUT',
      url: '/api/brands/api-brand',
      body: { name: 'Updated API Brand' },
    });
    assert.equal(updatedBrand.status, 200);
    assert.equal(updatedBrand.data.name, 'Updated API Brand');

    const deleteInUseBrand = await request({
      method: 'DELETE',
      url: '/api/brands/api-brand',
    });
    assert.equal(deleteInUseBrand.status, 409);

    const savedDb = JSON.parse(globalThis.localStorage.getItem('shoe_store_mock_db'));
    assert.equal(savedDb.products.find((product) => product.id === 'api-product').price, 275000);
    assert.equal(savedDb.brands.find((brand) => brand.id === 'api-brand').name, 'Updated API Brand');

    const deletedProduct = await request({
      method: 'DELETE',
      url: '/api/products/api-product',
    });
    assert.equal(deletedProduct.status, 200);
    const deletedBrand = await request({
      method: 'DELETE',
      url: '/api/brands/api-brand',
    });
    assert.deepEqual(deletedBrand.data, { deleted: true, id: 'api-brand' });
  } finally {
    await vite.close();
    if (previousLocalStorage) {
      Object.defineProperty(globalThis, 'localStorage', previousLocalStorage);
    } else {
      delete globalThis.localStorage;
    }
  }
});

test('fake API đăng ký tài khoản với email chuẩn hóa, chống trùng và chỉ lưu password dạng hash', async () => {
  const previousLocalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const values = new Map();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, String(value)),
      removeItem: (key) => values.delete(key),
    },
  });

  const vite = await createServer({
    server: { middlewareMode: true },
    appType: 'custom',
  });

  try {
    const { request } = await vite.ssrLoadModule('/src/services/mockApi.js');
    const registered = await request({
      method: 'POST',
      url: '/api/auth/register',
      body: {
        name: 'Nguyễn Thị B',
        email: ' New@Example.com ',
        phone: '0987654321',
        password: 'password123',
      },
    });

    assert.equal(registered.status, 201);
    assert.equal(registered.data.email, 'new@example.com');
    assert.equal(registered.data.phone, '0987654321');

    const duplicate = await request({
      method: 'POST',
      url: '/api/auth/register',
      body: {
        name: 'Nguyễn Thị B',
        email: 'NEW@example.com',
        password: 'password123',
      },
    });
    assert.equal(duplicate.status, 409);

    const db = JSON.parse(globalThis.localStorage.getItem('shoe_store_mock_db'));
    const savedUser = db.users.find((user) => user.id === registered.data.id);
    assert.ok(savedUser.auth.hash);
    assert.equal('password' in savedUser, false);

    const login = await request({
      method: 'POST',
      url: '/api/auth/login',
      body: { email: 'NEW@example.com', password: 'password123' },
    });
    assert.equal(login.status, 200);
    assert.equal(login.data.user.id, registered.data.id);
  } finally {
    await vite.close();
    if (previousLocalStorage) {
      Object.defineProperty(globalThis, 'localStorage', previousLocalStorage);
    } else {
      delete globalThis.localStorage;
    }
  }
});

test('DELETE user xóa tài khoản, bản ghi mock và token liên quan', async () => {
  const previousLocalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const values = new Map();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, String(value)),
      removeItem: (key) => values.delete(key),
    },
  });

  const vite = await createServer({
    server: { middlewareMode: true },
    appType: 'custom',
  });

  try {
    const { request } = await vite.ssrLoadModule('/src/services/mockApi.js');
    const registered = await request({
      method: 'POST',
      url: '/api/auth/register',
      body: {
        name: 'Nguyễn Thị B',
        email: 'new@example.com',
        phone: '0987654321',
        password: 'password123',
      },
    });
    assert.equal(registered.status, 201);

    globalThis.localStorage.setItem('shoe_store_accounts', JSON.stringify([{
      ...registered.data,
      auth: { hash: 'hash', salt: 'salt' },
    }]));

    const db = JSON.parse(globalThis.localStorage.getItem('shoe_store_mock_db'));
    const userId = registered.data.id;
    db.authTokens['test-session-token'] = userId;
    globalThis.localStorage.setItem('shoe_store_mock_db', JSON.stringify(db));

    const deleted = await request({
      method: 'DELETE',
      url: `/api/users/${userId}`,
    });
    assert.equal(deleted.status, 200);
    assert.deepEqual(deleted.data, { deleted: true, id: userId });

    const apiLogin = await request({
      method: 'POST',
      url: '/api/auth/login',
      body: { email: registered.data.email, password: 'password123' },
    });
    assert.equal(apiLogin.status, 401);

    const users = await request({ method: 'GET', url: '/api/users' });
    assert.deepEqual(users.data, []);

    const updatedDb = JSON.parse(globalThis.localStorage.getItem('shoe_store_mock_db'));
    assert.equal(updatedDb.users.some((user) => user.id === userId), false);
    assert.equal('test-session-token' in updatedDb.authTokens, false);

    const missing = await request({
      method: 'DELETE',
      url: `/api/users/${userId}`,
    });
    assert.equal(missing.status, 404);
  } finally {
    await vite.close();
    if (previousLocalStorage) {
      Object.defineProperty(globalThis, 'localStorage', previousLocalStorage);
    } else {
      delete globalThis.localStorage;
    }
  }
});

test('fake API sổ địa chỉ xác thực, cô lập theo tài khoản và giữ một địa chỉ mặc định', async () => {
  const previousLocalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const values = new Map();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, String(value)),
      removeItem: (key) => values.delete(key),
    },
  });

  const vite = await createServer({
    server: { middlewareMode: true },
    appType: 'custom',
  });

  try {
    const { request } = await vite.ssrLoadModule('/src/services/mockApi.js');
    const firstUser = await request({
      method: 'POST',
      url: '/api/auth/register',
      body: { name: 'Nguyễn A', email: 'a@example.com', password: 'password123' },
    });
    const secondUser = await request({
      method: 'POST',
      url: '/api/auth/register',
      body: { name: 'Nguyễn B', email: 'b@example.com', password: 'password123' },
    });
    const firstLogin = await request({
      method: 'POST',
      url: '/api/auth/login',
      body: { email: 'a@example.com', password: 'password123' },
    });
    const secondLogin = await request({
      method: 'POST',
      url: '/api/auth/login',
      body: { email: 'b@example.com', password: 'password123' },
    });
    const firstHeaders = { authorization: `Bearer ${firstLogin.data.token}` };
    const secondHeaders = { authorization: `Bearer ${secondLogin.data.token}` };

    const unauthorized = await request({ method: 'GET', url: '/api/addresses' });
    assert.equal(unauthorized.status, 401);

    const firstAddress = await request({
      method: 'POST',
      url: '/api/addresses',
      headers: firstHeaders,
      body: {
        label: 'Nhà riêng',
        name: 'Nguyễn A',
        phone: '0987654321',
        address: 'Địa chỉ A',
      },
    });
    assert.equal(firstAddress.status, 201);
    assert.equal(firstAddress.data.length, 1);
    assert.equal(firstAddress.data[0].isDefault, true);

    const secondAddress = await request({
      method: 'POST',
      url: '/api/addresses',
      headers: firstHeaders,
      body: {
        label: 'Văn phòng',
        name: 'Nguyễn A',
        phone: '0987654321',
        address: 'Địa chỉ B',
      },
    });
    assert.equal(secondAddress.data[1].isDefault, false);

    const otherUserAddresses = await request({
      method: 'GET',
      url: '/api/addresses',
      headers: secondHeaders,
    });
    assert.deepEqual(otherUserAddresses.data, []);

    const otherUserUpdate = await request({
      method: 'PUT',
      url: `/api/addresses/${firstAddress.data[0].id}`,
      headers: secondHeaders,
      body: {
        label: 'Nhà riêng',
        name: 'Nguyễn B',
        phone: '0987654321',
        address: 'Không được phép sửa',
      },
    });
    assert.equal(otherUserUpdate.status, 404);

    const setDefault = await request({
      method: 'PATCH',
      url: `/api/addresses/${secondAddress.data[1].id}/default`,
      headers: firstHeaders,
    });
    assert.equal(setDefault.status, 200);
    assert.deepEqual(setDefault.data.map((item) => item.isDefault), [false, true]);

    const updated = await request({
      method: 'PUT',
      url: `/api/addresses/${firstAddress.data[0].id}`,
      headers: firstHeaders,
      body: {
        label: 'Nhà',
        name: 'Nguyễn A',
        phone: '0987654321',
        address: 'Địa chỉ mới',
      },
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.data[0].address, 'Địa chỉ mới');

    const deletedDefault = await request({
      method: 'DELETE',
      url: `/api/addresses/${secondAddress.data[1].id}`,
      headers: firstHeaders,
    });
    assert.equal(deletedDefault.status, 200);
    assert.equal(deletedDefault.data.length, 1);
    assert.equal(deletedDefault.data[0].isDefault, true);

    const db = JSON.parse(globalThis.localStorage.getItem('shoe_store_mock_db'));
    assert.deepEqual(Object.keys(db.addresses), [firstUser.data.id]);
    assert.equal(db.addresses[secondUser.data.id], undefined);
  } finally {
    await vite.close();
    if (previousLocalStorage) {
      Object.defineProperty(globalThis, 'localStorage', previousLocalStorage);
    } else {
      delete globalThis.localStorage;
    }
  }
});

test('fake API chuyển sổ địa chỉ cũ sang mock DB sau lần xác thực đầu tiên', async () => {
  const previousLocalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const values = new Map();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, String(value)),
      removeItem: (key) => values.delete(key),
    },
  });

  const vite = await createServer({
    server: { middlewareMode: true },
    appType: 'custom',
  });

  try {
    const { request } = await vite.ssrLoadModule('/src/services/mockApi.js');
    const registered = await request({
      method: 'POST',
      url: '/api/auth/register',
      body: { name: 'Nguyễn A', email: 'a@example.com', password: 'password123' },
    });
    const login = await request({
      method: 'POST',
      url: '/api/auth/login',
      body: { email: 'a@example.com', password: 'password123' },
    });
    globalThis.localStorage.setItem('shoe_store_addresses', JSON.stringify({
      [registered.data.id]: [{
        id: 'legacy-address',
        label: 'Nhà riêng',
        name: 'Nguyễn A',
        phone: '0987654321',
        address: 'Địa chỉ cũ',
      }],
    }));

    const response = await request({
      method: 'GET',
      url: '/api/addresses',
      headers: { authorization: `Bearer ${login.data.token}` },
    });
    assert.equal(response.status, 200);
    assert.equal(response.data[0].id, 'legacy-address');
    assert.equal(response.data[0].isDefault, true);

    const db = JSON.parse(globalThis.localStorage.getItem('shoe_store_mock_db'));
    assert.equal(db.addresses[registered.data.id][0].address, 'Địa chỉ cũ');
    assert.deepEqual(JSON.parse(globalThis.localStorage.getItem('shoe_store_addresses')), {});
  } finally {
    await vite.close();
    if (previousLocalStorage) {
      Object.defineProperty(globalThis, 'localStorage', previousLocalStorage);
    } else {
      delete globalThis.localStorage;
    }
  }
});

test('mock DB cũ tự loại tài khoản demo hardcode', async () => {
  const previousLocalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const values = new Map();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, String(value)),
      removeItem: (key) => values.delete(key),
    },
  });

  const vite = await createServer({
    server: { middlewareMode: true },
    appType: 'custom',
  });

  try {
    const { request } = await vite.ssrLoadModule('/src/services/mockApi.js');
    await request({ method: 'GET', url: '/api/users' });

    const db = JSON.parse(globalThis.localStorage.getItem('shoe_store_mock_db'));
    db.users.push({
      id: 'user-1',
      email: 'user@example.com',
      password: '123456',
      name: 'Nguyễn Văn A',
      phone: '0912345678',
      role: 'customer',
    });
    db.authTokens['legacy-demo-token'] = 'user-1';
    globalThis.localStorage.setItem('shoe_store_mock_db', JSON.stringify(db));

    const login = await request({
      method: 'POST',
      url: '/api/auth/login',
      body: { email: 'user@example.com', password: '123456' },
    });
    assert.equal(login.status, 401);

    const updatedDb = JSON.parse(globalThis.localStorage.getItem('shoe_store_mock_db'));
    assert.equal(updatedDb.users.some((user) => user.id === 'user-1'), false);
    assert.equal('legacy-demo-token' in updatedDb.authTokens, false);
  } finally {
    await vite.close();
    if (previousLocalStorage) {
      Object.defineProperty(globalThis, 'localStorage', previousLocalStorage);
    } else {
      delete globalThis.localStorage;
    }
  }
});

test('fake API quên mật khẩu tạo token một lần và đặt lại mật khẩu được', async () => {
  const previousLocalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const values = new Map();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, String(value)),
      removeItem: (key) => values.delete(key),
    },
  });

  const vite = await createServer({
    server: { middlewareMode: true },
    appType: 'custom',
  });

  try {
    const { request } = await vite.ssrLoadModule('/src/services/mockApi.js');
    const { hashPassword, verifyPassword } = await vite.ssrLoadModule('/src/services/authCrypto.js');
    const registered = await request({
      method: 'POST',
      url: '/api/auth/register',
      body: {
        name: 'Nguyễn Thị B',
        email: 'reset@example.com',
        phone: '0987654321',
        password: 'oldPass123',
      },
    });
    assert.equal(registered.status, 201);
    globalThis.localStorage.setItem('shoe_store_accounts', JSON.stringify([{
      ...registered.data,
      auth: await hashPassword('oldPass123'),
    }]));

    const requestReset = await request({
      method: 'POST',
      url: '/api/auth/forgot-password',
      body: { email: 'RESET@example.com' },
    });
    assert.equal(requestReset.status, 200);
    assert.equal(requestReset.data.delivery, 'mock');
    assert.equal(typeof requestReset.data.resetToken, 'string');

    const validToken = await request({
      method: 'POST',
      url: '/api/auth/validate-reset-token',
      body: { token: requestReset.data.resetToken },
    });
    assert.equal(validToken.status, 200);

    const reset = await request({
      method: 'POST',
      url: '/api/auth/reset-password',
      body: { token: requestReset.data.resetToken, newPassword: 'newPass123' },
    });
    assert.equal(reset.status, 200);

    const reusedToken = await request({
      method: 'POST',
      url: '/api/auth/validate-reset-token',
      body: { token: requestReset.data.resetToken },
    });
    assert.equal(reusedToken.status, 400);

    const oldLogin = await request({
      method: 'POST',
      url: '/api/auth/login',
      body: { email: 'reset@example.com', password: 'oldPass123' },
    });
    assert.equal(oldLogin.status, 401);

    const newLogin = await request({
      method: 'POST',
      url: '/api/auth/login',
      body: { email: 'reset@example.com', password: 'newPass123' },
    });
    assert.equal(newLogin.status, 200);

    const accounts = JSON.parse(globalThis.localStorage.getItem('shoe_store_accounts'));
    assert.equal(await verifyPassword('newPass123', accounts[0].auth), true);
  } finally {
    await vite.close();
    if (previousLocalStorage) {
      Object.defineProperty(globalThis, 'localStorage', previousLocalStorage);
    } else {
      delete globalThis.localStorage;
    }
  }
});

test('fake API cập nhật hồ sơ yêu cầu phiên hợp lệ, chặn email trùng và đồng bộ dữ liệu user', async () => {
  const previousLocalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const values = new Map();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, String(value)),
      removeItem: (key) => values.delete(key),
    },
  });

  const vite = await createServer({
    server: { middlewareMode: true },
    appType: 'custom',
  });

  try {
    const { request } = await vite.ssrLoadModule('/src/services/mockApi.js');
    const registerUser = (name, email) => request({
      method: 'POST',
      url: '/api/auth/register',
      body: { name, email, phone: '', password: 'password123' },
    });
    const first = await registerUser('Nguyễn Thị A', 'first@example.com');
    const second = await registerUser('Nguyễn Thị B', 'second@example.com');
    assert.equal(first.status, 201);
    assert.equal(second.status, 201);
    globalThis.localStorage.setItem('shoe_store_accounts', JSON.stringify([
      { ...first.data, auth: { hash: 'hash-1', salt: 'salt-1' } },
      { ...second.data, auth: { hash: 'hash-2', salt: 'salt-2' } },
    ]));

    const login = await request({
      method: 'POST',
      url: '/api/auth/login',
      body: { email: 'first@example.com', password: 'password123' },
    });
    const headers = { authorization: `Bearer ${login.data.token}` };

    const unauthenticated = await request({
      method: 'PUT',
      url: '/api/auth/profile',
      body: { name: 'Updated', email: 'updated@example.com' },
    });
    assert.equal(unauthenticated.status, 401);

    const duplicateEmail = await request({
      method: 'PUT',
      url: '/api/auth/profile',
      headers,
      body: { name: 'Updated', email: 'second@example.com', phone: '0912345678' },
    });
    assert.equal(duplicateEmail.status, 409);

    const updated = await request({
      method: 'PUT',
      url: '/api/auth/profile',
      headers,
      body: {
        name: ' Nguyễn Thị A mới ',
        email: ' Updated@Example.com ',
        phone: '0912345678',
      },
    });
    assert.equal(updated.status, 200);
    assert.deepEqual(updated.data.user, {
      id: first.data.id,
      name: 'Nguyễn Thị A mới',
      email: 'updated@example.com',
      phone: '0912345678',
      role: 'customer',
    });

    const currentUser = await request({
      method: 'GET',
      url: '/api/auth/me',
      headers,
    });
    assert.equal(currentUser.data.email, 'updated@example.com');
    const users = await request({ method: 'GET', url: '/api/users' });
    assert.equal(users.data.find((user) => user.id === first.data.id).email, 'updated@example.com');

    const loginWithUpdatedEmail = await request({
      method: 'POST',
      url: '/api/auth/login',
      body: { email: 'updated@example.com', password: 'password123' },
    });
    assert.equal(loginWithUpdatedEmail.status, 200);
  } finally {
    await vite.close();
    if (previousLocalStorage) {
      Object.defineProperty(globalThis, 'localStorage', previousLocalStorage);
    } else {
      delete globalThis.localStorage;
    }
  }
});

test('fake API đổi mật khẩu yêu cầu phiên, xác minh mật khẩu hiện tại và đồng bộ mật khẩu mới', async () => {
  const previousLocalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const values = new Map();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, String(value)),
      removeItem: (key) => values.delete(key),
    },
  });

  const vite = await createServer({
    server: { middlewareMode: true },
    appType: 'custom',
  });

  try {
    const { request } = await vite.ssrLoadModule('/src/services/mockApi.js');
    const { hashPassword, verifyPassword } = await vite.ssrLoadModule('/src/services/authCrypto.js');
    const registered = await request({
      method: 'POST',
      url: '/api/auth/register',
      body: {
        name: 'Nguyễn Thị A',
        email: 'password@example.com',
        phone: '',
        password: 'oldPass123',
      },
    });
    assert.equal(registered.status, 201);
    globalThis.localStorage.setItem('shoe_store_accounts', JSON.stringify([{
      ...registered.data,
      auth: await hashPassword('oldPass123'),
    }]));

    const firstLogin = await request({
      method: 'POST',
      url: '/api/auth/login',
      body: { email: 'password@example.com', password: 'oldPass123' },
    });
    const activeLogin = await request({
      method: 'POST',
      url: '/api/auth/login',
      body: { email: 'password@example.com', password: 'oldPass123' },
    });

    const unauthenticated = await request({
      method: 'POST',
      url: '/api/auth/change-password',
      body: { currentPassword: 'oldPass123', newPassword: 'newPass123' },
    });
    assert.equal(unauthenticated.status, 401);

    const wrongPassword = await request({
      method: 'POST',
      url: '/api/auth/change-password',
      headers: { authorization: `Bearer ${activeLogin.data.token}` },
      body: { currentPassword: 'incorrect', newPassword: 'newPass123' },
    });
    assert.equal(wrongPassword.status, 401);

    const samePassword = await request({
      method: 'POST',
      url: '/api/auth/change-password',
      headers: { authorization: `Bearer ${activeLogin.data.token}` },
      body: { currentPassword: 'oldPass123', newPassword: 'oldPass123' },
    });
    assert.equal(samePassword.status, 422);

    const changed = await request({
      method: 'POST',
      url: '/api/auth/change-password',
      headers: { authorization: `Bearer ${activeLogin.data.token}` },
      body: { currentPassword: 'oldPass123', newPassword: 'newPass123' },
    });
    assert.equal(changed.status, 200);

    const oldSession = await request({
      method: 'GET',
      url: '/api/auth/me',
      headers: { authorization: `Bearer ${firstLogin.data.token}` },
    });
    assert.equal(oldSession.status, 401);
    const currentSession = await request({
      method: 'GET',
      url: '/api/auth/me',
      headers: { authorization: `Bearer ${activeLogin.data.token}` },
    });
    assert.equal(currentSession.status, 200);

    const oldPasswordLogin = await request({
      method: 'POST',
      url: '/api/auth/login',
      body: { email: 'password@example.com', password: 'oldPass123' },
    });
    assert.equal(oldPasswordLogin.status, 401);
    const newPasswordLogin = await request({
      method: 'POST',
      url: '/api/auth/login',
      body: { email: 'password@example.com', password: 'newPass123' },
    });
    assert.equal(newPasswordLogin.status, 200);

    const changedAndLoggedOut = await request({
      method: 'POST',
      url: '/api/auth/change-password',
      headers: { authorization: `Bearer ${newPasswordLogin.data.token}` },
      body: {
        currentPassword: 'newPass123',
        newPassword: 'anotherPass123',
        logoutAfterChange: true,
      },
    });
    assert.equal(changedAndLoggedOut.status, 200);

    const revokedSession = await request({
      method: 'GET',
      url: '/api/auth/me',
      headers: { authorization: `Bearer ${newPasswordLogin.data.token}` },
    });
    assert.equal(revokedSession.status, 401);

    const finalLogin = await request({
      method: 'POST',
      url: '/api/auth/login',
      body: { email: 'password@example.com', password: 'anotherPass123' },
    });
    assert.equal(finalLogin.status, 200);

    const accounts = JSON.parse(globalThis.localStorage.getItem('shoe_store_accounts'));
    assert.equal(await verifyPassword('anotherPass123', accounts[0].auth), true);
  } finally {
    await vite.close();
    if (previousLocalStorage) {
      Object.defineProperty(globalThis, 'localStorage', previousLocalStorage);
    } else {
      delete globalThis.localStorage;
    }
  }
});

test('orders require bearer ownership and customers cannot elevate status', async () => {
  const previousLocalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const values = new Map();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, String(value)),
      removeItem: (key) => values.delete(key),
    },
  });

  const vite = await createServer({
    server: { middlewareMode: true },
    appType: 'custom',
  });

  try {
    const { request } = await vite.ssrLoadModule('/src/services/mockApi.js');
    const registerAndLogin = async (email) => {
      const registered = await request({
        method: 'POST',
        url: '/api/auth/register',
        body: { name: email, email, password: 'password123' },
      });
      assert.equal(registered.status, 201);
      const login = await request({
        method: 'POST',
        url: '/api/auth/login',
        body: { email, password: 'password123' },
      });
      assert.equal(login.status, 200);
      return {
        userId: registered.data.id,
        headers: { authorization: `Bearer ${login.data.token}` },
      };
    };
    const firstUser = await registerAndLogin('first@example.com');
    const secondUser = await registerAndLogin('second@example.com');
    const db = JSON.parse(globalThis.localStorage.getItem('shoe_store_mock_db'));
    db.orders = [
      { id: 'pending-order', userId: firstUser.userId, status: 'pending', items: [] },
      { id: 'confirmed-order', userId: firstUser.userId, status: 'confirmed', items: [] },
      { id: 'delivered-order', userId: firstUser.userId, status: 'delivered', items: [] },
      { id: 'development-order', userId: firstUser.userId, status: 'pending', items: [] },
      { id: 'other-order', userId: secondUser.userId, status: 'pending', items: [] },
    ];
    globalThis.localStorage.setItem('shoe_store_mock_db', JSON.stringify(db));

    const unauthenticated = await request({
      method: 'GET',
      url: `/api/orders?userId=${firstUser.userId}`,
    });
    assert.equal(unauthenticated.status, 401);

    const orders = await request({
      method: 'GET',
      url: `/api/orders?userId=${secondUser.userId}`,
      headers: firstUser.headers,
    });
    assert.deepEqual(orders.data.map((order) => order.id), [
      'pending-order',
      'confirmed-order',
      'delivered-order',
      'development-order',
    ]);

    const crossAccountRead = await request({
      method: 'GET',
      url: `/api/orders/other-order?userId=${firstUser.userId}`,
      headers: firstUser.headers,
    });
    assert.equal(crossAccountRead.status, 404);

    const elevationAttempt = await request({
      method: 'PATCH',
      url: '/api/orders/pending-order/status',
      headers: firstUser.headers,
      body: { status: 'confirmed' },
    });
    assert.equal(elevationAttempt.status, 422);

    const pendingCancel = await request({
      method: 'PATCH',
      url: '/api/orders/pending-order/status',
      headers: firstUser.headers,
      body: { status: 'cancelled' },
    });
    assert.equal(pendingCancel.status, 200);

    const confirmedCancel = await request({
      method: 'PATCH',
      url: '/api/orders/confirmed-order/status',
      headers: firstUser.headers,
      body: { status: 'cancelled' },
    });
    assert.equal(confirmedCancel.status, 422);

    for (const status of ['confirmed', 'shipping', 'delivered']) {
      const updated = await request({
        method: 'PATCH',
        url: '/api/orders/development-order/status',
        headers: firstUser.headers,
        body: { status, developmentTransition: true },
      });
      assert.equal(updated.status, 200);
      assert.equal(updated.data.status, status);
    }

    const earlyReturn = await request({
      method: 'POST',
      url: '/api/orders/pending-order/return-request',
      headers: firstUser.headers,
      body: { reason: 'Wrong size' },
    });
    assert.equal(earlyReturn.status, 422);

    const returnRequest = await request({
      method: 'POST',
      url: '/api/orders/delivered-order/return-request',
      headers: firstUser.headers,
      body: { reason: 'Wrong size' },
    });
    assert.equal(returnRequest.status, 201);
    assert.equal(returnRequest.data.returnRequest.status, 'pending_review');

    const duplicateReturn = await request({
      method: 'POST',
      url: '/api/orders/delivered-order/return-request',
      headers: firstUser.headers,
      body: { reason: 'Changed reason' },
    });
    assert.equal(duplicateReturn.status, 409);

    const crossAccountReturn = await request({
      method: 'POST',
      url: '/api/orders/other-order/return-request',
      headers: firstUser.headers,
      body: { reason: 'Wrong size' },
    });
    assert.equal(crossAccountReturn.status, 404);
  } finally {
    await vite.close();
    if (previousLocalStorage) {
      Object.defineProperty(globalThis, 'localStorage', previousLocalStorage);
    } else {
      delete globalThis.localStorage;
    }
  }
});

test('reviews require a delivered purchase and validate product, rating, and reviewer identity', async () => {
  const previousLocalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const values = new Map();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, String(value)),
      removeItem: (key) => values.delete(key),
    },
  });

  const vite = await createServer({
    server: { middlewareMode: true },
    appType: 'custom',
  });

  try {
    const { request } = await vite.ssrLoadModule('/src/services/mockApi.js');
    const registerAndLogin = async (name, email) => {
      const registered = await request({
        method: 'POST',
        url: '/api/auth/register',
        body: { name, email, password: 'password123' },
      });
      assert.equal(registered.status, 201);
      const login = await request({
        method: 'POST',
        url: '/api/auth/login',
        body: { email, password: 'password123' },
      });
      assert.equal(login.status, 200);
      return {
        userId: registered.data.id,
        headers: { authorization: `Bearer ${login.data.token}` },
      };
    };
    const buyer = await registerAndLogin('Nguyễn An', 'buyer@example.com');
    const otherUser = await registerAndLogin('Lê Bình', 'other@example.com');
    const productId = 'air-flow-glide-90';
    const db = JSON.parse(globalThis.localStorage.getItem('shoe_store_mock_db'));
    db.orders = [
      {
        id: 'pending-review-order',
        userId: buyer.userId,
        status: 'pending',
        items: [{ id: productId }],
      },
      {
        id: 'delivered-review-order',
        userId: buyer.userId,
        status: 'delivered',
        items: [{ id: productId }],
      },
      {
        id: 'other-pending-order',
        userId: otherUser.userId,
        status: 'pending',
        items: [{ id: productId }],
      },
    ];
    globalThis.localStorage.setItem('shoe_store_mock_db', JSON.stringify(db));

    const reviewBody = { productId, rating: 5, comment: 'Giày rất êm.' };
    const unauthenticated = await request({
      method: 'POST',
      url: '/api/reviews',
      body: reviewBody,
    });
    assert.equal(unauthenticated.status, 401);

    const notDelivered = await request({
      method: 'POST',
      url: '/api/reviews',
      headers: otherUser.headers,
      body: reviewBody,
    });
    assert.equal(notDelivered.status, 403);

    const invalidProduct = await request({
      method: 'POST',
      url: '/api/reviews',
      headers: buyer.headers,
      body: { ...reviewBody, productId: 'missing-product' },
    });
    assert.equal(invalidProduct.status, 404);

    for (const rating of [0, -1, 5.5, 6, '5']) {
      const invalidRating = await request({
        method: 'POST',
        url: '/api/reviews',
        headers: buyer.headers,
        body: { ...reviewBody, rating },
      });
      assert.equal(invalidRating.status, 422);
    }

    const longComment = await request({
      method: 'POST',
      url: '/api/reviews',
      headers: buyer.headers,
      body: { ...reviewBody, comment: 'x'.repeat(1001) },
    });
    assert.equal(longComment.status, 422);

    const created = await request({
      method: 'POST',
      url: '/api/reviews',
      headers: buyer.headers,
      body: { ...reviewBody, author: 'Spoofed Name' },
    });
    assert.equal(created.status, 201);
    assert.equal(created.data.author, 'Nguyễn An');
    assert.equal(created.data.verifiedPurchase, true);
    assert.equal(created.data.rating, 5);
  } finally {
    await vite.close();
    if (previousLocalStorage) {
      Object.defineProperty(globalThis, 'localStorage', previousLocalStorage);
    } else {
      delete globalThis.localStorage;
    }
  }
});

test('fake API validate tồn kho số nguyên không âm, đồng bộ stockBySize và hỗ trợ điều chỉnh tồn', async () => {
  const previousLocalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const values = new Map();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, String(value)),
      removeItem: (key) => values.delete(key),
    },
  });

  const vite = await createServer({
    server: { middlewareMode: true },
    appType: 'custom',
  });

  try {
    const { request } = await vite.ssrLoadModule('/src/services/mockApi.js');
    const products = await request({ method: 'GET', url: '/api/products' });
    assert.equal(products.status, 200);
    assert.ok(products.data.every((product) =>
      product.sizes.every((size) => Number.isInteger(product.stockBySize[size]) && product.stockBySize[size] >= 0)
    ));

    const baseProduct = {
      id: 'inventory-product',
      sku: 'INV-001',
      name: 'Inventory Product',
      brandId: 'kinetic',
      category: 'running',
      tags: [],
      price: 1000000,
      sizes: [39, 40],
      image: '',
      description: '',
      rating: 0,
      reviews: 0,
      colors: [],
    };
    const createProduct = (stockBySize) => request({
      method: 'POST',
      url: '/api/products',
      body: { ...baseProduct, stockBySize },
    });

    assert.equal((await createProduct({ 39: 1.5 })).status, 422);
    assert.equal((await createProduct({ 39: -1 })).status, 422);
    assert.equal((await createProduct({ 41: 2 })).status, 422);

    const created = await createProduct({ 39: 2, 40: 0 });
    assert.equal(created.status, 201);
    assert.deepEqual(created.data.stockBySize, { 39: 2, 40: 0 });

    const patched = await request({
      method: 'PATCH',
      url: '/api/products/inventory-product',
      body: { stockBySize: { 39: 7 } },
    });
    assert.equal(patched.status, 200);
    assert.deepEqual(patched.data.stockBySize, { 39: 7, 40: 0 });
    let db = JSON.parse(globalThis.localStorage.getItem('shoe_store_mock_db'));
    assert.equal(db.inventory['inventory-product:39'], 7);
    assert.equal(db.inventory['inventory-product:40'], 0);

    const replaced = await request({
      method: 'PUT',
      url: '/api/products/inventory-product',
      body: { stockBySize: { 39: 4, 40: 6 } },
    });
    assert.equal(replaced.status, 200);
    assert.deepEqual(replaced.data.stockBySize, { 39: 4, 40: 6 });

    const invalidPatch = await request({
      method: 'PATCH',
      url: '/api/products/inventory-product',
      body: { stockBySize: { 39: 2.5 } },
    });
    assert.equal(invalidPatch.status, 422);
    const invalidSizePatch = await request({
      method: 'PATCH',
      url: '/api/products/inventory-product',
      body: { stockBySize: { 41: 2 } },
    });
    assert.equal(invalidSizePatch.status, 422);

    const inventoryList = await request({
      method: 'GET',
      url: '/api/inventory?productId=inventory-product',
    });
    assert.equal(inventoryList.status, 200);
    assert.deepEqual(inventoryList.data, [
      { productId: 'inventory-product', size: 39, stock: 4 },
      { productId: 'inventory-product', size: 40, stock: 6 },
    ]);
    const inventoryDetail = await request({
      method: 'GET',
      url: '/api/inventory/inventory-product',
    });
    assert.equal(inventoryDetail.status, 200);
    assert.deepEqual(inventoryDetail.data.stockBySize, { 39: 4, 40: 6 });

    const restocked = await request({
      method: 'POST',
      url: '/api/inventory/adjustments',
      body: { productId: 'inventory-product', size: 39, delta: 5, reason: 'Nhập hàng' },
    });
    assert.equal(restocked.status, 200);
    assert.equal(restocked.data.previousStock, 4);
    assert.equal(restocked.data.stock, 9);
    assert.equal(restocked.data.stockBySize[39], 9);

    const overDeducted = await request({
      method: 'POST',
      url: '/api/inventory/adjustments',
      body: { productId: 'inventory-product', size: 39, delta: -100 },
    });
    assert.equal(overDeducted.status, 409);
    assert.equal(overDeducted.data.available, 9);
    assert.equal((await request({
      method: 'POST',
      url: '/api/inventory/adjustments',
      body: { productId: 'inventory-product', size: 39, delta: 1.5 },
    })).status, 422);
    assert.equal((await request({
      method: 'POST',
      url: '/api/inventory/adjustments',
      body: { productId: 'inventory-product', size: 41, delta: 1 },
    })).status, 422);
    assert.equal((await request({
      method: 'POST',
      url: '/api/inventory/adjustments',
      body: { productId: 'missing-product', size: 39, delta: 1 },
    })).status, 404);

    const directSet = await request({
      method: 'PATCH',
      url: '/api/inventory/inventory-product/40',
      body: { stock: 3, reason: 'Kiểm kê' },
    });
    assert.equal(directSet.status, 200);
    assert.equal(directSet.data.stock, 3);
    assert.equal((await request({
      method: 'PATCH',
      url: '/api/inventory/inventory-product/40',
      body: { stock: -1 },
    })).status, 422);

    const updatedProduct = await request({
      method: 'GET',
      url: '/api/products/inventory-product',
    });
    assert.deepEqual(updatedProduct.data.stockBySize, { 39: 9, 40: 3 });
    db = JSON.parse(globalThis.localStorage.getItem('shoe_store_mock_db'));
    assert.equal(db.inventory['inventory-product:39'], 9);
    assert.equal(db.inventory['inventory-product:40'], 3);
    assert.equal(db.products.find((product) => product.id === 'inventory-product').stockBySize[39], 9);
    assert.equal(db.inventoryAdjustments.length, 2);
  } finally {
    await vite.close();
    if (previousLocalStorage) {
      Object.defineProperty(globalThis, 'localStorage', previousLocalStorage);
    } else {
      delete globalThis.localStorage;
    }
  }
});

test('fake notification API yêu cầu đăng nhập, cô lập theo tài khoản, đánh dấu đọc/xóa và tự sinh theo sự kiện đơn', async () => {
  const previousLocalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const values = new Map();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, String(value)),
      removeItem: (key) => values.delete(key),
    },
  });

  const vite = await createServer({
    server: { middlewareMode: true },
    appType: 'custom',
  });

  try {
    const { request } = await vite.ssrLoadModule('/src/services/mockApi.js');
    const registerAndLogin = async (email) => {
      const registered = await request({
        method: 'POST',
        url: '/api/auth/register',
        body: { name: email, email, password: 'password123' },
      });
      assert.equal(registered.status, 201);
      const login = await request({
        method: 'POST',
        url: '/api/auth/login',
        body: { email, password: 'password123' },
      });
      assert.equal(login.status, 200);
      return {
        id: registered.data.id,
        headers: { authorization: `Bearer ${login.data.token}` },
      };
    };
    const firstUser = await registerAndLogin('notify-first@example.com');
    const secondUser = await registerAndLogin('notify-second@example.com');

    assert.equal((await request({
      method: 'GET',
      url: '/api/notifications',
    })).status, 401);
    assert.equal((await request({
      method: 'POST',
      url: '/api/notifications',
      body: { title: 'Không xác thực', message: 'Nội dung' },
    })).status, 401);

    assert.equal((await request({
      method: 'POST',
      url: '/api/notifications',
      headers: firstUser.headers,
      body: { title: '', message: 'Nội dung' },
    })).status, 422);
    assert.equal((await request({
      method: 'POST',
      url: '/api/notifications',
      headers: firstUser.headers,
      body: { title: 'Tiêu đề', message: '', link: 123 },
    })).status, 422);
    assert.equal((await request({
      method: 'POST',
      url: '/api/notifications',
      headers: firstUser.headers,
      body: { title: 'Tiêu đề', message: 'Nội dung', link: 123 },
    })).status, 422);
    assert.equal((await request({
      method: 'POST',
      url: '/api/notifications',
      headers: firstUser.headers,
      body: { title: 'Tiêu đề', message: 'Nội dung', link: 'https://example.com' },
    })).status, 422);
    assert.equal((await request({
      method: 'POST',
      url: '/api/notifications',
      headers: firstUser.headers,
      body: { title: 'Tiêu đề', message: 'Nội dung', link: '//example.com' },
    })).status, 422);

    const createdOne = await request({
      method: 'POST',
      url: '/api/notifications',
      headers: firstUser.headers,
      body: {
        title: 'Thông báo một',
        message: 'Nội dung một',
        link: '/orders/notify-one',
        type: 'system',
      },
    });
    assert.equal(createdOne.status, 201);
    assert.equal(createdOne.data.userId, firstUser.id);
    assert.equal(createdOne.data.read, false);
    const createdTwo = await request({
      method: 'POST',
      url: '/api/notifications',
      headers: firstUser.headers,
      body: { title: 'Thông báo hai', message: 'Nội dung hai' },
    });
    assert.equal(createdTwo.status, 201);

    const firstList = await request({
      method: 'GET',
      url: '/api/notifications',
      headers: firstUser.headers,
    });
    assert.equal(firstList.status, 200);
    assert.equal(firstList.data.length, 2);
    assert.deepEqual(
      firstList.data.map((item) => item.title).sort(),
      ['Thông báo hai', 'Thông báo một'],
    );
    assert.equal((await request({
      method: 'GET',
      url: '/api/notifications',
      headers: secondUser.headers,
    })).data.length, 0);

    assert.equal((await request({
      method: 'PATCH',
      url: `/api/notifications/${encodeURIComponent(createdOne.data.id)}/read`,
      headers: secondUser.headers,
    })).status, 404);
    assert.equal((await request({
      method: 'DELETE',
      url: `/api/notifications/${encodeURIComponent(createdOne.data.id)}`,
      headers: secondUser.headers,
    })).status, 404);

    const markedRead = await request({
      method: 'PATCH',
      url: `/api/notifications/${encodeURIComponent(createdOne.data.id)}/read`,
      headers: firstUser.headers,
    });
    assert.equal(markedRead.status, 200);
    assert.equal(markedRead.data.read, true);
    const unreadList = await request({
      method: 'GET',
      url: '/api/notifications?unread=true',
      headers: firstUser.headers,
    });
    assert.equal(unreadList.data.length, 1);
    assert.equal(unreadList.data[0].id, createdTwo.data.id);

    const markedAll = await request({
      method: 'PATCH',
      url: '/api/notifications/read-all',
      headers: firstUser.headers,
    });
    assert.equal(markedAll.status, 200);
    assert.equal(markedAll.data.updated, 1);
    assert.ok(markedAll.data.notifications.every((item) => item.read));
    assert.equal((await request({
      method: 'GET',
      url: '/api/notifications?unread=true',
      headers: firstUser.headers,
    })).data.length, 0);

    const deletedOne = await request({
      method: 'DELETE',
      url: `/api/notifications/${encodeURIComponent(createdOne.data.id)}`,
      headers: firstUser.headers,
    });
    assert.equal(deletedOne.status, 200);
    assert.equal((await request({
      method: 'GET',
      url: '/api/notifications',
      headers: firstUser.headers,
    })).data.length, 1);

    const imported = await request({
      method: 'POST',
      url: '/api/notifications/import',
      headers: firstUser.headers,
      body: {
        notifications: [
          {
            title: 'Thông báo cũ mới hơn',
            message: 'Nội dung cũ 1',
            link: '/products/legacy',
            type: 'legacy',
            read: true,
            createdAt: '2024-01-02T00:00:00.000Z',
          },
          {
            title: 'Thông báo cũ hơn',
            message: 'Nội dung cũ 2',
            type: 'legacy',
            read: false,
            createdAt: '2024-01-01T00:00:00.000Z',
          },
        ],
      },
    });
    assert.equal(imported.status, 201);
    assert.equal(imported.data.imported, 2);
    assert.equal(imported.data.notifications.length, 3);
    assert.equal(
      imported.data.notifications.find((item) => item.title === 'Thông báo cũ mới hơn').read,
      true,
    );
    assert.equal((await request({
      method: 'POST',
      url: '/api/notifications/import',
      headers: firstUser.headers,
      body: { notifications: [] },
    })).status, 422);

    const cleared = await request({
      method: 'DELETE',
      url: '/api/notifications',
      headers: firstUser.headers,
    });
    assert.equal(cleared.status, 200);
    assert.equal(cleared.data.count, 3);
    assert.equal((await request({
      method: 'GET',
      url: '/api/notifications',
      headers: firstUser.headers,
    })).data.length, 0);

    const dbWithOrders = JSON.parse(globalThis.localStorage.getItem('shoe_store_mock_db'));
    dbWithOrders.orders = [
      { id: 'notify-cancel', userId: firstUser.id, status: 'pending', items: [] },
      { id: 'notify-dev', userId: firstUser.id, status: 'pending', items: [] },
      { id: 'notify-return', userId: firstUser.id, status: 'delivered', items: [] },
      { id: 'notify-other', userId: secondUser.id, status: 'pending', items: [] },
    ];
    globalThis.localStorage.setItem('shoe_store_mock_db', JSON.stringify(dbWithOrders));

    assert.equal((await request({
      method: 'PATCH',
      url: '/api/orders/notify-cancel/status',
      headers: firstUser.headers,
      body: { status: 'cancelled' },
    })).status, 200);
    assert.equal((await request({
      method: 'PATCH',
      url: '/api/orders/notify-dev/status',
      headers: firstUser.headers,
      body: { status: 'confirmed', developmentTransition: true },
    })).status, 200);
    assert.equal((await request({
      method: 'POST',
      url: '/api/orders/notify-return/return-request',
      headers: firstUser.headers,
      body: { reason: 'Không vừa size' },
    })).status, 201);

    const eventNotifications = await request({
      method: 'GET',
      url: '/api/notifications',
      headers: firstUser.headers,
    });
    assert.equal(eventNotifications.status, 200);
    assert.equal(eventNotifications.data.length, 3);
    const byTitle = new Map(eventNotifications.data.map((item) => [item.title, item]));
    assert.ok(byTitle.has('Đơn hàng đã hủy'));
    assert.ok(byTitle.has('Cập nhật đơn hàng'));
    assert.ok(byTitle.has('Đã gửi yêu cầu trả hàng'));
    assert.match(byTitle.get('Cập nhật đơn hàng').message, /Đã xác nhận/);
    assert.equal(byTitle.get('Cập nhật đơn hàng').link, '/orders/notify-dev');
    assert.equal((await request({
      method: 'GET',
      url: '/api/notifications',
      headers: secondUser.headers,
    })).data.length, 0);

    const dbBeforeCap = JSON.parse(globalThis.localStorage.getItem('shoe_store_mock_db'));
    const baseTime = Date.parse('2025-01-01T00:00:00.000Z');
    dbBeforeCap.notifications = [
      ...dbBeforeCap.notifications,
      ...Array.from({ length: 55 }, (_, index) => ({
        id: `legacy-notify-${index}`,
        userId: firstUser.id,
        title: `Thông báo cũ ${index}`,
        message: 'Nội dung cũ',
        read: false,
        createdAt: new Date(baseTime + index * 1000).toISOString(),
      })),
    ];
    globalThis.localStorage.setItem('shoe_store_mock_db', JSON.stringify(dbBeforeCap));
    const capped = await request({
      method: 'GET',
      url: '/api/notifications',
      headers: firstUser.headers,
    });
    assert.equal(capped.status, 200);
    assert.equal(capped.data.length, 50);
  } finally {
    await vite.close();
    if (previousLocalStorage) {
      Object.defineProperty(globalThis, 'localStorage', previousLocalStorage);
    } else {
      delete globalThis.localStorage;
    }
  }
});

test('fake API trang chủ đếm danh mục động và chọn sản phẩm hot theo đơn hàng chưa hủy', async () => {
  const previousLocalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const values = new Map();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, String(value)),
      removeItem: (key) => values.delete(key),
    },
  });

  const vite = await createServer({
    server: { middlewareMode: true },
    appType: 'custom',
  });

  try {
    const { request } = await vite.ssrLoadModule('/src/services/mockApi.js');
    const homepage = await request({ method: 'GET', url: '/api/homepage' });
    assert.equal(homepage.status, 200);
    assert.equal(homepage.data.hero.productId, 'kinetic-nitro-x-pro-runner');
    assert.equal(homepage.data.flashDrop, undefined);
    assert.equal(homepage.data.newsletter.title.includes('WELCOME15'), true);

    const counts = Object.fromEntries(
      homepage.data.categories.items.map((item) => [item.category, item.productCount]),
    );
    assert.deepEqual(counts, { running: 9, streetwear: 11, basketball: 4, limited: 2 });
    assert.ok(
      homepage.data.categories.items.every(
        (item) => item.badge === `${item.productCount} mẫu`,
      ),
    );

    let hot = await request({ method: 'GET', url: '/api/products/hot' });
    assert.equal(hot.status, 200);
    assert.equal(hot.data.soldCount, 0);
    assert.equal(hot.data.rankingBasis, 'bestseller');
    assert.equal(hot.data.product.id, 'kinetic-phantom-velocity');
    assert.equal(hot.data.product.rating, 5);
    assert.equal(hot.data.product.reviews, 2);
    assert.equal(typeof hot.data.product.stockBySize, 'object');

    const rawDb = JSON.parse(globalThis.localStorage.getItem('shoe_store_mock_db'));
    rawDb.products.push({
      ...rawDb.products[0],
      id: 'extra-running-shoe',
      sku: 'EXTRA-RUN-01',
      name: 'Extra Running Shoe',
      category: 'running',
      sizes: [40],
      stockBySize: { 40: 2 },
    });
    rawDb.reviews.push({
      id: 'review-hot-extra',
      productId: 'air-flow-glide-90',
      author: 'Khách kiểm thử',
      rating: 5,
      comment: 'Đánh giá mới cập nhật điểm trung bình.',
      date: '19/12/2026',
    });
    rawDb.orders.push(
      {
        id: 'order-hot-cancelled',
        userId: 'guest-1',
        status: 'cancelled',
        payment: { status: 'pending' },
        items: [{ id: 'kinetic-phantom-velocity', size: 40, quantity: 50 }],
      },
      {
        id: 'order-hot-failed-payment',
        userId: 'guest-2',
        status: 'pending',
        payment: { status: 'failed' },
        items: [{ id: 'kinetic-phantom-velocity', size: 40, quantity: 40 }],
      },
      {
        id: 'order-hot-1',
        userId: 'guest-3',
        status: 'delivered',
        payment: { status: 'paid' },
        items: [
          { id: 'air-flow-glide-90', size: 40, quantity: 3 },
          { id: 'cyberpunk-boost-v2', size: 40, quantity: 4 },
        ],
      },
      {
        id: 'order-hot-2',
        userId: 'guest-4',
        status: 'pending',
        payment: { status: 'pending' },
        items: [{ id: 'air-flow-glide-90', size: 41, quantity: 2 }],
      },
    );
    globalThis.localStorage.setItem('shoe_store_mock_db', JSON.stringify(rawDb));

    const updatedHomepage = await request({ method: 'GET', url: '/api/homepage' });
    const runningCategory = updatedHomepage.data.categories.items.find(
      (item) => item.category === 'running',
    );
    assert.equal(runningCategory.productCount, 10);
    assert.equal(runningCategory.badge, '10 mẫu');

    hot = await request({ method: 'GET', url: '/api/products/hot' });
    assert.equal(hot.status, 200);
    assert.equal(hot.data.product.id, 'air-flow-glide-90');
    assert.equal(hot.data.soldCount, 5);
    assert.equal(hot.data.rankingBasis, 'sales');
    assert.equal(hot.data.product.rating, 4.7);
    assert.equal(hot.data.product.reviews, 3);

    const catalog = await request({ method: 'GET', url: '/api/products' });
    assert.equal(catalog.status, 200);
    const soldProduct = catalog.data.find((entry) => entry.id === 'air-flow-glide-90');
    assert.equal(soldProduct.soldCount, 5);
    assert.equal(catalog.data.find((entry) => entry.id !== 'air-flow-glide-90').soldCount, 0);

    const reviews = await request({
      method: 'GET',
      url: '/api/reviews?productId=air-flow-glide-90',
    });
    assert.equal(reviews.status, 200);
    assert.equal(reviews.data.length, hot.data.product.reviews);
    const averageRating = reviews.data.reduce((sum, review) => sum + review.rating, 0) /
      reviews.data.length;
    assert.equal(hot.data.product.rating, Math.round(averageRating * 10) / 10);
  } finally {
    await vite.close();
    if (previousLocalStorage) {
      Object.defineProperty(globalThis, 'localStorage', previousLocalStorage);
    } else {
      delete globalThis.localStorage;
    }
  }
});

test('fake API newsletter chuẩn hóa email, chống trùng và lưu vào mock DB', async () => {
  const previousLocalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const values = new Map([
    ['shoe_store_mock_db', JSON.stringify({ products: [] })],
  ]);
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, String(value)),
      removeItem: (key) => values.delete(key),
    },
  });

  const vite = await createServer({
    server: { middlewareMode: true },
    appType: 'custom',
  });

  try {
    const { request } = await vite.ssrLoadModule('/src/services/mockApi.js');
    const created = await request({
      method: 'POST',
      url: '/api/newsletter/subscriptions',
      body: { email: '  Member@Example.COM ', source: 'homepage' },
    });
    assert.equal(created.status, 201);
    assert.equal(created.data.alreadySubscribed, false);
    assert.equal(created.data.promoCode, 'WELCOME15');
    assert.equal(created.data.subscription.email, 'member@example.com');
    assert.equal(created.data.subscription.source, 'homepage');

    const duplicate = await request({
      method: 'POST',
      url: '/api/newsletter/subscriptions',
      body: { email: 'MEMBER@example.com', source: 'footer' },
    });
    assert.equal(duplicate.status, 200);
    assert.equal(duplicate.data.alreadySubscribed, true);
    assert.equal(duplicate.data.promoCode, 'WELCOME15');
    assert.equal(duplicate.data.subscription.id, created.data.subscription.id);
    assert.equal(duplicate.data.subscription.source, 'homepage');

    const invalidEmail = await request({
      method: 'POST',
      url: '/api/newsletter/subscriptions',
      body: { email: 'khong-phai-email', source: 'homepage' },
    });
    assert.equal(invalidEmail.status, 422);

    const invalidSource = await request({
      method: 'POST',
      url: '/api/newsletter/subscriptions',
      body: { email: 'other@example.com', source: 'popup' },
    });
    assert.equal(invalidSource.status, 422);

    const tooLongEmail = await request({
      method: 'POST',
      url: '/api/newsletter/subscriptions',
      body: { email: `${'a'.repeat(250)}@example.com`, source: 'footer' },
    });
    assert.equal(tooLongEmail.status, 422);

    const db = JSON.parse(globalThis.localStorage.getItem('shoe_store_mock_db'));
    assert.equal(db.newsletterSubscribers.length, 1);
    assert.equal(db.newsletterSubscribers[0].email, 'member@example.com');
    assert.equal(db.newsletterSubscribers[0].source, 'homepage');
  } finally {
    await vite.close();
    if (previousLocalStorage) {
      Object.defineProperty(globalThis, 'localStorage', previousLocalStorage);
    } else {
      delete globalThis.localStorage;
    }
  }
});

test('fake API thanh toán hỗ trợ pending, thanh toán lại, chuyển kênh online và hoàn tiền khi hủy', async () => {
  const previousLocalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const values = new Map();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, String(value)),
      removeItem: (key) => values.delete(key),
    },
  });

  const vite = await createServer({
    server: { middlewareMode: true },
    appType: 'custom',
  });

  try {
    const { request } = await vite.ssrLoadModule('/src/services/mockApi.js');
    const registration = await request({
      method: 'POST',
      url: '/api/auth/register',
      body: { name: 'Pay Tester', email: 'pay@example.com', phone: '0912345678', password: 'password123' },
    });
    assert.equal(registration.status, 201);
    const login = await request({
      method: 'POST',
      url: '/api/auth/login',
      body: { email: 'pay@example.com', password: 'password123' },
    });
    assert.equal(login.status, 200);
    assert.ok(login.data.token);
    const headers = { authorization: `Bearer ${login.data.token}` };
    const productId = 'kinetic-phantom-velocity';
    const db = JSON.parse(globalThis.localStorage.getItem('shoe_store_mock_db'));
    const product = db.products.find((entry) => entry.id === productId);
    product.stockBySize = { 40: 5 };
    db.inventory[`${productId}:40`] = 5;
    globalThis.localStorage.setItem('shoe_store_mock_db', JSON.stringify(db));

    const reserveAndOrder = async (key, payment) => {
      await request({
        method: 'POST',
        url: '/api/cart/items',
        headers,
        body: { productId, size: 40, quantity: 1 },
      });
      const quote = await request({
        method: 'GET',
        url: '/api/checkout/quote?shippingId=standard',
        headers,
      });
      assert.equal(quote.status, 200);
      const reservation = await request({
        method: 'POST',
        url: '/api/inventory/reservations',
        headers: { ...headers, 'idempotency-key': `${key}-res` },
        body: { shippingId: 'standard', quoteFingerprint: quote.data.fingerprint },
      });
      assert.equal(reservation.status, 201);
      return request({
        method: 'POST',
        url: '/api/orders',
        headers: { ...headers, 'idempotency-key': `${key}-ord` },
        body: {
          reservationId: reservation.data.reservationId,
          shippingId: 'standard',
          customer: {
            name: 'Pay Tester',
            phone: '0912345678',
            email: 'pay@example.com',
            address: '10 Demo Street',
          },
          payment,
        },
      });
    };

    const pendingOrder = await reserveAndOrder('pay-pending', {
      id: 'bank-transfer',
      simulatedResult: 'pending',
    });
    assert.equal(pendingOrder.status, 201);
    assert.equal(pendingOrder.data.payment.status, 'pending');
    assert.equal(pendingOrder.data.payment.simulated, true);
    assert.equal(pendingOrder.data.payment.attempts.length, 1);
    assert.ok(pendingOrder.data.payment.transactionId);

    const retryPaid = await request({
      method: 'POST',
      url: `/api/orders/${pendingOrder.data.id}/payments`,
      headers,
      body: { methodId: 'vnpay', simulatedResult: 'success' },
    });
    assert.equal(retryPaid.status, 200);
    assert.equal(retryPaid.data.payment.id, 'vnpay');
    assert.equal(retryPaid.data.payment.status, 'paid');
    assert.equal(retryPaid.data.payment.attempts.length, 2);
    assert.ok(retryPaid.data.payment.paidAt);

    const doublePay = await request({
      method: 'POST',
      url: `/api/orders/${pendingOrder.data.id}/payments`,
      headers,
      body: { methodId: 'momo', simulatedResult: 'success' },
    });
    assert.equal(doublePay.status, 409);

    const cancelled = await request({
      method: 'PATCH',
      url: `/api/orders/${pendingOrder.data.id}/status`,
      headers,
      body: { status: 'cancelled' },
    });
    assert.equal(cancelled.status, 200);
    assert.equal(cancelled.data.payment.status, 'refunded');
    assert.equal(cancelled.data.payment.attempts.length, 3);
    assert.ok(cancelled.data.payment.refundTransactionId);

    const payCancelled = await request({
      method: 'POST',
      url: `/api/orders/${pendingOrder.data.id}/payments`,
      headers,
      body: { methodId: 'momo', simulatedResult: 'success' },
    });
    assert.equal(payCancelled.status, 409);

    const codOrder = await reserveAndOrder('pay-cod', { id: 'cod' });
    assert.equal(codOrder.status, 201);
    assert.equal(codOrder.data.payment.status, 'due_on_delivery');
    const payCod = await request({
      method: 'POST',
      url: `/api/orders/${codOrder.data.id}/payments`,
      headers,
      body: { methodId: 'momo', simulatedResult: 'success' },
    });
    assert.equal(payCod.status, 422);
  } finally {
    await vite.close();
    if (previousLocalStorage) {
      Object.defineProperty(globalThis, 'localStorage', previousLocalStorage);
    } else {
      delete globalThis.localStorage;
    }
  }
});
