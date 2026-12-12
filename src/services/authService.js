/**
 * Dịch vụ xác thực mô phỏng — quản lý session token, reset token, tài khoản.
 *
 * Token: JWT-like string giả lập với { userId, email, expiresAt } base64-encoded.
 * Reset token: { token, email, expiresAt } cho luồng quên mật khẩu.
 * Account storage: thêm hash + salt vào object tài khoản.
 *
 * Session và bản tương thích đăng nhập lưu trong (local|session)Storage tuỳ "remember".
 * Đăng ký gửi request qua fake API; các luồng auth còn lại hiện vẫn chạy phía client.
 */

import { hashPassword, verifyPassword } from './authCrypto.js';
import { STORAGE_KEYS } from '../utils/constants.js';
import { getApiBaseUrl } from './apiConfig.js';

export const DEMO_ACCOUNT = {
  id: 'user-demo-1',
  name: 'Nguyễn Văn A',
  email: 'user@example.com',
  phone: '0912345678',
  password: '123456',
};

/* ─── Helpers ──────────────────────────────────────────────────── */

function getLocalStorage() {
  return typeof globalThis !== 'undefined' ? globalThis.localStorage : null;
}

function getSessionStorage() {
  return typeof globalThis !== 'undefined' ? globalThis.sessionStorage : null;
}

function load(key, fallback = null) {
  try {
    const raw = getLocalStorage()?.getItem(key) || getSessionStorage()?.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function save(key, value, remember = true) {
  const raw = JSON.stringify(value);
  if (remember) {
    getLocalStorage()?.setItem(key, raw);
    getSessionStorage()?.removeItem(key);
  } else {
    getSessionStorage()?.setItem(key, raw);
    getLocalStorage()?.removeItem(key);
  }
}

function remove(key) {
  getLocalStorage()?.removeItem(key);
  getSessionStorage()?.removeItem(key);
}

/* ─── Token ────────────────────────────────────────────────────── */

const TOKEN_KEY = 'shoe_store_session';
const RESET_TOKEN_KEY = 'shoe_store_reset_tokens';

function createToken(user, remember) {
  const payload = {
    userId: user.id,
    email: user.email,
    expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000, // 7 ngày
  };
  const token = btoa(JSON.stringify(payload));
  save(TOKEN_KEY, { token }, remember);
  return { token, expiresAt: payload.expiresAt };
}

export function validateToken() {
  try {
    const stored = load(TOKEN_KEY);
    if (!stored?.token) return null;
    const payload = JSON.parse(atob(stored.token));
    if (payload.expiresAt < Date.now()) {
      remove(TOKEN_KEY);
      return null;
    }
    return payload;
  } catch {
    remove(TOKEN_KEY);
    return null;
  }
}

export function clearSession() {
  remove(TOKEN_KEY);
}

/* ─── Accounts ─────────────────────────────────────────────────── */

const ACCOUNTS_KEY = STORAGE_KEYS.ACCOUNTS;

function loadAccounts() {
  try {
    return JSON.parse(getLocalStorage()?.getItem(ACCOUNTS_KEY)) || [];
  } catch {
    return [];
  }
}

function saveAccounts(list) {
  getLocalStorage()?.setItem(ACCOUNTS_KEY, JSON.stringify(list));
}

let seedPromise = null;

/**
 * Đảm bảo luôn có sẵn 1 tài khoản demo (khớp mockApi.js) trên trình duyệt sạch.
 */
export async function ensureDemoAccount() {
  const accounts = loadAccounts();
  if (accounts.some((a) => a.email.toLowerCase() === DEMO_ACCOUNT.email)) {
    return accounts;
  }
  if (!seedPromise) {
    seedPromise = (async () => {
      const current = loadAccounts();
      if (current.some((a) => a.email.toLowerCase() === DEMO_ACCOUNT.email)) {
        return current;
      }
      const auth = await hashPassword(DEMO_ACCOUNT.password);
      const next = [
        {
          id: DEMO_ACCOUNT.id,
          name: DEMO_ACCOUNT.name,
          email: DEMO_ACCOUNT.email,
          phone: DEMO_ACCOUNT.phone,
          auth,
          createdAt: '2026-01-01T00:00:00.000Z',
        },
        ...current,
      ];
      saveAccounts(next);
      return next;
    })().finally(() => {
      seedPromise = null;
    });
  }
  return seedPromise;
}

/* ─── Login / Register ─────────────────────────────────────────── */

/**
 * Đăng nhập: kiểm tra password với hash+salt đã lưu.
 * @returns {{ok: boolean, user?: object, error?: string}}
 */
export async function login({ email, password, remember = true }) {
  const normalized = email.trim().toLowerCase();
  const accounts = await ensureDemoAccount();

  if (!password) {
    return { ok: false, error: 'Vui lòng nhập mật khẩu.' };
  }

  if (accounts.length === 0) {
    return { ok: false, error: 'Chưa có tài khoản nào. Hãy đăng ký trước.' };
  }

  const found = accounts.find((a) => a.email.toLowerCase() === normalized);
  if (!found) {
    return { ok: false, error: 'Email chưa được đăng ký.' };
  }

  const valid = await verifyPassword(password, found.auth);
  if (!valid) {
    return { ok: false, error: 'Mật khẩu không đúng.' };
  }

  const user = { id: found.id, name: found.name, email: found.email, phone: found.phone };
  createToken(user, remember);
  return { ok: true, user };
}

/**
 * Đăng ký: tạo tài khoản mới với hash+salt.
 * @returns {{ok: boolean, user?: object, error?: string}}
 */
export async function register({ name, email, phone, password }) {
  const normalized = email.trim().toLowerCase();

  if (!password) {
    return { ok: false, error: 'Vui lòng nhập mật khẩu.' };
  }

  const response = await fetch(`${getApiBaseUrl()}auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: name.trim(),
      email: normalized,
      phone: phone?.trim() || '',
      password,
    }),
  });
  const data = await response.json();

  if (!response.ok) {
    return {
      ok: false,
      error: data?.error || 'Không thể tạo tài khoản. Vui lòng thử lại.',
    };
  }

  const auth = await hashPassword(password);
  const account = {
    id: data.id,
    name: data.name,
    email: data.email,
    phone: data.phone || '',
    auth,
    createdAt: data.createdAt || new Date().toISOString(),
  };

  const accounts = loadAccounts().filter((a) => a.email.toLowerCase() !== normalized);
  saveAccounts([...accounts, account]);

  const user = {
    id: account.id,
    name: account.name,
    email: account.email,
    phone: account.phone,
  };
  createToken(user, true); // mặc định ghi nhớ khi mới đăng ký
  return { ok: true, user };
}

/* ─── Change password ──────────────────────────────────────────── */

/**
 * Đổi mật khẩu: kiểm tra mật cũ, lưu hash+salt mới.
 */
export async function changePassword({ email, currentPassword, newPassword }) {
  const normalized = email.trim().toLowerCase();
  const accounts = loadAccounts();
  const idx = accounts.findIndex((a) => a.email.toLowerCase() === normalized);

  if (idx === -1) {
    return { ok: false, error: 'Không tìm thấy tài khoản.' };
  }

  const account = accounts[idx];
  const valid = await verifyPassword(currentPassword, account.auth);
  if (!valid) {
    return { ok: false, error: 'Mật khẩu hiện tại không đúng.' };
  }

  const newAuth = await hashPassword(newPassword);
  accounts[idx] = { ...account, auth: newAuth };
  saveAccounts(accounts);
  return { ok: true };
}

/* ─── Reset password ───────────────────────────────────────────── */

/**
 * Tạo reset token cho email, lưu vào localStorage.
 */
export function createResetToken(email) {
  const normalized = email.trim().toLowerCase();
  const accounts = loadAccounts();
  const found = accounts.find((a) => a.email.toLowerCase() === normalized);
  if (!found) return null;

  const tokens = load(RESET_TOKEN_KEY, []);
  const token = btoa(JSON.stringify({
    email: normalized,
    tokenId: crypto.randomUUID(),
    expiresAt: Date.now() + 60 * 60 * 1000, // 1 giờ
  }));
  save(RESET_TOKEN_KEY, [...tokens.filter((t) => {
    try {
      const p = JSON.parse(atob(t));
      return p.email !== normalized;
    } catch { return false; }
  }), token]);
  return token;
}

/**
 * Xác thực reset token.
 */
export function validateResetToken(token) {
  try {
    const payload = JSON.parse(atob(token));
    if (payload.expiresAt < Date.now()) return null;
    const tokens = load(RESET_TOKEN_KEY, []);
    if (!tokens.includes(token)) return null;
    return payload;
  } catch {
    return null;
  }
}

/**
 * Đặt lại mật khẩu dùng reset token.
 */
export async function resetPassword({ token, newPassword }) {
  const payload = validateResetToken(token);
  if (!payload) {
    return { ok: false, error: 'Token không hợp lệ hoặc đã hết hạn.' };
  }

  const accounts = loadAccounts();
  const idx = accounts.findIndex((a) => a.email.toLowerCase() === payload.email);
  if (idx === -1) {
    return { ok: false, error: 'Không tìm thấy tài khoản.' };
  }

  const newAuth = await hashPassword(newPassword);
  accounts[idx] = { ...accounts[idx], auth: newAuth };
  saveAccounts(accounts);

  // Xoá token đã dùng
  const tokens = load(RESET_TOKEN_KEY, []);
  save(RESET_TOKEN_KEY, tokens.filter((t) => t !== token));

  return { ok: true };
}

/* ─── Profile update ───────────────────────────────────────────── */

export function updateProfileInfo({ currentEmail, name, email, phone }) {
  const normalized = currentEmail.trim().toLowerCase();
  const accounts = loadAccounts();
  const idx = accounts.findIndex((a) => a.email.toLowerCase() === normalized);

  if (idx === -1) return { ok: false, error: 'Không tìm thấy tài khoản.' };

  const newEmail = email.trim().toLowerCase();

  // Kiểm tra email mới không trùng tài khoản khác
  if (newEmail !== normalized &&
      accounts.some((a, i) => i !== idx && a.email.toLowerCase() === newEmail)) {
    return { ok: false, error: 'Email này đã được sử dụng bởi tài khoản khác.' };
  }

  accounts[idx] = {
    ...accounts[idx],
    name: name.trim(),
    email: newEmail,
    phone: phone?.trim() || '',
  };
  saveAccounts(accounts);

  const user = {
    id: accounts[idx].id,
    name: accounts[idx].name,
    email: accounts[idx].email,
    phone: accounts[idx].phone,
  };

  // Cập nhật token payload
  try {
    const stored = load(TOKEN_KEY);
    if (stored?.token) {
      const payload = JSON.parse(atob(stored.token));
      payload.email = newEmail;
      stored.token = btoa(JSON.stringify(payload));
      save(TOKEN_KEY, stored, true);
    }
  } catch { /* ignore */ }

  return { ok: true, user };
}