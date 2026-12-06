import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEMO_ACCOUNT,
  changePassword,
  ensureDemoAccount,
  login,
} from './authService.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear(),
  };
}

test('tự seed tài khoản demo trên trình duyệt sạch và giữ mật khẩu sau khi đổi', async () => {
  globalThis.localStorage = createMemoryStorage();
  globalThis.sessionStorage = createMemoryStorage();

  const firstLogin = await login({
    email: DEMO_ACCOUNT.email,
    password: DEMO_ACCOUNT.password,
  });
  assert.equal(firstLogin.ok, true);
  assert.equal(firstLogin.user.email, DEMO_ACCOUNT.email);

  const changed = await changePassword({
    email: DEMO_ACCOUNT.email,
    currentPassword: DEMO_ACCOUNT.password,
    newPassword: 'newpassword123',
  });
  assert.equal(changed.ok, true);

  await ensureDemoAccount();
  const oldPassLogin = await login({
    email: DEMO_ACCOUNT.email,
    password: DEMO_ACCOUNT.password,
  });
  assert.equal(oldPassLogin.ok, false);

  const newPassLogin = await login({
    email: DEMO_ACCOUNT.email,
    password: 'newpassword123',
  });
  assert.equal(newPassLogin.ok, true);
});
