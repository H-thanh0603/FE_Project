/**
 * Dịch vụ xác thực mô phỏng — mọi thao tác auth gọi fake API qua Fetch.
 * Session token và bản tương thích tài khoản được lưu trong Storage phía trình duyệt.
 */

import { hashPassword } from './authCrypto.js';
import { STORAGE_KEYS } from '../utils/constants.js';
import { getApiBaseUrl } from './apiConfig.js';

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
async function postAuth(path, body) {
  const response = await fetch(`${getApiBaseUrl()}auth/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  let data;
  try {
    data = await response.json();
  } catch {
    data = {};
  }
  return { response, data };
}

function storeSession(data, remember) {
  const expiresAt = data.expiresAt || Date.now() + 7 * 24 * 60 * 60 * 1000;
  save(TOKEN_KEY, {
    token: data.token,
    userId: data.user.id,
    email: data.user.email,
    expiresAt,
    user: data.user,
  }, remember);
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

export function removeLegacyDemoAccount() {
  const accounts = loadAccounts();
  const remainingAccounts = accounts.filter((account) => account.id !== 'user-demo-1');
  if (remainingAccounts.length !== accounts.length) {
    saveAccounts(remainingAccounts);
  }
  return remainingAccounts;
}

/* ─── Login / Register ─────────────────────────────────────────── */

/**
 * Đăng nhập: kiểm tra password với hash+salt đã lưu.
 * @returns {{ok: boolean, user?: object, error?: string}}
 */
export async function login({ email, password, remember = true }) {
  const normalized = email.trim().toLowerCase();
  if (!password) {
    return { ok: false, error: 'Vui lòng nhập mật khẩu.' };
  }

  const { response, data } = await postAuth('login', {
    email: normalized,
    password,
  });
  if (!response.ok) {
    return { ok: false, error: data?.error || 'Email hoặc mật khẩu không đúng.' };
  }

  if (!data?.token || !data?.user?.id || !data?.user?.email) {
    throw new Error('Phản hồi đăng nhập từ fake API không hợp lệ.');
  }
  const user = {
    id: data.user.id,
    name: data.user.name || '',
    email: data.user.email,
    phone: data.user.phone || '',
    ...(data.user.role ? { role: data.user.role } : {}),
  };
  storeSession({ ...data, user }, remember);
  return { ok: true, user };
}

export async function getCurrentUser() {
  const session = load(TOKEN_KEY);
  if (!session?.token || (session.expiresAt && session.expiresAt <= Date.now())) {
    clearSession();
    return null;
  }

  const response = await fetch(`${getApiBaseUrl()}auth/me`, {
    headers: { Authorization: `Bearer ${session.token}` },
  });
  if (!response.ok) {
    clearSession();
    return null;
  }

  const data = await response.json();
  if (!data?.id || !data?.email) {
    throw new Error('Phản hồi người dùng từ fake API không hợp lệ.');
  }
  return {
    id: data.id,
    name: data.name || '',
    email: data.email,
    phone: data.phone || '',
    ...(data.role ? { role: data.role } : {}),
  };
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

  const { response, data } = await postAuth('register', {
    name: name.trim(),
    email: normalized,
    phone: phone?.trim() || '',
    password,
  });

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
  return { ok: true, user };
}

/* ─── Change password ──────────────────────────────────────────── */

/**
 * Đổi mật khẩu: kiểm tra mật cũ, lưu hash+salt mới.
 */
export async function changePassword({ currentPassword, newPassword, logoutAfterChange = false }) {
  const session = load(TOKEN_KEY);
  if (!session?.token) return { ok: false, error: 'Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại.' };

  const response = await fetch(`${getApiBaseUrl()}auth/change-password`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.token}`,
    },
    body: JSON.stringify({ currentPassword, newPassword, logoutAfterChange }),
  });
  let data;
  try {
    data = await response.json();
  } catch {
    data = {};
  }
  if (!response.ok) {
    return { ok: false, error: data?.error || 'Không thể đổi mật khẩu.' };
  }
  return { ok: true };
}

/* ─── Reset password ───────────────────────────────────────────── */

export async function requestPasswordReset(email) {
  const { response, data } = await postAuth('forgot-password', {
    email: email.trim().toLowerCase(),
  });
  if (!response.ok) {
    return { ok: false, error: data?.error || 'Không thể xử lý yêu cầu.' };
  }
  return { ok: true, resetToken: data.resetToken || null };
}

export async function validateResetToken(token) {
  if (!token) return { ok: false, error: 'Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.' };
  const { response, data } = await postAuth('validate-reset-token', { token });
  if (!response.ok) {
    return { ok: false, error: data?.error || 'Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.' };
  }
  return { ok: true, expiresAt: data.expiresAt };
}

export async function resetPassword({ token, newPassword }) {
  const { response, data } = await postAuth('reset-password', { token, newPassword });
  if (!response.ok) {
    return { ok: false, error: data?.error || 'Không thể đặt lại mật khẩu.' };
  }
  return { ok: true };
}

/* ─── Profile update ───────────────────────────────────────────── */

export async function updateProfileInfo({ name, email, phone }) {
  const session = load(TOKEN_KEY);
  if (!session?.token) return { ok: false, error: 'Chưa đăng nhập.' };

  const response = await fetch(`${getApiBaseUrl()}auth/profile`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.token}`,
    },
    body: JSON.stringify({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      phone: phone?.trim() || '',
    }),
  });
  let data;
  try {
    data = await response.json();
  } catch {
    data = {};
  }
  if (!response.ok) {
    return { ok: false, error: data?.error || 'Không thể cập nhật hồ sơ.' };
  }
  if (!data?.user?.id || !data.user.email) {
    throw new Error('Phản hồi cập nhật hồ sơ từ fake API không hợp lệ.');
  }

  const user = {
    id: data.user.id,
    name: data.user.name || '',
    email: data.user.email,
    phone: data.user.phone || '',
    ...(data.user.role ? { role: data.user.role } : {}),
  };
  const storedSession = load(TOKEN_KEY);
  if (storedSession?.token) {
    const remember = Boolean(getLocalStorage()?.getItem(TOKEN_KEY));
    storedSession.email = user.email;
    storedSession.user = user;
    save(TOKEN_KEY, storedSession, remember);
  }

  return { ok: true, user };
}