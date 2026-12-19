import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { configureStore } from '@reduxjs/toolkit';
import { catalogApi } from './productService.js';
import { notificationsApi } from './notificationService.js';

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

async function waitForRefetch() {
  await new Promise((resolve) => setTimeout(resolve, 20));
}

test('notificationService gọi API theo tài khoản và làm mới cache sau mỗi thao tác', async (t) => {
  let notifications = [];
  let sequence = 0;
  const calls = [];

  t.mock.method(globalThis, 'fetch', async (request) => {
    const url = new URL(request.url);
    calls.push([request.method, url.pathname]);
    if (request.method === 'GET' && url.pathname === '/api/notifications') {
      return Response.json(notifications);
    }
    if (request.method === 'POST' && url.pathname === '/api/notifications') {
      const body = await request.json();
      const created = {
        id: `noti-${++sequence}`,
        userId: 'user-1',
        title: body.title,
        message: body.message,
        link: body.link ?? null,
        type: body.type ?? 'system',
        read: false,
        createdAt: new Date().toISOString(),
      };
      notifications = [created, ...notifications];
      return Response.json(created, { status: 201 });
    }
    if (request.method === 'PATCH' && url.pathname === '/api/notifications/read-all') {
      notifications = notifications.map((item) => ({ ...item, read: true }));
      return Response.json({ updated: notifications.length, notifications });
    }
    const readMatch = url.pathname.match(/^\/api\/notifications\/([^/]+)\/read$/);
    if (request.method === 'PATCH' && readMatch) {
      notifications = notifications.map((item) => (
        item.id === readMatch[1] ? { ...item, read: true } : item
      ));
      return Response.json(notifications.find((item) => item.id === readMatch[1]));
    }
    const itemMatch = url.pathname.match(/^\/api\/notifications\/([^/]+)$/);
    if (request.method === 'DELETE' && itemMatch) {
      notifications = notifications.filter((item) => item.id !== itemMatch[1]);
      return Response.json({ deleted: true, id: itemMatch[1] });
    }
    if (request.method === 'DELETE' && url.pathname === '/api/notifications') {
      const count = notifications.length;
      notifications = [];
      return Response.json({ deleted: true, count });
    }
    return Response.json({ error: 'Not found' }, { status: 404 });
  });

  const store = makeStore(t);
  const sub = store.dispatch(notificationsApi.endpoints.getNotifications.initiate('user-1'));
  assert.deepEqual(await sub.unwrap(), []);

  const created = await store.dispatch(
    notificationsApi.endpoints.createNotification.initiate({
      title: 'Đặt hàng thành công',
      message: 'Đơn hàng đã được tạo.',
      link: '/orders/order-1',
      type: 'order',
    }),
  ).unwrap();
  assert.equal(created.id, 'noti-1');
  await waitForRefetch();
  assert.equal(
    notificationsApi.endpoints.getNotifications.select('user-1')(store.getState()).data.length,
    1,
  );

  await store.dispatch(
    notificationsApi.endpoints.markNotificationRead.initiate(created.id),
  ).unwrap();
  await waitForRefetch();
  assert.equal(
    notificationsApi.endpoints.getNotifications.select('user-1')(store.getState()).data[0].read,
    true,
  );

  await store.dispatch(
    notificationsApi.endpoints.createNotification.initiate({
      title: 'Thông báo mới',
      message: 'Nội dung mới',
    }),
  ).unwrap();
  await store.dispatch(
    notificationsApi.endpoints.markAllNotificationsRead.initiate(),
  ).unwrap();
  await waitForRefetch();
  assert.ok(
    notificationsApi.endpoints.getNotifications.select('user-1')(store.getState())
      .data.every((item) => item.read),
  );

  const [toDelete] = notificationsApi.endpoints.getNotifications.select('user-1')(
    store.getState(),
  ).data;
  await store.dispatch(
    notificationsApi.endpoints.deleteNotification.initiate(toDelete.id),
  ).unwrap();
  await waitForRefetch();
  assert.equal(
    notificationsApi.endpoints.getNotifications.select('user-1')(store.getState()).data.length,
    1,
  );

  await store.dispatch(
    notificationsApi.endpoints.clearNotifications.initiate(),
  ).unwrap();
  await waitForRefetch();
  assert.deepEqual(
    notificationsApi.endpoints.getNotifications.select('user-1')(store.getState()).data,
    [],
  );

  assert.equal(
    calls.filter(([method]) => method === 'GET').length,
    7,
  );
  assert.ok(calls.some(([method, pathname]) => (
    method === 'PATCH' && pathname === '/api/notifications/noti-1/read'
  )));
  assert.ok(calls.some(([method, pathname]) => (
    method === 'DELETE' && pathname === '/api/notifications'
  )));
  sub.unsubscribe();
});
