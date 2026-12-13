import assert from 'node:assert/strict';
import test from 'node:test';
import {
  changePassword,
  login,
  register,
  removeLegacyDemoAccount,
  updateProfileInfo,
  getCurrentUser,
} from './authService.js';
import { hashPassword } from './authCrypto.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear(),
  };
}

test('đăng nhập và đổi mật khẩu dùng fake API, tài khoản demo cũ không được khôi phục', async () => {
  const previousLocalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const previousSessionStorage = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  const previousFetch = Object.getOwnPropertyDescriptor(globalThis, 'fetch');
  globalThis.localStorage = createMemoryStorage();
  globalThis.sessionStorage = createMemoryStorage();
  const accountAuth = await hashPassword('initialPass123');
  globalThis.localStorage.setItem('shoe_store_accounts', JSON.stringify([
    {
      id: 'user-demo-1',
      name: 'Tài khoản cũ',
      email: 'user@example.com',
      phone: '',
      auth: await hashPassword('123456'),
    },
    {
      id: 'user-registered-1',
      name: 'Nguyễn Thị B',
      email: 'new@example.com',
      phone: '0987654321',
      auth: accountAuth,
    },
  ]));
  let currentPassword = 'initialPass123';
  globalThis.fetch = async (url, options = {}) => {
    const body = options.body ? JSON.parse(options.body) : {};
    if (url === '/api/auth/login') {
      if (body.email !== 'new@example.com' || body.password !== currentPassword) {
        return Response.json({ error: 'Email hoặc mật khẩu không đúng.' }, { status: 401 });
      }
      return Response.json({
        token: 'api-session-token',
        expiresAt: Date.now() + 60_000,
        user: { id: 'user-registered-1', name: 'Nguyễn Thị B', email: 'new@example.com' },
      });
    }
    if (url === '/api/auth/change-password') {
      assert.equal(options.method, 'POST');
      assert.equal(options.headers.Authorization, 'Bearer api-session-token');
      assert.deepEqual(Object.keys(body).sort(), [
        'currentPassword',
        'logoutAfterChange',
        'newPassword',
      ]);
      if (body.currentPassword !== currentPassword) {
        return Response.json({ error: 'Email hoặc mật khẩu hiện tại không đúng.' }, { status: 401 });
      }
      currentPassword = body.newPassword;
      return Response.json({ updated: true });
    }
    throw new Error(`Unexpected request: ${url}`);
  };

  try {
    const accounts = removeLegacyDemoAccount();
    assert.deepEqual(accounts.map((account) => account.id), ['user-registered-1']);
    const oldDemoLogin = await login({
      email: 'user@example.com',
      password: '123456',
    });
    assert.equal(oldDemoLogin.ok, false);

    const firstLogin = await login({
      email: 'new@example.com',
      password: 'initialPass123',
    });
    assert.equal(firstLogin.ok, true);

    const changed = await changePassword({
      currentPassword: 'initialPass123',
      newPassword: 'newpassword123',
    });
    assert.equal(changed.ok, true);
    assert.equal(
      JSON.parse(globalThis.localStorage.getItem('shoe_store_session')).token,
      'api-session-token',
    );

    const oldPassLogin = await login({
      email: 'new@example.com',
      password: 'initialPass123',
    });
    assert.equal(oldPassLogin.ok, false);

    const newPassLogin = await login({
      email: 'new@example.com',
      password: 'newpassword123',
    });
    assert.equal(newPassLogin.ok, true);
    assert.equal(newPassLogin.user.id, 'user-registered-1');
    assert.equal(
      JSON.parse(globalThis.localStorage.getItem('shoe_store_session')).token,
      'api-session-token',
    );
  } finally {
    if (previousLocalStorage) Object.defineProperty(globalThis, 'localStorage', previousLocalStorage);
    else delete globalThis.localStorage;
    if (previousSessionStorage) Object.defineProperty(globalThis, 'sessionStorage', previousSessionStorage);
    else delete globalThis.sessionStorage;
    if (previousFetch) Object.defineProperty(globalThis, 'fetch', previousFetch);
    else delete globalThis.fetch;
  }
});

test('đăng ký gửi request fake API rồi lưu tài khoản tương thích với phiên đăng nhập hiện tại', async () => {
  const previousLocalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const previousSessionStorage = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  const previousFetch = Object.getOwnPropertyDescriptor(globalThis, 'fetch');
  globalThis.localStorage = createMemoryStorage();
  globalThis.sessionStorage = createMemoryStorage();
  const requests = [];
  globalThis.fetch = async (url, options) => {
    requests.push({ url, options });
    return {
      ok: true,
      json: async () => ({
        id: 'user-created-1',
        name: 'Nguyễn Thị B',
        email: 'new@example.com',
        phone: '0987654321',
      }),
    };
  };

  try {
    const result = await register({
      name: ' Nguyễn Thị B ',
      email: ' New@Example.com ',
      phone: '0987654321',
      password: 'password123',
    });

    assert.equal(result.ok, true);
    assert.deepEqual(result.user, {
      id: 'user-created-1',
      name: 'Nguyễn Thị B',
      email: 'new@example.com',
      phone: '0987654321',
    });
    assert.equal(requests.length, 1);
    assert.equal(requests[0].url, '/api/auth/register');
    assert.deepEqual(JSON.parse(requests[0].options.body), {
      name: 'Nguyễn Thị B',
      email: 'new@example.com',
      phone: '0987654321',
      password: 'password123',
    });

    const [account] = JSON.parse(globalThis.localStorage.getItem('shoe_store_accounts'));
    assert.equal(account.id, result.user.id);
    assert.equal(account.email, result.user.email);
    assert.ok(account.auth.hash);
    assert.equal('password' in account, false);
    assert.equal(globalThis.localStorage.getItem('shoe_store_session'), null);
    assert.equal(globalThis.sessionStorage.getItem('shoe_store_session'), null);
  } finally {
    if (previousLocalStorage) Object.defineProperty(globalThis, 'localStorage', previousLocalStorage);
    else delete globalThis.localStorage;
    if (previousSessionStorage) Object.defineProperty(globalThis, 'sessionStorage', previousSessionStorage);
    else delete globalThis.sessionStorage;
    if (previousFetch) Object.defineProperty(globalThis, 'fetch', previousFetch);
    else delete globalThis.fetch;
  }
});

test('đăng ký không lưu tài khoản nếu fake API từ chối request', async () => {
  const previousLocalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const previousSessionStorage = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  const previousFetch = Object.getOwnPropertyDescriptor(globalThis, 'fetch');
  globalThis.localStorage = createMemoryStorage();
  globalThis.sessionStorage = createMemoryStorage();
  globalThis.fetch = async () => ({
    ok: false,
    json: async () => ({ error: 'Email đã được đăng ký.' }),
  });

  try {
    const result = await register({
      name: 'Nguyễn Thị B',
      email: 'new@example.com',
      phone: '0987654321',
      password: 'password123',
    });

    assert.deepEqual(result, { ok: false, error: 'Email đã được đăng ký.' });
    assert.equal(globalThis.localStorage.getItem('shoe_store_accounts'), null);
    assert.equal(globalThis.localStorage.getItem('shoe_store_session'), null);
  } finally {
    if (previousLocalStorage) Object.defineProperty(globalThis, 'localStorage', previousLocalStorage);
    else delete globalThis.localStorage;
    if (previousSessionStorage) Object.defineProperty(globalThis, 'sessionStorage', previousSessionStorage);
    else delete globalThis.sessionStorage;
    if (previousFetch) Object.defineProperty(globalThis, 'fetch', previousFetch);
    else delete globalThis.fetch;
  }
});

test('cập nhật hồ sơ gọi fake API với bearer token và lưu lại phiên theo dữ liệu trả về', async () => {
  const previousLocalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const previousSessionStorage = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  const previousFetch = Object.getOwnPropertyDescriptor(globalThis, 'fetch');
  globalThis.localStorage = createMemoryStorage();
  globalThis.sessionStorage = createMemoryStorage();
  globalThis.localStorage.setItem('shoe_store_session', JSON.stringify({
    token: 'profile-token',
    userId: 'user-1',
    email: 'old@example.com',
    expiresAt: Date.now() + 60_000,
    user: { id: 'user-1', email: 'old@example.com' },
  }));
  const requests = [];
  globalThis.fetch = async (url, options) => {
    requests.push({ url, options });
    const user = {
      id: 'user-1',
      name: 'Nguyễn Thị A',
      email: 'new@example.com',
      phone: '0912345678',
      role: 'customer',
    };
    return Response.json(url === '/api/auth/profile' ? { user } : user);
  };

  try {
    const result = await updateProfileInfo({
      name: ' Nguyễn Thị A ',
      email: ' New@Example.com ',
      phone: '0912345678',
    });

    assert.equal(result.ok, true);
    assert.deepEqual(result.user, {
      id: 'user-1',
      name: 'Nguyễn Thị A',
      email: 'new@example.com',
      phone: '0912345678',
      role: 'customer',
    });
    assert.equal(requests[0].url, '/api/auth/profile');
    assert.equal(requests[0].options.method, 'PUT');
    assert.equal(requests[0].options.headers.Authorization, 'Bearer profile-token');
    assert.deepEqual(JSON.parse(requests[0].options.body), {
      name: 'Nguyễn Thị A',
      email: 'new@example.com',
      phone: '0912345678',
    });

    const storedSession = JSON.parse(globalThis.localStorage.getItem('shoe_store_session'));
    assert.equal(storedSession.email, 'new@example.com');
    assert.equal(storedSession.user.email, 'new@example.com');
    const currentUser = await getCurrentUser();
    assert.equal(currentUser.email, 'new@example.com');
    assert.equal(requests[1].url, '/api/auth/me');
    assert.equal(requests[1].options.headers.Authorization, 'Bearer profile-token');
  } finally {
    if (previousLocalStorage) Object.defineProperty(globalThis, 'localStorage', previousLocalStorage);
    else delete globalThis.localStorage;
    if (previousSessionStorage) Object.defineProperty(globalThis, 'sessionStorage', previousSessionStorage);
    else delete globalThis.sessionStorage;
    if (previousFetch) Object.defineProperty(globalThis, 'fetch', previousFetch);
    else delete globalThis.fetch;
  }
});
