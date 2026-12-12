import assert from 'node:assert/strict';
import test from 'node:test';
import {
  changePassword,
  login,
  register,
  removeLegacyDemoAccount,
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

test('không seed lại tài khoản demo cũ và vẫn hỗ trợ đăng nhập, đổi mật khẩu tài khoản đã đăng ký', async () => {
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

  const accounts = removeLegacyDemoAccount();
  assert.deepEqual(accounts.map((account) => account.id), ['user-registered-1']);
  const oldDemoLogin = await login({
    email: 'user@example.com',
    password: '123456',
  });
  assert.equal(oldDemoLogin.ok, false);

  const changed = await changePassword({
    email: 'new@example.com',
    currentPassword: 'initialPass123',
    newPassword: 'newpassword123',
  });
  assert.equal(changed.ok, true);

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
