import { STORAGE_KEYS } from '../utils/constants.js';

function getStorage() {
  return typeof globalThis !== 'undefined' ? globalThis.localStorage : null;
}

function readJson(key, fallback) {
  try {
    const storage = getStorage();
    const raw = storage ? storage.getItem(key) : null;
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    const storage = getStorage();
    if (storage) storage.setItem(key, JSON.stringify(value));
  } catch {
    // Bỏ qua nếu localStorage đầy hoặc bị chặn
  }
}

function hashString(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function hasSize(product, size) {
  return Array.isArray(product?.sizes) && product.sizes.includes(size);
}

function normalizeClientStock(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return Math.max(0, Math.trunc(value));
}

/**
 * Tính tồn kho mặc định ổn định theo (product, size) nếu products.json chưa khai báo stockBySize.
 * Đảm bảo có phân bố tự nhiên (hết hàng / sắp hết / còn hàng) và luôn có ít nhất 1 size còn hàng.
 */
function getBaseSizeStock(product, size) {
  if (!product || !hasSize(product, size)) return 0;
  const stockBySize = normalizeClientStock(product.stockBySize?.[size]);
  if (stockBySize !== null) return stockBySize;
  const sizes = product.sizes;
  const sizeIndex = sizes.indexOf(size);
  const seed = hashString(`${product.id}:${size}`);
  // Cho tối đa 1 size ở cuối/giữa hết hàng để mô phỏng trải nghiệm "báo khi có hàng"
  const outIndex = sizes.length >= 3 ? hashString(product.id) % sizes.length : -1;
  if (sizeIndex === outIndex && sizeIndex !== 0) {
    return 0;
  }
  const pool = [1, 2, 2, 4, 5, 6, 8, 9];
  return pool[seed % pool.length];
}

export function getSizeStock(product, size) {
  if (!product || size == null || !hasSize(product, size)) return 0;
  const stockBySize = normalizeClientStock(product.stockBySize?.[size]);
  if (stockBySize !== null) return stockBySize;
  const overrides = readJson(STORAGE_KEYS.STOCK_OVERRIDES, {});
  const key = `${product.id}:${size}`;
  const override = normalizeClientStock(overrides[key]);
  if (override !== null) return override;
  return getBaseSizeStock(product, size);
}

export function getProductStockMap(product) {
  if (!product?.sizes?.length) return {};
  const map = {};
  product.sizes.forEach((size) => {
    map[size] = getSizeStock(product, size);
  });
  return map;
}

function normalizeEmail(email) {
  return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

function getRestockStorageKey(email) {
  return `${STORAGE_KEYS.RESTOCK_SUBSCRIPTIONS}:${encodeURIComponent(email)}`;
}

export function getRestockSubscriptions(email) {
  const normalizedEmail = normalizeEmail(email);
  if (!normalizedEmail) return [];
  const stored = readJson(getRestockStorageKey(normalizedEmail), null);
  if (Array.isArray(stored)) return stored;

  const legacy = readJson(STORAGE_KEYS.RESTOCK_SUBSCRIPTIONS, []);
  return Array.isArray(legacy)
    ? legacy.filter((entry) => normalizeEmail(entry.email) === normalizedEmail)
    : [];
}

export function isSubscribedRestock(productId, size, email) {
  const normalizedEmail = normalizeEmail(email);
  if (!normalizedEmail) return false;
  return getRestockSubscriptions(normalizedEmail).some(
    (entry) =>
      entry.productId === productId &&
      entry.size === size &&
      normalizeEmail(entry.email) === normalizedEmail,
  );
}

export function subscribeRestock({ productId, size, email }) {
  const normalizedEmail = normalizeEmail(email);
  if (!normalizedEmail) return { ok: false, error: 'Email không hợp lệ.' };
  const list = getRestockSubscriptions(normalizedEmail);
  const exists = list.some(
    (entry) =>
      entry.productId === productId &&
      entry.size === size &&
      normalizeEmail(entry.email) === normalizedEmail,
  );
  if (exists) {
    return { ok: true, alreadySubscribed: true };
  }
  const next = [
    {
      productId,
      size,
      email: normalizedEmail,
      createdAt: new Date().toISOString(),
    },
    ...list,
  ];
  writeJson(getRestockStorageKey(normalizedEmail), next);
  return { ok: true, alreadySubscribed: false };
}
