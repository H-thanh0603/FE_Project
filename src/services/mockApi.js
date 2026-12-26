/**
 * Mock API Router — chạy hoàn toàn trong browser.
 *
 * Dùng `request({ method, url, body, headers })` giống như Postman.
 * Không cần chạy server riêng; MSW dùng lại router này cho Fetch API.
 *
 * Dữ liệu gốc đọc từ file JSON, lưu vào LocalStorage.
 * Khi reload vẫn giữ các thay đổi (thêm/sửa/xoá).
 */

import originalProducts from '../data/products.json';
import originalBrands from '../data/brands.json';
import originalHomepage from '../data/homepage.json';
import { calculateDiscount, COUPONS, validateCoupon } from './couponService.js';
import {
  SHIPPING_METHODS,
  calculateShippingCost,
  calculateTotal,
  getShippingMethod,
} from './cartService.js';
import { INITIAL_REVIEWS } from './reviewService.js';
import { getNextOrderStatus, ORDER_STATUS } from './orderService.js';
import {
  PAYMENT_METHOD_IDS,
  PAYMENT_STATUS,
  getPaymentMethod,
  isOnlinePaymentMethod,
} from './paymentService.js';
import { hashPassword, verifyPassword } from './authCrypto.js';
import { getSizeStock } from './stockService.js';
import { STORAGE_KEYS } from '../utils/constants.js';
import { isEmail, isNotEmpty, isPhone } from '../utils/validators.js';

const DB_KEY = STORAGE_KEYS.MOCK_DB;
const CATALOG_VERSION = 5;
const RESERVATION_TTL_MS = 10 * 60 * 1000;
const MAX_NOTIFICATIONS = 50;
const NEWSLETTER_PROMO_CODE = 'WELCOME15';
const DELAY_MIN = 200;
const DELAY_MAX = 600;
let mockOrderSeq = 0;
let mockTxnSeq = 0;

function createMockTxnId(prefix = 'TXN') {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${++mockTxnSeq}`;
}

function resolveOnlinePaymentStatus(simulatedResult) {
  if (simulatedResult === 'failed') return PAYMENT_STATUS.FAILED;
  if (simulatedResult === 'pending') return PAYMENT_STATUS.PENDING;
  return PAYMENT_STATUS.PAID;
}

const ORDER_STATUS_LABELS = {
  pending: 'Chờ xác nhận',
  confirmed: 'Đã xác nhận',
  shipping: 'Đang giao hàng',
  delivered: 'Đã giao hàng',
  cancelled: 'Đã hủy',
};

/* ─── Khởi tạo DB ────────────────────────────────────────────────── */

function getStorage() {
  return typeof globalThis !== 'undefined' ? globalThis.localStorage : null;
}

function inventoryKey(productId, size) {
  return `${productId}:${size}`;
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isNonNegativeInteger(value) {
  return Number.isInteger(value) && value >= 0;
}

function isValidStockMap(stockBySize, sizes) {
  if (stockBySize === undefined) return true;
  if (!isPlainObject(stockBySize)) return false;
  const validSizeKeys = new Set((Array.isArray(sizes) ? sizes : []).map(String));
  return Object.entries(stockBySize).every(
    ([size, stock]) => validSizeKeys.has(size) && isNonNegativeInteger(stock),
  );
}

function setInventoryStock(db, productId, size, stock) {
  db.inventory[inventoryKey(productId, size)] = stock;
  const product = Array.isArray(db.products)
    ? db.products.find((item) => item.id === productId)
    : null;
  if (product) {
    if (!isPlainObject(product.stockBySize)) product.stockBySize = {};
    product.stockBySize[size] = stock;
  }
}

function createInventory(products) {
  return Object.fromEntries(
    products.flatMap((product) =>
      (product.sizes || []).map((size) => [
        inventoryKey(product.id, size),
        getSizeStock(product, size),
      ]),
    ),
  );
}

function trimUserNotifications(db, userId) {
  const userNotifications = db.notifications.filter((item) => item.userId === userId);
  if (userNotifications.length <= MAX_NOTIFICATIONS) return;
  const keepIds = new Set(userNotifications.slice(0, MAX_NOTIFICATIONS).map((item) => item.id));
  db.notifications = db.notifications.filter(
    (item) => item.userId !== userId || keepIds.has(item.id),
  );
}

function isValidNotificationLink(link) {
  return (
    typeof link === 'string' &&
    link.startsWith('/') &&
    !link.startsWith('//') &&
    link.length <= 500
  );
}

function createNotification(db, userId, payload) {
  const createdAt =
    typeof payload.createdAt === 'string' && !Number.isNaN(Date.parse(payload.createdAt))
      ? new Date(payload.createdAt).toISOString()
      : new Date().toISOString();
  const notification = {
    id: `noti-${crypto.randomUUID()}`,
    userId,
    title: String(payload.title ?? '').trim(),
    message: String(payload.message ?? '').trim(),
    link:
      typeof payload.link === 'string' && payload.link.trim()
        ? payload.link.trim()
        : null,
    type:
      typeof payload.type === 'string' && payload.type.trim()
        ? payload.type.trim()
        : 'system',
    read: payload.read === true,
    createdAt,
  };
  db.notifications.unshift(notification);
  trimUserNotifications(db, userId);
  return notification;
}

function getUserNotifications(db, userId, { unreadOnly = false } = {}) {
  return db.notifications
    .filter((item) => item.userId === userId && (!unreadOnly || !item.read))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

function releaseReservation(db, reservation, status, now = Date.now()) {
  if (reservation.status !== 'reserved') return false;
  for (const item of reservation.items) {
    const key = inventoryKey(item.id, item.size);
    const current = db.inventory[key];
    setInventoryStock(
      db,
      item.id,
      item.size,
      (isNonNegativeInteger(current) ? current : 0) + item.quantity,
    );
  }
  reservation.status = status;
  reservation.releasedAt = new Date(now).toISOString();
  return true;
}

function releaseExpiredReservations(db, now = Date.now()) {
  let released = false;
  for (const reservation of db.reservations) {
    if (reservation.status === 'reserved' && reservation.expiresAt <= now) {
      released = releaseReservation(db, reservation, 'expired', now) || released;
    }
  }
  return released;
}

function getDb() {
  try {
    const raw = getStorage()?.getItem(DB_KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  return null;
}

function initDb() {
  const db = {
    catalogVersion: CATALOG_VERSION,
    products: clone(originalProducts),
    sourceProductIds: originalProducts.map((product) => product.id),
    sourceProductImages: Object.fromEntries(
      originalProducts.map((product) => [product.id, normalizeImagePath(product.image)]),
    ),
    brands: originalBrands,
    carts: {},
    orders: [],
    inventory: createInventory(originalProducts),
    inventoryAdjustments: [],
    reservations: [],
    reservationRequests: {},
    orderIdempotency: {},
    reviews: clone(INITIAL_REVIEWS),
    reviewsSeeded: true,
    notifications: [],
    newsletterSubscribers: [],
    coupons: clone(COUPONS),
    couponRedemptions: [],
    users: [],
    addresses: {},
    authTokens: {},
    resetTokens: {},
  };
  getStorage()?.setItem(DB_KEY, JSON.stringify(db));
  return db;
}

function loadDb() {
  const existing = getDb();
  if (!existing) return initDb();
  let migrated = false;
  if (!Array.isArray(existing.brands)) {
    existing.brands = clone(originalBrands);
    migrated = true;
  }
  if (existing.catalogVersion !== CATALOG_VERSION) {
    const products = Array.isArray(existing.products) ? existing.products : [];
    const productsById = new Map(
      products
        .filter((product) => product && typeof product.id === 'string')
        .map((product) => [product.id, product]),
    );

    for (const sourceProduct of originalProducts) {
      const storedProduct = productsById.get(sourceProduct.id);
      const sourceImage = normalizeImagePath(sourceProduct.image);
      if (!storedProduct) {
        const restoredProduct = clone(sourceProduct);
        restoredProduct.image = sourceImage;
        products.push(restoredProduct);
        productsById.set(restoredProduct.id, restoredProduct);
        continue;
      }

      const previousJpgPath = sourceImage?.replace(/\.avif$/i, '.jpg');
      const legacyImagePaths = new Set([
        sourceProduct.image,
        sourceImage?.replace(/^\//, ''),
        previousJpgPath,
        previousJpgPath?.replace(/^\//, ''),
      ]);
      if (
        sourceImage &&
        (!storedProduct.image ||
          (storedProduct.image !== sourceImage && legacyImagePaths.has(storedProduct.image)))
      ) {
        storedProduct.image = sourceImage;
      }
    }

    existing.products = products;
    existing.catalogVersion = CATALOG_VERSION;
    existing.sourceProductIds = originalProducts.map((product) => product.id);
    existing.sourceProductImages = Object.fromEntries(
      originalProducts.map((product) => [product.id, normalizeImagePath(product.image)]),
    );
    migrated = true;
  }
  if (!Array.isArray(existing.sourceProductIds)) {
    existing.sourceProductIds = originalProducts.map((product) => product.id);
    migrated = true;
  } else {
    const sourceProductIds = new Set(
      existing.sourceProductIds.filter((id) => typeof id === 'string'),
    );
    const storedProducts = Array.isArray(existing.products) ? existing.products : [];
    const storedProductsById = new Map(
      storedProducts
        .filter((product) => product && typeof product.id === 'string')
        .map((product) => [product.id, product]),
    );
    const sourceProductImages = (
      existing.sourceProductImages &&
      typeof existing.sourceProductImages === 'object' &&
      !Array.isArray(existing.sourceProductImages)
    ) ? { ...existing.sourceProductImages } : {};
    for (const sourceProduct of originalProducts) {
      const sourceImage = normalizeImagePath(sourceProduct.image);
      const storedProduct = storedProductsById.get(sourceProduct.id);
      if (!sourceProductIds.has(sourceProduct.id)) {
        sourceProductIds.add(sourceProduct.id);
        if (!storedProduct) {
          const newProduct = clone(sourceProduct);
          newProduct.image = sourceImage;
          storedProducts.push(newProduct);
          storedProductsById.set(newProduct.id, newProduct);
        }
        sourceProductImages[sourceProduct.id] = sourceImage;
        migrated = true;
        continue;
      }

      const previousSourceImage = sourceProductImages[sourceProduct.id];
      if (sourceImage !== previousSourceImage) {
        if (storedProduct && (!storedProduct.image || storedProduct.image === previousSourceImage)) {
          storedProduct.image = sourceImage;
        }
        sourceProductImages[sourceProduct.id] = sourceImage;
        migrated = true;
      } else if (!Object.hasOwn(sourceProductImages, sourceProduct.id)) {
        if (storedProduct && !storedProduct.image && sourceImage) {
          storedProduct.image = sourceImage;
        }
        sourceProductImages[sourceProduct.id] = sourceImage;
        migrated = true;
      }
    }
    existing.products = storedProducts;
    existing.sourceProductIds = [...sourceProductIds];
    existing.sourceProductImages = sourceProductImages;
  }
  const storedCoupons = Array.isArray(existing.coupons) ? existing.coupons : [];
  const seedCouponCodes = new Set(COUPONS.map((coupon) => coupon.code));
  const storedCouponsByCode = new Map(
    storedCoupons
      .filter((coupon) => coupon && typeof coupon.code === 'string')
      .map((coupon) => [coupon.code, coupon]),
  );
  const needsCouponMigration = COUPONS.some((coupon) => {
    const storedCoupon = storedCouponsByCode.get(coupon.code);
    return !storedCoupon || Object.keys(coupon).some((key) => !Object.hasOwn(storedCoupon, key));
  });
  if (!Array.isArray(existing.coupons) || needsCouponMigration) {
    existing.coupons = [
      ...COUPONS.map((coupon) => ({
        ...coupon,
        ...storedCouponsByCode.get(coupon.code),
      })),
      ...storedCoupons.filter((coupon) => !seedCouponCodes.has(coupon?.code)),
    ];
    migrated = true;
  }
  if (!Array.isArray(existing.orders)) {
    existing.orders = [];
    migrated = true;
  }
  if (!existing.inventory || typeof existing.inventory !== 'object' || Array.isArray(existing.inventory)) {
    existing.inventory = createInventory(
      Array.isArray(existing.products) ? existing.products : originalProducts,
    );
    migrated = true;
  } else {
    for (const product of existing.products || []) {
      for (const size of product.sizes || []) {
        const key = inventoryKey(product.id, size);
        if (!isNonNegativeInteger(existing.inventory[key])) {
          existing.inventory[key] = getSizeStock(product, size);
          migrated = true;
        }
      }
    }
  }
  if (!Array.isArray(existing.inventoryAdjustments)) {
    existing.inventoryAdjustments = [];
    migrated = true;
  }
  if (!Array.isArray(existing.reservations)) {
    existing.reservations = [];
    migrated = true;
  }
  if (!existing.reservationRequests || typeof existing.reservationRequests !== 'object' || Array.isArray(existing.reservationRequests)) {
    existing.reservationRequests = {};
    migrated = true;
  }
  if (!existing.orderIdempotency || typeof existing.orderIdempotency !== 'object' || Array.isArray(existing.orderIdempotency)) {
    existing.orderIdempotency = {};
    migrated = true;
  }
  if (!Array.isArray(existing.notifications)) {
    existing.notifications = [];
    migrated = true;
  } else {
    const notificationCounts = new Map();
    const normalizedNotifications = [];
    let notificationsChanged = false;
    for (const item of existing.notifications) {
      if (
        !item ||
        typeof item.userId !== 'string' || !item.userId.trim() ||
        typeof item.title !== 'string' || !item.title.trim() ||
        typeof item.message !== 'string' || !item.message.trim() ||
        typeof item.createdAt !== 'string' || Number.isNaN(Date.parse(item.createdAt))
      ) {
        notificationsChanged = true;
        continue;
      }
      const count = notificationCounts.get(item.userId) ?? 0;
      if (count >= MAX_NOTIFICATIONS) {
        notificationsChanged = true;
        continue;
      }
      notificationCounts.set(item.userId, count + 1);
      const normalizedItem = {
        id: typeof item.id === 'string' && item.id ? item.id : `noti-${crypto.randomUUID()}`,
        userId: item.userId,
        title: item.title.trim(),
        message: item.message.trim(),
        link:
          typeof item.link === 'string' && item.link.trim()
            ? item.link.trim()
            : null,
        type:
          typeof item.type === 'string' && item.type.trim()
            ? item.type.trim()
            : 'system',
        read: item.read === true,
        createdAt: new Date(item.createdAt).toISOString(),
      };
      if (JSON.stringify(normalizedItem) !== JSON.stringify(item)) {
        notificationsChanged = true;
      }
      normalizedNotifications.push(normalizedItem);
    }
    if (notificationsChanged) {
      existing.notifications = normalizedNotifications;
      migrated = true;
    }
  }
  if (!Array.isArray(existing.newsletterSubscribers)) {
    existing.newsletterSubscribers = [];
    migrated = true;
  }
  if (!Array.isArray(existing.couponRedemptions)) {
    existing.couponRedemptions = existing.orders
      .filter((order) => order?.userId && order.discount?.code)
      .map((order) => ({
        couponCode: String(order.discount.code).trim().toUpperCase(),
        userId: order.userId,
        orderId: order.id,
        redeemedAt: order.createdAt,
      }));
    migrated = true;
  }
  if (!existing.reviewsSeeded) {
    const current = Array.isArray(existing.reviews) ? existing.reviews : [];
    const existingIds = new Set(current.map((r) => r.id));
    existing.reviews = [
      ...current,
      ...clone(INITIAL_REVIEWS).filter((r) => !existingIds.has(r.id)),
    ];
    existing.reviewsSeeded = true;
    migrated = true;
  }
  const users = Array.isArray(existing.users) ? existing.users : [];
  if (
    !existing.addresses ||
    typeof existing.addresses !== 'object' ||
    Array.isArray(existing.addresses)
  ) {
    existing.addresses = {};
    migrated = true;
  }
  if (!existing.authTokens || typeof existing.authTokens !== 'object') {
    existing.authTokens = {};
    migrated = true;
  }
  if (!existing.resetTokens || typeof existing.resetTokens !== 'object') {
    existing.resetTokens = {};
    migrated = true;
  }
  if (!existing.carts || typeof existing.carts !== 'object' || Array.isArray(existing.carts)) {
    existing.carts = {};
    migrated = true;
  }
  const legacyDemoUser = users.find((user) =>
    user.id === 'user-1' &&
    user.email?.toLowerCase() === 'user@example.com' &&
    user.password === '123456'
  );
  if (legacyDemoUser) {
    existing.users = users.filter((user) => user !== legacyDemoUser);
    for (const [token, session] of Object.entries(existing.authTokens)) {
      if ((typeof session === 'string' ? session : session?.userId) === legacyDemoUser.id) {
        delete existing.authTokens[token];
      }
    }
    migrated = true;
  }
  if (migrated) saveDb(existing);
  return existing;
}

function saveDb(db) {
  getStorage()?.setItem(DB_KEY, JSON.stringify(db));
}

function clone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function normalizeImagePath(image) {
  if (
    typeof image !== 'string' ||
    !image ||
    image.startsWith('/') ||
    /^[a-z][a-z\d+.-]*:/i.test(image)
  ) {
    return image;
  }
  return `/${image}`;
}

/* ─── Delay ngẫu nhiên ──────────────────────────────────────────── */

const sleep = () =>
  new Promise((r) => setTimeout(r, DELAY_MIN + Math.random() * (DELAY_MAX - DELAY_MIN)));

/* ─── Parse URL ──────────────────────────────────────────────────── */

function parseUrl(url) {
  const [pathAndQuery] = url.split('#');
  const [pathPart, queryString] = pathAndQuery.split('?');
  const path = pathPart.replace(/\/+$/, '') || '/';

  const params = {};
  if (queryString) {
    for (const pair of queryString.split('&')) {
      const [k, ...v] = pair.split('=');
      params[decodeURIComponent(k)] = decodeURIComponent(v.join('='));
    }
  }

  return { path, params };
}

/* ─── Router ─────────────────────────────────────────────────────── */

async function router(method, path, params, body, headers, db) {
  const json = (status, data) => {
    const raw = JSON.stringify(data, null, 2);
    return { status, data, raw };
  };

  const error = (status, message, extra = {}) =>
    json(status, { error: message, ...extra });

  /* helpers */
  const getInventoryStock = (product, size) => {
    if (!product || !product.sizes?.includes(size)) return 0;
    const stock = db.inventory[inventoryKey(product.id, size)];
    if (isNonNegativeInteger(stock)) return stock;
    const fallback = getSizeStock(product, size);
    return isNonNegativeInteger(fallback) ? fallback : 0;
  };
  let cachedSoldCounts = null;
  const getSoldCounts = () => {
    if (cachedSoldCounts) return cachedSoldCounts;
    const soldCounts = new Map();
    for (const order of db.orders) {
      if (
        !order ||
        order.status === 'cancelled' ||
        order.payment?.status === 'failed' ||
        !Array.isArray(order.items)
      ) {
        continue;
      }
      for (const item of order.items) {
        if (
          !item ||
          typeof item.id !== 'string' ||
          !Number.isInteger(item.quantity) ||
          item.quantity <= 0
        ) {
          continue;
        }
        soldCounts.set(item.id, (soldCounts.get(item.id) || 0) + item.quantity);
      }
    }
    cachedSoldCounts = soldCounts;
    return soldCounts;
  };
  const withInventoryStock = (product) => {
    const result = clone(product);
    result.stockBySize = Object.fromEntries(
      (result.sizes || []).map((size) => [size, getInventoryStock(result, size)]),
    );
    const productReviews = Array.isArray(db.reviews)
      ? db.reviews.filter(
          (review) =>
            review?.productId === result.id && Number.isFinite(review.rating),
        )
      : [];
    const totalRating = productReviews.reduce((sum, review) => sum + review.rating, 0);
    result.rating = productReviews.length
      ? Math.round((totalRating / productReviews.length) * 10) / 10
      : 0;
    result.reviews = productReviews.length;
    result.soldCount = getSoldCounts().get(result.id) || 0;
    return result;
  };
  const ensureProductInventory = (product, stockOverrides = null) => {
    const sizes = product.sizes || [];
    const sizeKeys = new Set(sizes.map(String));
    for (const key of Object.keys(db.inventory)) {
      if (!key.startsWith(`${product.id}:`)) continue;
      if (!sizeKeys.has(key.slice(product.id.length + 1))) delete db.inventory[key];
    }
    for (const size of sizes) {
      const key = inventoryKey(product.id, size);
      const hasOverride =
        isPlainObject(stockOverrides) && Object.hasOwn(stockOverrides, String(size));
      if (hasOverride) {
        db.inventory[key] = stockOverrides[String(size)];
      } else if (!isNonNegativeInteger(db.inventory[key])) {
        const seed = getSizeStock(product, size);
        db.inventory[key] = isNonNegativeInteger(seed) ? seed : 0;
      }
    }
    product.stockBySize = Object.fromEntries(
      sizes.map((size) => [size, db.inventory[inventoryKey(product.id, size)]]),
    );
  };
  const findProduct = (id) => {
    const p = db.products.find((x) => x.id === id);
    return p ? withInventoryStock(p) : null;
  };
  const isValidProduct = (product) =>
    product &&
    typeof product.id === 'string' && product.id.trim() &&
    typeof product.sku === 'string' && product.sku.trim() &&
    typeof product.name === 'string' && product.name.trim() &&
    typeof product.brandId === 'string' && product.brandId.trim() &&
    typeof product.category === 'string' && product.category.trim() &&
    Number.isFinite(product.price) && product.price >= 0 &&
    Array.isArray(product.tags) && product.tags.every((tag) => typeof tag === 'string') &&
    Array.isArray(product.sizes) && product.sizes.every(Number.isFinite) &&
    isValidStockMap(product.stockBySize, product.sizes) &&
    Array.isArray(product.colors) && product.colors.every((color) => typeof color === 'string');
  const isUniqueProduct = (product, exceptId) =>
    !db.products.some((item) =>
      item.id !== exceptId &&
      (item.id === product.id ||
        (typeof item.sku === 'string' &&
          item.sku.toLowerCase() === product.sku.toLowerCase()))
    );
  const getAuthenticatedOwner = () => {
    const token = (headers?.authorization || '').replace(/^Bearer\s+/i, '');
    const session = db.authTokens[token];
    const userId = typeof session === 'string' ? session : session?.userId;
    if (!userId) return { response: error(401, 'Chưa đăng nhập.') };
    if (session?.expiresAt && session.expiresAt <= Date.now()) {
      delete db.authTokens[token];
      saveDb(db);
      return { response: error(401, 'Phiên đăng nhập đã hết hạn.') };
    }
    if (!db.users.some((user) => user.id === userId)) {
      return { response: error(401, 'Người dùng không tồn tại.') };
    }
    return { userId };
  };
  const validateCouponForOwner = (code, subtotal, ownerId) =>
    validateCoupon(code, subtotal, {
      coupons: db.coupons,
      ownerId,
      orders: db.orders,
      redemptions: db.couponRedemptions,
    });
  const getCouponWithUsage = (coupon) => {
    const usageCount = db.couponRedemptions.filter(
      (redemption) => redemption.couponCode === coupon.code,
    ).length;
    return {
      ...coupon,
      usageCount,
      remainingUses: Math.max(0, coupon.usageLimit - usageCount),
    };
  };
  const isValidAddress = (address) =>
    address &&
    typeof address.id === 'string' &&
    typeof address.label === 'string' &&
    typeof address.name === 'string' &&
    typeof address.phone === 'string' &&
    typeof address.address === 'string' &&
    (address.isDefault === undefined || typeof address.isDefault === 'boolean');
  const normalizeCartColorway = (colorway) =>
    typeof colorway === 'string' ? colorway : colorway?.name ?? null;
  const getCartForOwner = (userId) => {
    const storage = getStorage();
    const legacyCartKey = `${STORAGE_KEYS.CART}:${userId}`;
    const legacyCouponKey = `${STORAGE_KEYS.COUPON}:${userId}`;

    if (!Object.hasOwn(db.carts, userId)) {
      let legacyItems = [];
      let legacyCoupon = null;
      try {
        const rawItems = storage?.getItem(legacyCartKey);
        const rawCoupon = storage?.getItem(legacyCouponKey);
        if (rawItems !== null && rawItems !== undefined) {
          legacyItems = JSON.parse(rawItems);
          if (!Array.isArray(legacyItems)) {
            return { response: error(500, 'Dữ liệu giỏ hàng cũ không đúng định dạng.') };
          }
        }
        if (rawCoupon) legacyCoupon = JSON.parse(rawCoupon);
      } catch {
        return { response: error(500, 'Không đọc được giỏ hàng cũ đã lưu.') };
      }

      const items = [];
      for (const legacyItem of legacyItems) {
        if (
          !legacyItem ||
          typeof legacyItem.id !== 'string' ||
          legacyItem.size == null ||
          !Number.isFinite(Number(legacyItem.size)) ||
          Number(legacyItem.size) <= 0 ||
          !Number.isFinite(legacyItem.price) ||
          !Number.isInteger(legacyItem.quantity) ||
          legacyItem.quantity <= 0
        ) {
          return { response: error(500, 'Một sản phẩm trong giỏ hàng cũ không hợp lệ.') };
        }
        const product = db.products.find((entry) => entry.id === legacyItem.id);
        const colorway = normalizeCartColorway(legacyItem.colorway);
        const selectedColorway = product?.colorways?.find((entry) => entry.name === colorway);
        items.push({
          lineId: legacyItem.lineId || `cart-${crypto.randomUUID()}`,
          id: legacyItem.id,
          name: product?.name ?? legacyItem.name ?? 'Sản phẩm không còn kinh doanh',
          price: product?.price ?? legacyItem.price,
          image: selectedColorway?.image || product?.image || legacyItem.image || '',
          size: Number(legacyItem.size),
          ...(colorway ? { colorway } : {}),
          quantity: legacyItem.quantity,
          unavailable: !product || !product.sizes?.includes(Number(legacyItem.size)),
        });
      }
      const subtotal = calculateTotal(items);
      const couponResult =
        typeof legacyCoupon?.code === 'string'
          ? validateCouponForOwner(legacyCoupon.code, subtotal, userId)
          : { ok: false };
      db.carts[userId] = {
        items,
        coupon: couponResult.ok ? couponResult.coupon : null,
      };
      saveDb(db);
      storage?.removeItem(legacyCartKey);
      storage?.removeItem(legacyCouponKey);
    }

    const cart = db.carts[userId];
    if (!cart || !Array.isArray(cart.items)) {
      return { response: error(500, 'Dữ liệu giỏ hàng không đúng định dạng.') };
    }
    if (cart.items.some((item) =>
      !item ||
      typeof item.id !== 'string' ||
      !Number.isFinite(item.size) ||
      !Number.isFinite(item.price) ||
      !Number.isInteger(item.quantity) ||
      item.quantity <= 0
    )) {
      return { response: error(500, 'Một sản phẩm trong giỏ hàng không hợp lệ.') };
    }
    const previousCart = JSON.stringify(cart);
    cart.items = cart.items.map((item) => {
      const product = db.products.find((entry) => entry.id === item.id);
      const colorway = normalizeCartColorway(item.colorway);
      const selectedColorway = product?.colorways?.find((entry) => entry.name === colorway);
      const validSize = Number.isFinite(item.size) && product?.sizes?.includes(item.size);
      return {
        ...item,
        lineId: item.lineId || `cart-${crypto.randomUUID()}`,
        name: product?.name ?? item.name ?? 'Sản phẩm không còn kinh doanh',
        price: product?.price ?? item.price,
        image: selectedColorway?.image || product?.image || item.image || '',
        ...(colorway ? { colorway } : {}),
        unavailable:
          !product ||
          !validSize ||
          Boolean(colorway && product.colorways?.length && !selectedColorway),
      };
    });
    const couponResult =
      typeof cart.coupon?.code === 'string'
        ? validateCouponForOwner(cart.coupon.code, calculateTotal(cart.items), userId)
        : { ok: false };
    cart.coupon = couponResult.ok ? couponResult.coupon : null;
    if (JSON.stringify(cart) !== previousCart) saveDb(db);
    return { cart };
  };
  const buildCheckoutQuote = (userId, shippingId) => {
    if (!SHIPPING_METHODS.some((method) => method.id === shippingId)) {
      return { response: error(422, 'Phương thức vận chuyển không hợp lệ.') };
    }
    const cartResult = getCartForOwner(userId);
    if (cartResult.response) return cartResult;
    const { cart } = cartResult;
    if (!cart.items.length) return { response: error(422, 'Giỏ hàng trống.') };

    const groups = new Map();
    const shortages = [];
    for (const item of cart.items) {
      const product = db.products.find((entry) => entry.id === item.id);
      if (!product || !product.sizes?.includes(item.size) || item.unavailable) {
        shortages.push({
          id: item.id,
          name: item.name,
          size: item.size,
          requested: item.quantity,
          available: 0,
        });
        continue;
      }
      const key = inventoryKey(item.id, item.size);
      const group = groups.get(key);
      groups.set(key, {
        id: item.id,
        name: product.name,
        size: item.size,
        requested: (group?.requested ?? 0) + item.quantity,
      });
    }
    for (const [key, item] of groups) {
      const product = db.products.find((entry) => entry.id === item.id);
      const available = getInventoryStock(product, item.size);
      if (item.requested > available) {
        shortages.push({ ...item, available });
      }
      groups.set(key, { ...item, available });
    }
    if (shortages.length) {
      return {
        response: error(409, 'Sản phẩm trong giỏ đã hết hàng hoặc vượt tồn kho.', { shortages }),
      };
    }

    const items = cart.items.map((item) => {
      const product = db.products.find((entry) => entry.id === item.id);
      return {
        ...item,
        name: product.name,
        price: product.price,
        image: product.colorways?.find((entry) => entry.name === item.colorway)?.image ||
          product.image ||
          '',
      };
    });
    const subtotal = calculateTotal(items);
    const couponResult =
      typeof cart.coupon?.code === 'string'
        ? validateCouponForOwner(cart.coupon.code, subtotal, userId)
        : { ok: false };
    if (cart.coupon && !couponResult.ok) {
      return { response: error(422, couponResult.error) };
    }
    const activeCoupon = couponResult.ok ? couponResult.coupon : null;
    const discountAmount = calculateDiscount(activeCoupon, subtotal);
    const shippingMethod = getShippingMethod(shippingId);
    const shippingOptions = SHIPPING_METHODS.map((method) => ({
      id: method.id,
      name: method.name,
      cost: calculateShippingCost(subtotal, method.id),
    }));
    const shippingCost = calculateShippingCost(subtotal, shippingMethod.id);
    const total = Math.max(0, subtotal - discountAmount) + shippingCost;
    const fingerprint = JSON.stringify({
      items: items.map(({ id, size, colorway, quantity, price }) => ({
        id,
        size,
        colorway: colorway ?? null,
        quantity,
        price,
      })),
      couponCode: activeCoupon?.code ?? null,
      subtotal,
      discountAmount,
      shippingId: shippingMethod.id,
      shippingCost,
      total,
    });
    return {
      cart,
      quote: {
        items,
        subtotal,
        discount: { code: activeCoupon?.code ?? null, amount: discountAmount },
        shipping: {
          id: shippingMethod.id,
          name: shippingMethod.name,
          cost: shippingCost,
        },
        shippingOptions,
        total,
        fingerprint,
      },
    };
  };

  const addressCollectionPath = path === '/api/addresses';
  const addressMatch = path.match(/^\/api\/addresses\/([^/]+)(?:\/default)?$/);
  if (
    addressCollectionPath ||
    addressMatch
  ) {
    const { userId, response: authError } = getAuthenticatedOwner();
    if (authError) return authError;

    if (!Object.hasOwn(db.addresses, userId)) {
      const storage = getStorage();
      const rawLegacyBooks = storage?.getItem(STORAGE_KEYS.ADDRESSES);
      if (rawLegacyBooks) {
        let legacyBooks;
        try {
          legacyBooks = JSON.parse(rawLegacyBooks);
        } catch {
          return error(500, 'Không đọc được sổ địa chỉ đã lưu.');
        }
        if (
          !legacyBooks ||
          typeof legacyBooks !== 'object' ||
          Array.isArray(legacyBooks)
        ) {
          return error(500, 'Dữ liệu sổ địa chỉ không đúng định dạng.');
        }
        const legacyAddresses = legacyBooks[userId];
        if (legacyAddresses !== undefined && !Array.isArray(legacyAddresses)) {
          return error(500, 'Dữ liệu sổ địa chỉ không đúng định dạng.');
        }
        if (legacyAddresses?.some((address) => !isValidAddress(address))) {
          return error(500, 'Dữ liệu sổ địa chỉ không đúng định dạng.');
        }
        if (legacyAddresses) {
          db.addresses[userId] = clone(legacyAddresses);
          if (db.addresses[userId].length) {
            const defaultIndex = db.addresses[userId].findIndex((item) => item.isDefault);
            db.addresses[userId] = db.addresses[userId].map((item, index) => ({
              ...item,
              isDefault: index === (defaultIndex < 0 ? 0 : defaultIndex),
            }));
          }
          delete legacyBooks[userId];
          storage.setItem(STORAGE_KEYS.ADDRESSES, JSON.stringify(legacyBooks));
          saveDb(db);
        }
      }
    }
    const addresses = db.addresses[userId] ?? [];
    if (addressCollectionPath && method === 'GET') {
      return json(200, clone(addresses));
    }
    if (addressCollectionPath && method === 'POST') {
      const { label, name, phone, address, isDefault } = body || {};
      if (
        typeof label !== 'string' || !label.trim() ||
        typeof name !== 'string' || !name.trim() ||
        typeof phone !== 'string' || !isPhone(phone.trim()) ||
        typeof address !== 'string' || !address.trim() ||
        (isDefault !== undefined && typeof isDefault !== 'boolean')
      ) {
        return error(422, 'Nhãn, họ tên, số điện thoại hợp lệ và địa chỉ là bắt buộc.');
      }
      const savedAddress = {
        id: `address-${crypto.randomUUID()}`,
        label: label.trim(),
        name: name.trim(),
        phone: phone.trim(),
        address: address.trim(),
        isDefault: addresses.length === 0 || isDefault === true,
      };
      db.addresses[userId] = [
        ...(savedAddress.isDefault
          ? addresses.map((item) => ({ ...item, isDefault: false }))
          : addresses),
        savedAddress,
      ];
      saveDb(db);
      return json(201, clone(db.addresses[userId]));
    }
    if (!addressMatch) return error(405, 'Method không được hỗ trợ.');

    let addressId;
    try {
      addressId = decodeURIComponent(addressMatch[1]);
    } catch {
      return error(400, 'ID địa chỉ không hợp lệ.');
    }
    const addressIndex = addresses.findIndex((item) => item.id === addressId);
    if (addressIndex < 0) return error(404, 'Không tìm thấy địa chỉ.');

    if (addressMatch[0].endsWith('/default') && method === 'PATCH') {
      db.addresses[userId] = addresses.map((item) => ({
        ...item,
        isDefault: item.id === addressId,
      }));
      saveDb(db);
      return json(200, clone(db.addresses[userId]));
    }
    if (!addressMatch[0].endsWith('/default') && method === 'PUT') {
      const { label, name, phone, address, isDefault } = body || {};
      if (
        typeof label !== 'string' || !label.trim() ||
        typeof name !== 'string' || !name.trim() ||
        typeof phone !== 'string' || !isPhone(phone.trim()) ||
        typeof address !== 'string' || !address.trim() ||
        (isDefault !== undefined && typeof isDefault !== 'boolean')
      ) {
        return error(422, 'Nhãn, họ tên, số điện thoại hợp lệ và địa chỉ là bắt buộc.');
      }
      const updatedAddress = {
        ...addresses[addressIndex],
        label: label.trim(),
        name: name.trim(),
        phone: phone.trim(),
        address: address.trim(),
        ...(isDefault === undefined ? {} : { isDefault }),
      };
      db.addresses[userId] = addresses.map((item) =>
        item.id === addressId ? updatedAddress : item
      );
      if (isDefault === true) {
        db.addresses[userId] = db.addresses[userId].map((item) => ({
          ...item,
          isDefault: item.id === addressId,
        }));
      } else if (isDefault === false && addresses[addressIndex].isDefault) {
        const nextDefault = db.addresses[userId].find((item) => item.id !== addressId);
        if (nextDefault) {
          nextDefault.isDefault = true;
        } else {
          db.addresses[userId][addressIndex].isDefault = true;
        }
      }
      saveDb(db);
      return json(200, clone(db.addresses[userId]));
    }
    if (!addressMatch[0].endsWith('/default') && method === 'DELETE') {
      const removedDefault = addresses[addressIndex].isDefault;
      db.addresses[userId] = addresses.filter((item) => item.id !== addressId);
      if (removedDefault && db.addresses[userId].length) {
        db.addresses[userId][0].isDefault = true;
      }
      saveDb(db);
      return json(200, clone(db.addresses[userId]));
    }
    return error(405, 'Method không được hỗ trợ.');
  }

  if (path === '/api/users' && method === 'GET') {
    const rawAccounts = getStorage()?.getItem(STORAGE_KEYS.ACCOUNTS);
    if (!rawAccounts) return json(200, []);

    let accounts;
    try {
      accounts = JSON.parse(rawAccounts);
    } catch {
      return error(500, 'Không đọc được dữ liệu tài khoản.');
    }

    if (
      !Array.isArray(accounts) ||
      accounts.some((account) =>
        !account ||
        typeof account.id !== 'string' ||
        typeof account.name !== 'string' ||
        typeof account.email !== 'string' ||
        typeof account.phone !== 'string'
      )
    ) {
      return error(500, 'Dữ liệu tài khoản không đúng định dạng.');
    }

    return json(200, accounts.map(({ id, name, email, phone, createdAt }) => ({
      id,
      name,
      email,
      phone,
      ...(typeof createdAt === 'string' ? { createdAt } : {}),
    })));
  }

  const userMatch = path.match(/^\/api\/users\/([^/]+)$/);
  if (userMatch && method === 'DELETE') {
    let userId;
    try {
      userId = decodeURIComponent(userMatch[1]);
    } catch {
      return error(400, 'ID người dùng không hợp lệ.');
    }

    let accounts;
    try {
      accounts = JSON.parse(getStorage()?.getItem(STORAGE_KEYS.ACCOUNTS) || '[]');
    } catch {
      return error(500, 'Không đọc được dữ liệu tài khoản.');
    }

    if (
      !Array.isArray(accounts) ||
      accounts.some((account) =>
        !account ||
        typeof account.id !== 'string' ||
        typeof account.name !== 'string' ||
        typeof account.email !== 'string' ||
        typeof account.phone !== 'string'
      )
    ) {
      return error(500, 'Dữ liệu tài khoản không đúng định dạng.');
    }

    const account = accounts.find((item) => item.id === userId);
    const normalizedEmail = account?.email.toLowerCase();
    const dbUsers = Array.isArray(db.users) ? db.users : [];
    const matchingDbUsers = dbUsers.filter((user) =>
      user.id === userId ||
      (normalizedEmail && user.email.toLowerCase() === normalizedEmail)
    );
    if (!account && matchingDbUsers.length === 0) {
      return error(404, 'Không tìm thấy người dùng.');
    }

    const deletedEmails = new Set([
      normalizedEmail,
      ...matchingDbUsers.map((user) => user.email.toLowerCase()),
    ].filter(Boolean));
    const deletedIds = new Set(matchingDbUsers.map((user) => user.id));
    db.users = dbUsers.filter((user) => !deletedIds.has(user.id));
    for (const deletedId of deletedIds) {
      delete db.addresses[deletedId];
    }
    for (const [token, session] of Object.entries(db.authTokens || {})) {
      const ownerId = typeof session === 'string' ? session : session?.userId;
      if (deletedIds.has(ownerId)) delete db.authTokens[token];
    }

    getStorage()?.setItem(
      STORAGE_KEYS.ACCOUNTS,
      JSON.stringify(accounts.filter((item) =>
        item.id !== userId && !deletedEmails.has(item.email.toLowerCase())
      )),
    );
    saveDb(db);
    return json(200, { deleted: true, id: userId });
  }

  /* ─── AUTH ────────────────────────────────────────────────────── */

  if (path === '/api/auth/login' && method === 'POST') {
    const { email, password } = body || {};
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const user = db.users.find((u) => u.email.toLowerCase() === normalizedEmail);
    const validPassword = user?.auth
      ? await verifyPassword(password, user.auth)
      : user?.password === password;
    if (!user || !validPassword) return error(401, 'Email hoặc mật khẩu không đúng.');
    if (!user.auth) {
      user.auth = await hashPassword(password);
      delete user.password;
    }
    const token = `mock-token-${crypto.randomUUID()}`;
    const expiresAt = Date.now() + 7 * 24 * 60 * 60 * 1000;
    db.authTokens[token] = { userId: user.id, expiresAt };
    saveDb(db);
    return json(200, {
      token,
      expiresAt,
      user: { id: user.id, email: user.email, name: user.name, phone: user.phone, role: user.role },
    });
  }

  if (path === '/api/auth/register' && method === 'POST') {
    const { email, password, name, phone } = body || {};
    if (
      typeof email !== 'string' ||
      !email.trim() ||
      typeof password !== 'string' ||
      !password ||
      typeof name !== 'string' ||
      !name.trim()
    ) {
      return error(422, 'Họ tên, email và mật khẩu là bắt buộc.');
    }
    const normalizedEmail = email.trim().toLowerCase();
    if (db.users.find((u) => u.email.toLowerCase() === normalizedEmail)) {
      return error(409, 'Email đã được đăng ký.');
    }
    const auth = await hashPassword(password);
    const user = {
      id: 'user-' + Date.now(),
      email: normalizedEmail,
      auth,
      name: name.trim(),
      phone: typeof phone === 'string' ? phone.trim() : '',
      role: 'customer',
    };
    db.users.push(user);
    saveDb(db);
    return json(201, {
      id: user.id,
      email: user.email,
      name: user.name,
      phone: user.phone,
    });
  }

  if (path === '/api/auth/me' && method === 'GET') {
    const token = (headers?.authorization || '').replace(/^Bearer\s+/i, '');
    const session = db.authTokens[token];
    const userId = typeof session === 'string' ? session : session?.userId;
    if (!userId) return error(401, 'Chưa đăng nhập.');
    if (session?.expiresAt && session.expiresAt <= Date.now()) {
      delete db.authTokens[token];
      saveDb(db);
      return error(401, 'Phiên đăng nhập đã hết hạn.');
    }
    const user = db.users.find((u) => u.id === userId);
    if (!user) return error(401, 'Người dùng không tồn tại.');
    const accounts = JSON.parse(getStorage()?.getItem(STORAGE_KEYS.ACCOUNTS) || '[]');
    const account = Array.isArray(accounts)
      ? accounts.find((item) => item.id === user.id)
      : null;
    return json(200, {
      id: user.id,
      email: account?.email || user.email,
      name: account?.name || user.name,
      phone: account?.phone || user.phone,
      role: user.role,
    });
  }

  if (path === '/api/auth/profile' && method === 'PUT') {
    const token = (headers?.authorization || '').replace(/^Bearer\s+/i, '');
    const session = db.authTokens[token];
    const userId = typeof session === 'string' ? session : session?.userId;
    if (!userId) return error(401, 'Chưa đăng nhập.');
    if (session?.expiresAt && session.expiresAt <= Date.now()) {
      delete db.authTokens[token];
      saveDb(db);
      return error(401, 'Phiên đăng nhập đã hết hạn.');
    }

    const user = db.users.find((item) => item.id === userId);
    if (!user) return error(404, 'Không tìm thấy tài khoản.');

    const { name, email, phone } = body || {};
    if (
      typeof name !== 'string' || !name.trim() ||
      typeof email !== 'string' || !isEmail(email.trim()) ||
      (phone !== undefined && typeof phone !== 'string')
    ) {
      return error(422, 'Họ tên và email hợp lệ là bắt buộc.');
    }
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedPhone = typeof phone === 'string' ? phone.trim() : '';
    if (normalizedPhone && !isPhone(normalizedPhone)) {
      return error(422, 'Số điện thoại gồm 10 chữ số, bắt đầu bằng 0.');
    }
    if (db.users.some((item) =>
      item.id !== user.id && item.email.toLowerCase() === normalizedEmail
    )) {
      return error(409, 'Email này đã được sử dụng bởi tài khoản khác.');
    }

    let accounts;
    try {
      accounts = JSON.parse(getStorage()?.getItem(STORAGE_KEYS.ACCOUNTS) || '[]');
    } catch {
      return error(500, 'Không đọc được dữ liệu tài khoản.');
    }
    if (
      !Array.isArray(accounts) ||
      accounts.some((account) =>
        !account ||
        typeof account.id !== 'string' ||
        typeof account.email !== 'string'
      )
    ) {
      return error(500, 'Dữ liệu tài khoản không đúng định dạng.');
    }
    if (accounts.some((account) =>
      account.id !== user.id && account.email.toLowerCase() === normalizedEmail
    )) {
      return error(409, 'Email này đã được sử dụng bởi tài khoản khác.');
    }

    const localAccount = accounts.find((account) => account.id === user.id);
    user.name = name.trim();
    user.email = normalizedEmail;
    user.phone = normalizedPhone;
    if (localAccount) {
      localAccount.name = user.name;
      localAccount.email = user.email;
      localAccount.phone = user.phone;
    }

    getStorage()?.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(accounts));
    saveDb(db);
    return json(200, {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
      },
    });
  }

  if (path === '/api/auth/change-password' && method === 'POST') {
    const token = (headers?.authorization || '').replace(/^Bearer\s+/i, '');
    const session = db.authTokens[token];
    const userId = typeof session === 'string' ? session : session?.userId;
    if (!userId) return error(401, 'Chưa đăng nhập.');
    if (session?.expiresAt && session.expiresAt <= Date.now()) {
      delete db.authTokens[token];
      saveDb(db);
      return error(401, 'Phiên đăng nhập đã hết hạn.');
    }

    const { currentPassword, newPassword, logoutAfterChange = false } = body || {};
    if (typeof newPassword !== 'string' || newPassword.length < 6) {
      return error(422, 'Mật khẩu mới cần ít nhất 6 ký tự.');
    }
    if (typeof currentPassword !== 'string' || !currentPassword) {
      return error(422, 'Vui lòng nhập mật khẩu hiện tại.');
    }
    const user = db.users.find((item) => item.id === userId);
    const validPassword = user?.auth
      ? await verifyPassword(currentPassword, user.auth)
      : user?.password === currentPassword;
    if (!user || !validPassword) return error(401, 'Mật khẩu hiện tại không đúng.');
    if (
      currentPassword === newPassword ||
      (user.auth && await verifyPassword(newPassword, user.auth))
    ) {
      return error(422, 'Mật khẩu mới không được giống mật khẩu hiện tại.');
    }

    let accounts;
    try {
      accounts = JSON.parse(getStorage()?.getItem(STORAGE_KEYS.ACCOUNTS) || '[]');
    } catch {
      return error(500, 'Không đọc được dữ liệu tài khoản.');
    }
    if (
      !Array.isArray(accounts) ||
      accounts.some((account) =>
        !account ||
        typeof account.id !== 'string' ||
        typeof account.email !== 'string'
      )
    ) {
      return error(500, 'Dữ liệu tài khoản không đúng định dạng.');
    }

    const auth = await hashPassword(newPassword);
    user.auth = auth;
    delete user.password;
    for (const account of accounts) {
      if (account.id === user.id) account.auth = auth;
    }
    for (const [otherToken, otherSession] of Object.entries(db.authTokens)) {
      const ownerId = typeof otherSession === 'string' ? otherSession : otherSession?.userId;
      if (
        ownerId === user.id &&
        (logoutAfterChange || otherToken !== token)
      ) {
        delete db.authTokens[otherToken];
      }
    }

    getStorage()?.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(accounts));
    saveDb(db);
    return json(200, { updated: true });
  }

  if (path === '/api/auth/forgot-password' && method === 'POST') {
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    if (!email) return error(422, 'Email không hợp lệ.');

    const user = db.users.find((item) => item.email.toLowerCase() === email);
    const result = { message: 'Nếu email tồn tại, hướng dẫn đặt lại mật khẩu sẽ được gửi.' };
    if (!user) return json(200, result);

    for (const [hash, record] of Object.entries(db.resetTokens || {})) {
      if (record.userId === user.id) delete db.resetTokens[hash];
    }
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    const resetToken = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
    const tokenHash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(resetToken));
    const tokenKey = Array.from(new Uint8Array(tokenHash), (byte) =>
      byte.toString(16).padStart(2, '0')
    ).join('');
    const expiresAt = Date.now() + 15 * 60 * 1000;
    db.resetTokens[tokenKey] = { userId: user.id, expiresAt };
    saveDb(db);

    return json(200, {
      ...result,
      resetToken,
      expiresAt,
      delivery: 'mock',
    });
  }

  if (path === '/api/auth/validate-reset-token' && method === 'POST') {
    const token = typeof body?.token === 'string' ? body.token : '';
    if (!token) return error(400, 'Token không hợp lệ hoặc đã hết hạn.');
    const tokenHash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
    const tokenKey = Array.from(new Uint8Array(tokenHash), (byte) =>
      byte.toString(16).padStart(2, '0')
    ).join('');
    const record = db.resetTokens[tokenKey];
    const userExists = record && db.users.some((user) => user.id === record.userId);
    if (!record || record.expiresAt <= Date.now() || !userExists) {
      if (record) delete db.resetTokens[tokenKey];
      saveDb(db);
      return error(400, 'Token không hợp lệ hoặc đã hết hạn.');
    }
    return json(200, { valid: true, expiresAt: record.expiresAt });
  }

  if (path === '/api/auth/reset-password' && method === 'POST') {
    const { token, newPassword } = body || {};
    if (typeof newPassword !== 'string' || newPassword.length < 6) {
      return error(422, 'Mật khẩu mới cần ít nhất 6 ký tự.');
    }
    if (typeof token !== 'string' || !token) {
      return error(400, 'Token không hợp lệ hoặc đã hết hạn.');
    }
    const tokenHash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
    const tokenKey = Array.from(new Uint8Array(tokenHash), (byte) =>
      byte.toString(16).padStart(2, '0')
    ).join('');
    const record = db.resetTokens[tokenKey];
    const user = record && db.users.find((item) => item.id === record.userId);
    if (!record || record.expiresAt <= Date.now() || !user) {
      if (record) delete db.resetTokens[tokenKey];
      saveDb(db);
      return error(400, 'Token không hợp lệ hoặc đã hết hạn.');
    }

    let accounts;
    try {
      accounts = JSON.parse(getStorage()?.getItem(STORAGE_KEYS.ACCOUNTS) || '[]');
    } catch {
      return error(500, 'Không đọc được dữ liệu tài khoản.');
    }
    if (!Array.isArray(accounts)) return error(500, 'Dữ liệu tài khoản không đúng định dạng.');

    const auth = await hashPassword(newPassword);
    user.auth = auth;
    delete user.password;
    for (const account of accounts) {
      if (account.id === user.id) account.auth = auth;
    }
    for (const [key, session] of Object.entries(db.resetTokens)) {
      if (session.userId === user.id) delete db.resetTokens[key];
    }
    for (const [key, session] of Object.entries(db.authTokens)) {
      const ownerId = typeof session === 'string' ? session : session?.userId;
      if (ownerId === user.id) delete db.authTokens[key];
    }

    getStorage()?.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(accounts));
    saveDb(db);
    return json(200, { updated: true });
  }

  /* ─── PRODUCTS ────────────────────────────────────────────────── */

  /* ─── HOMEPAGE ────────────────────────────────────────────────── */

  if (path === '/api/homepage' && method === 'GET') {
    const homepage = clone(originalHomepage);
    homepage.categories.items = homepage.categories.items.map((item) => {
      const productCount = db.products.filter(
        (product) => product?.category === item.category,
      ).length;
      return {
        ...item,
        productCount,
        badge: `${productCount} mẫu`,
      };
    });
    return json(200, homepage);
  }

  if (path === '/api/products/hot' && method === 'GET') {
    const candidates = db.products.map((product) => {
      const enriched = withInventoryStock(product);
      return {
        product: enriched,
        soldCount: enriched.soldCount,
        isBestseller: product.tags?.includes('bestseller') ? 1 : 0,
      };
    });
    candidates.sort(
      (a, b) =>
        b.soldCount - a.soldCount ||
        b.isBestseller - a.isBestseller ||
        (b.product.rating ?? 0) - (a.product.rating ?? 0) ||
        (b.product.reviews ?? 0) - (a.product.reviews ?? 0) ||
        String(a.product.name ?? '').localeCompare(String(b.product.name ?? ''), 'vi'),
    );
    const top = candidates[0];
    if (!top) return json(200, { product: null, soldCount: 0, rankingBasis: 'bestseller' });
    return json(200, {
      product: top.product,
      soldCount: top.soldCount,
      rankingBasis: top.soldCount > 0 ? 'sales' : 'bestseller',
    });
  }

  /* ─── NEWSLETTER ──────────────────────────────────────────────── */

  if (path === '/api/newsletter/subscriptions' && method === 'POST') {
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const rawSource = body?.source ?? 'homepage';
    const source = typeof rawSource === 'string' ? rawSource.trim().toLowerCase() : '';
    if (!email || email.length > 254 || !isEmail(email)) {
      return error(422, 'Địa chỉ email không hợp lệ.');
    }
    if (!['homepage', 'footer'].includes(source)) {
      return error(422, 'Nguồn đăng ký không hợp lệ.');
    }
    const existing = db.newsletterSubscribers.find(
      (subscriber) =>
        typeof subscriber?.email === 'string' &&
        subscriber.email.trim().toLowerCase() === email,
    );
    if (existing) {
      return json(200, {
        subscription: clone(existing),
        alreadySubscribed: true,
        promoCode: NEWSLETTER_PROMO_CODE,
      });
    }
    const subscription = {
      id: `newsletter-${crypto.randomUUID()}`,
      email,
      source,
      createdAt: new Date().toISOString(),
    };
    db.newsletterSubscribers.unshift(subscription);
    saveDb(db);
    return json(201, {
      subscription: clone(subscription),
      alreadySubscribed: false,
      promoCode: NEWSLETTER_PROMO_CODE,
    });
  }

  if (path === '/api/products' && method === 'GET') {
    let list = db.products.map(withInventoryStock);
    if (params.category) {
      list = list.filter((p) => p.category === params.category);
    }
    if (params.brandId) {
      list = list.filter((p) => p.brandId === params.brandId);
    }
    if (params.search) {
      const q = params.search.toLowerCase();
      list = list.filter((p) => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q));
    }
    if (params.tag) {
      list = list.filter((p) => p.tags?.includes(params.tag));
    }
    if (params._sort || params.sort) {
      const sortField = params._sort || params.sort || '';
      const dir = sortField.startsWith('-') ? -1 : 1;
      const field = sortField.replace(/^-/, '');
      list.sort((a, b) => {
        const va = a[field] ?? 0;
        const vb = b[field] ?? 0;
        return va < vb ? -dir : va > vb ? dir : 0;
      });
    }
    return json(200, list);
  }

  const productsByBrandMatch = path.match(/^\/api\/product\/([^/]+)$/);
  if (productsByBrandMatch && method === 'GET') {
    const brandId = productsByBrandMatch[1];
    return json(
      200,
      db.products.filter((product) => product.brandId === brandId).map(withInventoryStock),
    );
  }

  const prodMatch = path.match(/^\/api\/products\/(.+)$/);
  if (prodMatch && method === 'GET') {
    const product = findProduct(prodMatch[1]);
    if (!product) return error(404, 'Không tìm thấy sản phẩm.');
    return json(200, product);
  }

  if (path === '/api/products' && method === 'POST') {
    const newProduct = {
      ...clone(body || {}),
      id: body?.id || `product-${crypto.randomUUID()}`,
    };
    if (!isValidStockMap(newProduct.stockBySize, newProduct.sizes)) {
      return error(422, 'Tồn kho theo size phải là số nguyên không âm và chỉ gồm các size của sản phẩm.');
    }
    if (!isValidProduct(newProduct)) {
      return error(422, 'Sản phẩm cần có id, SKU, tên, brandId, category, giá, tags, sizes và colors hợp lệ.');
    }
    if (!db.brands.some((brand) => brand.id === newProduct.brandId)) {
      return error(422, 'Thương hiệu không tồn tại.');
    }
    if (!isUniqueProduct(newProduct)) {
      return error(409, 'ID hoặc SKU sản phẩm đã tồn tại.');
    }
    const storedProduct = clone(newProduct);
    delete storedProduct.stockBySize;
    db.products.push(storedProduct);
    ensureProductInventory(storedProduct, newProduct.stockBySize);
    saveDb(db);
    return json(201, withInventoryStock(storedProduct));
  }

  if (prodMatch && method === 'PUT') {
    const idx = db.products.findIndex((x) => x.id === prodMatch[1]);
    if (idx < 0) return error(404, 'Không tìm thấy sản phẩm.');
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return error(422, 'Dữ liệu sản phẩm không hợp lệ.');
    }
    const hasStockOverride = Object.hasOwn(body, 'stockBySize');
    const updatedProduct = { ...db.products[idx], ...clone(body), id: prodMatch[1] };
    if (hasStockOverride && !isValidStockMap(updatedProduct.stockBySize, updatedProduct.sizes)) {
      return error(422, 'Tồn kho theo size phải là số nguyên không âm và chỉ gồm các size của sản phẩm.');
    }
    if (isPlainObject(updatedProduct.stockBySize) && Array.isArray(updatedProduct.sizes)) {
      const validSizeKeys = new Set(updatedProduct.sizes.map(String));
      updatedProduct.stockBySize = Object.fromEntries(
        Object.entries(updatedProduct.stockBySize).filter(([size]) => validSizeKeys.has(size)),
      );
    }
    if (!isValidProduct(updatedProduct)) {
      return error(422, 'Dữ liệu sản phẩm không hợp lệ.');
    }
    if (!db.brands.some((brand) => brand.id === updatedProduct.brandId)) {
      return error(422, 'Thương hiệu không tồn tại.');
    }
    if (!isUniqueProduct(updatedProduct, prodMatch[1])) {
      return error(409, 'SKU sản phẩm đã tồn tại.');
    }
    db.products[idx] = updatedProduct;
    ensureProductInventory(updatedProduct, hasStockOverride ? body.stockBySize : null);
    saveDb(db);
    return json(200, withInventoryStock(db.products[idx]));
  }

  if (prodMatch && method === 'PATCH') {
    const idx = db.products.findIndex((x) => x.id === prodMatch[1]);
    if (idx < 0) return error(404, 'Không tìm thấy sản phẩm.');
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return error(422, 'Dữ liệu sản phẩm không hợp lệ.');
    }
    const hasStockOverride = Object.hasOwn(body, 'stockBySize');
    const updatedProduct = { ...db.products[idx], ...clone(body) };
    if (hasStockOverride && !isValidStockMap(updatedProduct.stockBySize, updatedProduct.sizes)) {
      return error(422, 'Tồn kho theo size phải là số nguyên không âm và chỉ gồm các size của sản phẩm.');
    }
    if (isPlainObject(updatedProduct.stockBySize) && Array.isArray(updatedProduct.sizes)) {
      const validSizeKeys = new Set(updatedProduct.sizes.map(String));
      updatedProduct.stockBySize = Object.fromEntries(
        Object.entries(updatedProduct.stockBySize).filter(([size]) => validSizeKeys.has(size)),
      );
    }
    if (!isValidProduct(updatedProduct)) {
      return error(422, 'Dữ liệu sản phẩm không hợp lệ.');
    }
    if (!db.brands.some((brand) => brand.id === updatedProduct.brandId)) {
      return error(422, 'Thương hiệu không tồn tại.');
    }
    if (!isUniqueProduct(updatedProduct, prodMatch[1])) {
      return error(409, 'SKU sản phẩm đã tồn tại.');
    }
    db.products[idx] = updatedProduct;
    ensureProductInventory(updatedProduct, hasStockOverride ? body.stockBySize : null);
    saveDb(db);
    return json(200, withInventoryStock(db.products[idx]));
  }

  if (prodMatch && method === 'DELETE') {
    const idx = db.products.findIndex((x) => x.id === prodMatch[1]);
    if (idx < 0) return error(404, 'Không tìm thấy sản phẩm.');
    const removed = db.products.splice(idx, 1)[0];
    saveDb(db);
    return json(200, { deleted: true, id: removed.id });
  }

  /* ─── BRANDS ──────────────────────────────────────────────────── */

  if (path === '/api/brands' && method === 'GET') {
    return json(200, clone(db.brands));
  }

  if (path === '/api/brands' && method === 'POST') {
    const { id, name } = body || {};
    if (
      typeof id !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(id.trim()) ||
      typeof name !== 'string' || !name.trim()
    ) {
      return error(422, 'ID dạng slug và tên thương hiệu là bắt buộc.');
    }
    if (db.brands.some((brand) => brand.id === id.trim())) {
      return error(409, 'ID thương hiệu đã tồn tại.');
    }
    const newBrand = { id: id.trim(), name: name.trim() };
    db.brands.push(newBrand);
    saveDb(db);
    return json(201, clone(newBrand));
  }

  const brandMatch = path.match(/^\/api\/brands\/([^/]+)$/);
  if (brandMatch && ['PUT', 'PATCH', 'DELETE'].includes(method)) {
    let brandId;
    try {
      brandId = decodeURIComponent(brandMatch[1]);
    } catch {
      return error(400, 'ID thương hiệu không hợp lệ.');
    }
    const index = db.brands.findIndex((brand) => brand.id === brandId);
    if (index < 0) return error(404, 'Không tìm thấy thương hiệu.');

    if (method === 'DELETE') {
      if (db.products.some((product) => product.brandId === brandId)) {
        return error(409, 'Không thể xóa thương hiệu đang được sản phẩm sử dụng.');
      }
      db.brands.splice(index, 1);
      saveDb(db);
      return json(200, { deleted: true, id: brandId });
    }

    const name = body?.name;
    if (typeof name !== 'string' || !name.trim()) {
      return error(422, 'Tên thương hiệu là bắt buộc.');
    }
    db.brands[index] = { ...db.brands[index], name: name.trim() };
    saveDb(db);
    return json(200, clone(db.brands[index]));
  }

  /* ─── CART ─────────────────────────────────────────────────────── */

  const cartItemMatch = path.match(/^\/api\/cart\/items\/([^/]+)$/);
  const cartPath =
    path === '/api/cart' ||
    path === '/api/cart/items' ||
    path === '/api/cart/coupon' ||
    Boolean(cartItemMatch);
  if (cartPath) {
    const { userId, response: authError } = getAuthenticatedOwner();
    if (authError) return authError;
    const cartResult = getCartForOwner(userId);
    if (cartResult.response) return cartResult.response;
    const cart = cartResult.cart;

    if (path === '/api/cart' && method === 'GET') {
      return json(200, clone(cart));
    }

    if (path === '/api/cart' && method === 'DELETE') {
      cart.items = [];
      cart.coupon = null;
      saveDb(db);
      return json(200, clone(cart));
    }

    if (path === '/api/cart/items' && method === 'POST') {
      const productId = body?.productId;
      const product = db.products.find((entry) => entry.id === productId);
      const size = Number(body?.size);
      const quantity = body?.quantity ?? 1;
      if (typeof productId !== 'string' || !productId.trim()) {
        return error(422, 'Thiếu productId.');
      }
      if (!product) return error(404, 'Sản phẩm không tồn tại.');
      if (!Number.isFinite(size) || !product.sizes?.includes(size)) {
        return error(422, 'Kích cỡ không hợp lệ cho sản phẩm.');
      }
      if (!Number.isInteger(quantity) || quantity <= 0) {
        return error(422, 'Số lượng phải là số nguyên dương.');
      }

      const requestedColorway = normalizeCartColorway(body.colorway ?? body.color);
      const colorway =
        requestedColorway ?? product.colorways?.[0]?.name ?? null;
      const selectedColorway = product.colorways?.find((entry) => entry.name === colorway);
      if (requestedColorway && product.colorways?.length && !selectedColorway) {
        return error(422, 'Phối màu không hợp lệ cho sản phẩm.');
      }
      const available = getInventoryStock(product, size);
      const inCartQuantity = cart.items.reduce(
        (sum, item) => sum + (item.id === productId && item.size === size ? item.quantity : 0),
        0,
      );
      const remaining = available - inCartQuantity;
      if (remaining <= 0) {
        return error(409, `Bạn đã chọn tối đa ${available} đôi size ${size} hiện có trong kho.`, {
          available,
        });
      }

      const added = Math.min(quantity, remaining);
      const existing = cart.items.find(
        (item) =>
          item.id === productId &&
          item.size === size &&
          (item.colorway ?? null) === colorway,
      );
      if (existing) {
        existing.quantity += added;
        existing.unavailable = false;
      } else {
        cart.items.push({
          lineId: `cart-${crypto.randomUUID()}`,
          id: product.id,
          name: product.name,
          price: product.price,
          image: selectedColorway?.image || product.image || '',
          size,
          ...(colorway ? { colorway } : {}),
          quantity: added,
          unavailable: false,
        });
      }
      const couponResult =
        typeof cart.coupon?.code === 'string'
          ? validateCouponForOwner(cart.coupon.code, calculateTotal(cart.items), userId)
          : { ok: false };
      cart.coupon = couponResult.ok ? couponResult.coupon : null;
      saveDb(db);
      return json(200, {
        cart: clone(cart),
        added,
        available,
        capped: added < quantity,
      });
    }

    if (cartItemMatch && method === 'PATCH') {
      let lineId;
      try {
        lineId = decodeURIComponent(cartItemMatch[1]);
      } catch {
        return error(400, 'ID sản phẩm trong giỏ không hợp lệ.');
      }
      const item = cart.items.find((entry) => entry.lineId === lineId);
      if (!item) return error(404, 'Không tìm thấy sản phẩm trong giỏ.');
      const quantity = body?.quantity;
      if (!Number.isInteger(quantity) || quantity <= 0) {
        return error(422, 'Số lượng phải là số nguyên dương.');
      }
      const product = db.products.find((entry) => entry.id === item.id);
      if (!product) {
        if (quantity > item.quantity) {
          return error(409, 'Sản phẩm không còn kinh doanh; chỉ có thể giảm số lượng hoặc xóa.');
        }
      } else {
        const available = getInventoryStock(product, item.size);
        const otherQuantity = cart.items.reduce(
          (sum, entry) =>
            sum +
            (entry.lineId !== lineId && entry.id === item.id && entry.size === item.size
              ? entry.quantity
              : 0),
          0,
        );
        if (quantity + otherQuantity > available) {
          return error(409, `Chỉ còn ${Math.max(0, available - otherQuantity)} đôi size ${item.size} trong kho.`, {
            available,
          });
        }
      }
      item.quantity = quantity;
      const couponResult =
        typeof cart.coupon?.code === 'string'
          ? validateCouponForOwner(cart.coupon.code, calculateTotal(cart.items), userId)
          : { ok: false };
      cart.coupon = couponResult.ok ? couponResult.coupon : null;
      saveDb(db);
      return json(200, clone(cart));
    }

    if (cartItemMatch && method === 'DELETE') {
      let lineId;
      try {
        lineId = decodeURIComponent(cartItemMatch[1]);
      } catch {
        return error(400, 'ID sản phẩm trong giỏ không hợp lệ.');
      }
      const index = cart.items.findIndex((item) => item.lineId === lineId);
      if (index < 0) return error(404, 'Không tìm thấy sản phẩm trong giỏ.');
      cart.items.splice(index, 1);
      const couponResult =
        typeof cart.coupon?.code === 'string'
          ? validateCouponForOwner(cart.coupon.code, calculateTotal(cart.items), userId)
          : { ok: false };
      cart.coupon = couponResult.ok ? couponResult.coupon : null;
      saveDb(db);
      return json(200, clone(cart));
    }

    if (path === '/api/cart/coupon' && method === 'POST') {
      const result = validateCouponForOwner(body?.code, calculateTotal(cart.items), userId);
      if (!result.ok) return error(422, result.error);
      cart.coupon = result.coupon;
      saveDb(db);
      return json(200, clone(cart));
    }

    if (path === '/api/cart/coupon' && method === 'DELETE') {
      cart.coupon = null;
      saveDb(db);
      return json(200, clone(cart));
    }

    return error(405, 'Method không được hỗ trợ cho giỏ hàng.');
  }

  /* ─── CHECKOUT & INVENTORY RESERVATIONS ───────────────────────── */

  if (path === '/api/checkout/quote' && method === 'GET') {
    const { userId, response: authError } = getAuthenticatedOwner();
    if (authError) return authError;
    const result = buildCheckoutQuote(userId, params.shippingId || 'standard');
    if (result.response) return result.response;
    return json(200, result.quote);
  }

  /* ─── INVENTORY MANAGEMENT ───────────────────────────────────── */

  if (path === '/api/inventory' && method === 'GET') {
    const productFilter = typeof params.productId === 'string' ? params.productId : '';
    const sizeFilter = params.size !== undefined ? Number(params.size) : null;
    if (productFilter && !db.products.some((product) => product.id === productFilter)) {
      return error(404, 'Không tìm thấy sản phẩm.');
    }
    const entries = [];
    for (const product of db.products) {
      if (productFilter && product.id !== productFilter) continue;
      for (const size of product.sizes || []) {
        if (sizeFilter !== null && size !== sizeFilter) continue;
        entries.push({
          productId: product.id,
          size,
          stock: getInventoryStock(product, size),
        });
      }
    }
    return json(200, entries);
  }

  if (path === '/api/inventory/adjustments' && method === 'POST') {
    if (!isPlainObject(body)) {
      return error(422, 'Dữ liệu điều chỉnh tồn kho không hợp lệ.');
    }
    const productId = typeof body.productId === 'string' ? body.productId.trim() : '';
    if (!productId) return error(422, 'Thiếu productId.');
    const product = db.products.find((entry) => entry.id === productId);
    if (!product) return error(404, 'Sản phẩm không tồn tại.');
    const size = Number(body.size);
    if (
      body.size === null ||
      body.size === '' ||
      !Number.isFinite(size) ||
      !product.sizes?.includes(size)
    ) {
      return error(422, 'Kích cỡ không hợp lệ cho sản phẩm.');
    }
    if (!Number.isInteger(body.delta) || body.delta === 0) {
      return error(422, 'Mức điều chỉnh phải là số nguyên khác 0.');
    }
    const previousStock = getInventoryStock(product, size);
    const stock = previousStock + body.delta;
    if (stock < 0) {
      return error(409, `Không thể giảm quá tồn kho hiện có (${previousStock}).`, {
        available: previousStock,
      });
    }
    setInventoryStock(db, product.id, size, stock);
    const adjustment = {
      id: `inventory-adjustment-${crypto.randomUUID()}`,
      productId: product.id,
      size,
      delta: body.delta,
      previousStock,
      stock,
      reason: typeof body.reason === 'string' ? body.reason.trim() : '',
      createdAt: new Date().toISOString(),
    };
    db.inventoryAdjustments.unshift(adjustment);
    saveDb(db);
    return json(200, {
      productId: product.id,
      size,
      previousStock,
      delta: body.delta,
      stock,
      stockBySize: withInventoryStock(product).stockBySize,
      adjustment,
    });
  }

  const inventoryProductMatch = path.match(/^\/api\/inventory\/([^/]+)$/);
  if (inventoryProductMatch && method === 'GET') {
    let productId;
    try {
      productId = decodeURIComponent(inventoryProductMatch[1]);
    } catch {
      return error(400, 'ID sản phẩm không hợp lệ.');
    }
    const product = db.products.find((entry) => entry.id === productId);
    if (!product) return error(404, 'Không tìm thấy sản phẩm.');
    return json(200, {
      productId: product.id,
      stockBySize: withInventoryStock(product).stockBySize,
    });
  }

  const inventoryItemMatch = path.match(/^\/api\/inventory\/([^/]+)\/([^/]+)$/);
  if (inventoryItemMatch && ['PATCH', 'PUT'].includes(method)) {
    if (!isPlainObject(body)) {
      return error(422, 'Dữ liệu điều chỉnh tồn kho không hợp lệ.');
    }
    let productId;
    try {
      productId = decodeURIComponent(inventoryItemMatch[1]);
    } catch {
      return error(400, 'ID sản phẩm không hợp lệ.');
    }
    const product = db.products.find((entry) => entry.id === productId);
    if (!product) return error(404, 'Sản phẩm không tồn tại.');
    const size = Number(decodeURIComponent(inventoryItemMatch[2]));
    if (!Number.isFinite(size) || !product.sizes?.includes(size)) {
      return error(422, 'Kích cỡ không hợp lệ cho sản phẩm.');
    }
    const previousStock = getInventoryStock(product, size);
    let nextStock;
    if (Object.hasOwn(body, 'delta')) {
      if (!Number.isInteger(body.delta) || body.delta === 0) {
        return error(422, 'Mức điều chỉnh phải là số nguyên khác 0.');
      }
      nextStock = previousStock + body.delta;
      if (nextStock < 0) {
        return error(409, `Không thể giảm quá tồn kho hiện có (${previousStock}).`, {
          available: previousStock,
        });
      }
    } else if (Object.hasOwn(body, 'stock')) {
      if (!isNonNegativeInteger(body.stock)) {
        return error(422, 'Tồn kho phải là số nguyên không âm.');
      }
      nextStock = body.stock;
    } else {
      return error(422, 'Cần cung cấp delta hoặc stock để điều chỉnh tồn kho.');
    }
    const delta = nextStock - previousStock;
    setInventoryStock(db, product.id, size, nextStock);
    const adjustment = {
      id: `inventory-adjustment-${crypto.randomUUID()}`,
      productId: product.id,
      size,
      delta,
      previousStock,
      stock: nextStock,
      reason: typeof body.reason === 'string' ? body.reason.trim() : '',
      createdAt: new Date().toISOString(),
    };
    db.inventoryAdjustments.unshift(adjustment);
    saveDb(db);
    return json(200, {
      productId: product.id,
      size,
      previousStock,
      delta,
      stock: nextStock,
      stockBySize: withInventoryStock(product).stockBySize,
      adjustment,
    });
  }

  if (path === '/api/inventory/reservations' && method === 'POST') {
    const { userId, response: authError } = getAuthenticatedOwner();
    if (authError) return authError;
    const idempotencyKey = headers?.['idempotency-key'];
    if (
      typeof idempotencyKey !== 'string' ||
      !idempotencyKey.trim() ||
      idempotencyKey.length > 128
    ) {
      return error(422, 'Thiếu Idempotency-Key hợp lệ cho yêu cầu giữ hàng.');
    }

    const requestKey = `${userId}:${idempotencyKey}`;
    const previousRequest = db.reservationRequests[requestKey];
    if (previousRequest) {
      const previousReservation = db.reservations.find(
        (reservation) => reservation.id === previousRequest.reservationId,
      );
      if (previousRequest.fingerprint !== body?.quoteFingerprint) {
        return error(409, 'Giỏ hàng đã thay đổi sau khi giữ hàng.');
      }
      if (previousReservation?.status === 'reserved') {
        return json(200, {
          reservationId: previousReservation.id,
          expiresAt: previousReservation.expiresAt,
          quote: previousReservation.quote,
        });
      }
      if (previousReservation?.status === 'consumed') {
        return json(200, {
          reservationId: previousReservation.id,
          expiresAt: previousReservation.expiresAt,
          orderId: previousReservation.orderId,
          quote: previousReservation.quote,
          completed: true,
        });
      }
      delete db.reservationRequests[requestKey];
    }

    const result = buildCheckoutQuote(userId, body?.shippingId || 'standard');
    if (result.response) return result.response;
    const quote = result.quote;
    if (body?.quoteFingerprint !== quote.fingerprint) {
      return error(409, 'Giá hoặc tồn kho đã thay đổi. Vui lòng kiểm tra lại đơn hàng.');
    }

    const now = Date.now();
    const reservation = {
      id: `reservation-${crypto.randomUUID()}`,
      userId,
      items: quote.items,
      quote,
      status: 'reserved',
      createdAt: new Date(now).toISOString(),
      expiresAt: now + RESERVATION_TTL_MS,
    };
    const requirements = new Map();
    for (const item of quote.items) {
      const key = inventoryKey(item.id, item.size);
      requirements.set(key, (requirements.get(key) ?? 0) + item.quantity);
    }
    for (const [key, quantity] of requirements) {
      const productId = key.slice(0, key.lastIndexOf(':'));
      const size = Number(key.slice(key.lastIndexOf(':') + 1));
      const current = isNonNegativeInteger(db.inventory[key]) ? db.inventory[key] : 0;
      setInventoryStock(db, productId, size, Math.max(0, current - quantity));
    }
    db.reservations.unshift(reservation);
    db.reservationRequests[requestKey] = {
      reservationId: reservation.id,
      fingerprint: quote.fingerprint,
    };
    saveDb(db);
    return json(201, {
      reservationId: reservation.id,
      expiresAt: reservation.expiresAt,
      quote,
    });
  }

  /* ─── ORDERS ───────────────────────────────────────────────────── */

  if (path === '/api/orders' && method === 'GET') {
    const auth = getAuthenticatedOwner();
    if (auth.response) return auth.response;
    const list = db.orders.filter((order) => order.userId === auth.userId);
    return json(200, clone(list));
  }

  if (path === '/api/orders' && method === 'POST') {
    const auth = getAuthenticatedOwner();
    if (auth.response) return auth.response;
    const userId = auth.userId;
    const idempotencyKey = headers?.['idempotency-key'];
    if (
      typeof idempotencyKey !== 'string' ||
      !idempotencyKey.trim() ||
      idempotencyKey.length > 128
    ) {
      return error(422, 'Thiếu Idempotency-Key hợp lệ cho đơn hàng.');
    }
    if (body?.userId && body.userId !== userId) {
      return error(403, 'Không thể tạo đơn hàng cho tài khoản khác.');
    }
    const customer = body?.customer;
    if (
      !customer ||
      !isNotEmpty(customer.name) ||
      typeof customer.phone !== 'string' ||
      !isPhone(customer.phone) ||
      typeof customer.email !== 'string' ||
      !isEmail(customer.email) ||
      !isNotEmpty(customer.address)
    ) {
      return error(422, 'Thông tin người nhận không hợp lệ.');
    }
    const paymentMethod = getPaymentMethod(body?.payment?.id);
    if (!paymentMethod) return error(422, 'Phương thức thanh toán không hợp lệ.');
    const isOnlinePayment = isOnlinePaymentMethod(paymentMethod.id);
    if (
      isOnlinePayment &&
      body.payment.simulatedResult !== undefined &&
      !['success', 'failed', 'pending'].includes(body.payment.simulatedResult)
    ) {
      return error(422, 'Kết quả thanh toán không hợp lệ.');
    }
    if (typeof body?.reservationId !== 'string' || !body.reservationId) {
      return error(422, 'Thiếu mã giữ hàng cho checkout.');
    }

    const idempotencyRecordKey = `${userId}:${idempotencyKey}`;
    const requestFingerprint = JSON.stringify({
      reservationId: body.reservationId,
      shippingId: body.shippingId ?? null,
      customer: {
        name: customer.name.trim(),
        phone: customer.phone,
        email: customer.email.trim().toLowerCase(),
        address: customer.address.trim(),
      },
      paymentId: paymentMethod.id,
      simulatedPaymentResult: isOnlinePayment ? body.payment.simulatedResult ?? null : null,
    });
    const previousRequest = db.orderIdempotency[idempotencyRecordKey];
    if (previousRequest) {
      if (previousRequest.fingerprint !== requestFingerprint) {
        return error(409, 'Idempotency-Key này đã được dùng cho nội dung đơn hàng khác.');
      }
      const previousOrder = db.orders.find((order) => order.id === previousRequest.orderId);
      if (previousOrder) return json(200, clone(previousOrder));
      return error(500, 'Không tìm thấy đơn hàng đã ghi nhận cho yêu cầu này.');
    }

    const reservation = db.reservations.find((entry) => entry.id === body.reservationId);
    if (!reservation || reservation.userId !== userId) {
      return error(404, 'Không tìm thấy lượt giữ hàng.');
    }
    if (reservation.status !== 'reserved') {
      return error(409, 'Lượt giữ hàng không còn hiệu lực.');
    }
    if (reservation.expiresAt <= Date.now()) {
      releaseReservation(db, reservation, 'expired');
      saveDb(db);
      return error(410, 'Thời gian giữ hàng đã hết hạn. Vui lòng kiểm tra lại tồn kho.');
    }

    const quote = reservation.quote;
    if (body.shippingId && body.shippingId !== quote.shipping.id) {
      return error(409, 'Phương thức vận chuyển đã thay đổi sau khi giữ hàng.');
    }
    const now = new Date().toISOString();
    const paymentStatus = paymentMethod.id === PAYMENT_METHOD_IDS.COD
      ? PAYMENT_STATUS.DUE_ON_DELIVERY
      : resolveOnlinePaymentStatus(body.payment.simulatedResult);
    const transactionId = isOnlinePayment ? createMockTxnId(paymentMethod.shortName.toUpperCase()) : null;
    const paymentAttempts = isOnlinePayment
      ? [{
          id: createMockTxnId('ATT'),
          method: paymentMethod.id,
          methodName: paymentMethod.name,
          amount: quote.total,
          status: paymentStatus,
          transactionId,
          createdAt: now,
        }]
      : [];
    const newOrder = {
      id: `order-${Date.now()}-${++mockOrderSeq}`,
      userId,
      customer: {
        name: customer.name.trim(),
        phone: customer.phone,
        email: customer.email.trim().toLowerCase(),
        address: customer.address.trim(),
      },
      items: reservation.items.map(
        ({ lineId: _lineId, unavailable: _unavailable, ...item }) => item,
      ),
      subtotal: quote.subtotal,
      discount: clone(quote.discount),
      shipping: clone(quote.shipping),
      payment: {
        id: paymentMethod.id,
        name: paymentMethod.name,
        simulated: true,
        status: paymentStatus,
        ...(transactionId ? { transactionId } : {}),
        ...(paymentStatus === PAYMENT_STATUS.PAID ? { paidAt: now } : {}),
        ...(paymentAttempts.length > 0 ? { attempts: paymentAttempts } : {}),
      },
      total: quote.total,
      reservationId: reservation.id,
      createdAt: now,
      status: 'pending',
    };

    db.orders.unshift(newOrder);
    reservation.status = 'consumed';
    reservation.orderId = newOrder.id;
    if (newOrder.discount.code) {
      db.couponRedemptions.push({
        couponCode: newOrder.discount.code,
        userId,
        orderId: newOrder.id,
        redeemedAt: now,
      });
    }
    db.orderIdempotency[idempotencyRecordKey] = {
      fingerprint: requestFingerprint,
      orderId: newOrder.id,
    };
    db.carts[userId] = { items: [], coupon: null };
    const paymentFailed = newOrder.payment.status === PAYMENT_STATUS.FAILED;
    const paymentPending = newOrder.payment.status === PAYMENT_STATUS.PENDING;
    createNotification(db, userId, {
      title: paymentFailed
        ? 'Thanh toán thất bại'
        : paymentPending
          ? 'Đơn hàng chờ thanh toán'
          : 'Đặt hàng thành công',
      message: paymentFailed
        ? `Đơn ${newOrder.id} đã được tạo nhưng thanh toán chưa thành công.`
        : paymentPending
          ? `Đơn ${newOrder.id} đã được tạo và đang chờ hoàn tất thanh toán online.`
          : `Đơn ${newOrder.id} đã được tạo và đang chờ xác nhận.`,
      link: `/orders/${encodeURIComponent(newOrder.id)}`,
      type: 'order',
    });
    saveDb(db);
    return json(201, clone(newOrder));
  }

  const orderMatch = path.match(/^\/api\/orders\/([^/]+)$/);
  if (orderMatch && method === 'GET') {
    const auth = getAuthenticatedOwner();
    if (auth.response) return auth.response;
    const order = db.orders.find(
      (o) => o.id === orderMatch[1] && o.userId === auth.userId,
    );
    if (!order) return error(404, 'Không tìm thấy đơn hàng.');
    return json(200, clone(order));
  }

  const orderStatusMatch = path.match(/^\/api\/orders\/([^/]+)\/status$/);
  if (orderStatusMatch && method === 'PATCH') {
    const auth = getAuthenticatedOwner();
    if (auth.response) return auth.response;
    const { userId } = auth;
    const order = db.orders.find(
      (o) => o.id === orderStatusMatch[1] && o.userId === userId,
    );
    if (!order) return error(404, 'Không tìm thấy đơn hàng.');
    const nextStatus = body?.status;
    const currentStatus = order.status ?? 'pending';
    const isCancellation =
      nextStatus === ORDER_STATUS.CANCELLED && currentStatus === ORDER_STATUS.PENDING;
    const isDevelopmentTransition =
      import.meta.env.DEV &&
      body?.developmentTransition === true &&
      nextStatus === getNextOrderStatus(order);
    if (!isCancellation && !isDevelopmentTransition) {
      return error(422, 'Trạng thái hiện tại không cho phép thao tác này.');
    }
    order.status = nextStatus;
    let simulatedRefunded = false;
    if (isCancellation) {
      order.cancelledAt = new Date().toISOString();
      if (order.payment?.status === PAYMENT_STATUS.PAID) {
        const refundTxnId = createMockTxnId('REF');
        order.payment.status = PAYMENT_STATUS.REFUNDED;
        order.payment.refundedAt = order.cancelledAt;
        order.payment.refundTransactionId = refundTxnId;
        order.payment.attempts = [
          ...(Array.isArray(order.payment.attempts) ? order.payment.attempts : []),
          {
            id: createMockTxnId('ATT'),
            method: order.payment.id,
            methodName: order.payment.name,
            amount: order.total,
            status: PAYMENT_STATUS.REFUNDED,
            transactionId: refundTxnId,
            createdAt: order.cancelledAt,
          },
        ];
        simulatedRefunded = true;
      }
      const reservation = db.reservations.find((entry) => entry.id === order.reservationId);
      if (reservation?.status === 'consumed') {
        for (const item of reservation.items) {
          const key = inventoryKey(item.id, item.size);
          const current = db.inventory[key];
          setInventoryStock(
            db,
            item.id,
            item.size,
            (isNonNegativeInteger(current) ? current : 0) + item.quantity,
          );
        }
        reservation.status = 'released';
        reservation.releasedAt = order.cancelledAt;
      } else if (!order.reservationId) {
        for (const item of order.items || []) {
          const key = inventoryKey(item.id, item.size);
          const current = db.inventory[key];
          setInventoryStock(
            db,
            item.id,
            item.size,
            (isNonNegativeInteger(current) ? current : 0) + item.quantity,
          );
        }
      }
    } else {
      order.statusUpdatedAt = new Date().toISOString();
      createNotification(db, userId, {
        title: 'Cập nhật đơn hàng',
        message: `Đơn ${order.id} đã chuyển sang "${ORDER_STATUS_LABELS[nextStatus] ?? nextStatus}".`,
        link: `/orders/${encodeURIComponent(order.id)}`,
        type: 'order',
      });
    }
    if (isCancellation) {
      createNotification(db, userId, {
        title: 'Đơn hàng đã hủy',
        message: simulatedRefunded
          ? `Đơn ${order.id} đã được hủy. Khoản thanh toán đã được hoàn tiền.`
          : `Đơn ${order.id} đã được hủy.`,
        link: `/orders/${encodeURIComponent(order.id)}`,
        type: 'order',
      });
    }
    saveDb(db);
    return json(200, clone(order));
  }

  const orderPaymentsMatch = path.match(/^\/api\/orders\/([^/]+)\/payments$/);
  if (orderPaymentsMatch && method === 'POST') {
    const auth = getAuthenticatedOwner();
    if (auth.response) return auth.response;
    const { userId } = auth;
    const order = db.orders.find(
      (entry) => entry.id === orderPaymentsMatch[1] && entry.userId === userId,
    );
    if (!order) return error(404, 'Không tìm thấy đơn hàng.');
    if (order.status === ORDER_STATUS.CANCELLED) {
      return error(409, 'Không thể thanh toán đơn hàng đã hủy.');
    }
    if (!order.payment || !isOnlinePaymentMethod(order.payment.id)) {
      return error(422, 'Đơn hàng này không dùng phương thức thanh toán online.');
    }
    if (
      order.payment.status !== PAYMENT_STATUS.FAILED &&
      order.payment.status !== PAYMENT_STATUS.PENDING
    ) {
      return error(409, 'Đơn hàng này không ở trạng thái chờ hoặc thất bại thanh toán.');
    }
    const targetMethodId = body?.methodId ?? order.payment.id;
    const targetMethod = getPaymentMethod(targetMethodId);
    if (!targetMethod || !targetMethod.online) {
      return error(422, 'Phương thức thanh toán online không hợp lệ.');
    }
    if (!['success', 'failed'].includes(body?.simulatedResult)) {
      return error(422, 'Kết quả thanh toán không hợp lệ.');
    }

    const now = new Date().toISOString();
    const nextPaymentStatus = resolveOnlinePaymentStatus(body.simulatedResult);
    const transactionId = createMockTxnId(targetMethod.shortName.toUpperCase());
    const attempt = {
      id: createMockTxnId('ATT'),
      method: targetMethod.id,
      methodName: targetMethod.name,
      amount: order.total,
      status: nextPaymentStatus,
      transactionId,
      createdAt: now,
    };
    order.payment = {
      ...order.payment,
      id: targetMethod.id,
      name: targetMethod.name,
      simulated: true,
      status: nextPaymentStatus,
      transactionId,
      updatedAt: now,
      ...(nextPaymentStatus === PAYMENT_STATUS.PAID ? { paidAt: now } : {}),
      attempts: [
        attempt,
        ...(Array.isArray(order.payment.attempts) ? order.payment.attempts : []),
      ],
    };
    createNotification(db, userId, {
      title: nextPaymentStatus === PAYMENT_STATUS.PAID
        ? 'Thanh toán thành công'
        : 'Thanh toán thất bại',
      message: nextPaymentStatus === PAYMENT_STATUS.PAID
        ? `Đơn ${order.id} đã thanh toán thành công qua ${targetMethod.shortName} (mã GD ${transactionId}).`
        : `Thanh toán lại cho đơn ${order.id} không thành công. Bạn có thể thử lại.`,
      link: `/orders/${encodeURIComponent(order.id)}`,
      type: 'order',
    });
    saveDb(db);
    return json(200, clone(order));
  }

  const returnRequestMatch = path.match(/^\/api\/orders\/([^/]+)\/return-request$/);
  if (returnRequestMatch && method === 'POST') {
    const auth = getAuthenticatedOwner();
    if (auth.response) return auth.response;
    const order = db.orders.find(
      (entry) => entry.id === returnRequestMatch[1] && entry.userId === auth.userId,
    );
    if (!order) return error(404, 'Không tìm thấy đơn hàng.');
    if (order.status !== 'delivered') {
      return error(422, 'Chỉ có thể gửi yêu cầu trả hàng sau khi đơn đã giao.');
    }
    if (order.returnRequest) {
      return error(409, 'Đơn hàng đã có yêu cầu trả hàng.');
    }
    const reason = typeof body?.reason === 'string' ? body.reason.trim() : '';
    if (!reason || reason.length > 500) {
      return error(422, 'Lý do trả hàng là bắt buộc và tối đa 500 ký tự.');
    }
    order.returnRequest = {
      status: 'pending_review',
      reason,
      requestedAt: new Date().toISOString(),
    };
    createNotification(db, auth.userId, {
      title: 'Đã gửi yêu cầu trả hàng',
      message: `Yêu cầu trả hàng cho đơn ${order.id} đang chờ duyệt.`,
      link: `/orders/${encodeURIComponent(order.id)}`,
      type: 'order',
    });
    saveDb(db);
    return json(201, clone(order));
  }

  /* ─── REVIEWS ─────────────────────────────────────────────────── */

  if (path === '/api/reviews' && method === 'GET') {
    let list = clone(db.reviews);
    if (params.productId) {
      list = list.filter((r) => r.productId === params.productId);
    }
    return json(200, list);
  }

  if (path === '/api/reviews' && method === 'POST') {
    const auth = getAuthenticatedOwner();
    if (auth.response) return auth.response;

    const productId = typeof body?.productId === 'string' ? body.productId.trim() : '';
    const comment = typeof body?.comment === 'string' ? body.comment.trim() : '';
    if (!productId || !comment) {
      return error(422, 'Thiếu productId, rating hoặc nội dung nhận xét.');
    }
    if (comment.length > 1000) {
      return error(422, 'Nội dung nhận xét không được vượt quá 1000 ký tự.');
    }
    if (!Number.isInteger(body.rating) || body.rating < 1 || body.rating > 5) {
      return error(422, 'Điểm đánh giá phải là số nguyên từ 1 đến 5.');
    }
    if (!db.products.some((product) => product.id === productId)) {
      return error(404, 'Không tìm thấy sản phẩm.');
    }
    const hasDeliveredPurchase = db.orders.some((order) =>
      order.userId === auth.userId &&
      order.status === 'delivered' &&
      Array.isArray(order.items) &&
      order.items.some((item) => item.id === productId)
    );
    if (!hasDeliveredPurchase) {
      return error(403, 'Bạn cần có đơn hàng đã giao sản phẩm này mới có thể đánh giá.');
    }
    const user = db.users.find((entry) => entry.id === auth.userId);
    const newReview = {
      id: `rev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      productId,
      author: user?.name?.trim() || 'Khách hàng',
      rating: body.rating,
      comment,
      verifiedPurchase: true,
      date: new Date().toLocaleDateString('vi-VN'),
      createdAt: new Date().toISOString(),
    };
    db.reviews.unshift(newReview);
    saveDb(db);
    return json(201, clone(newReview));
  }

  /* ─── COUPONS ──────────────────────────────────────────────────── */

  if (path === '/api/coupons' && method === 'GET') {
    return json(200, db.coupons.map(getCouponWithUsage));
  }

  if (path === '/api/coupons/validate' && method === 'POST') {
    const { userId, response: authError } = getAuthenticatedOwner();
    if (authError) return authError;
    if (!String(body?.code ?? '').trim()) return error(422, 'Vui lòng nhập mã giảm giá.');
    const subtotal = Number(body?.subtotal);
    const result = validateCouponForOwner(body.code, subtotal, userId);
    if (!result.ok) return error(422, result.error);
    return json(200, { ok: true, valid: true, coupon: getCouponWithUsage(result.coupon) });
  }

  /* ─── NOTIFICATIONS ────────────────────────────────────────────── */

  if (path === '/api/notifications' && method === 'GET') {
    const { userId, response: authError } = getAuthenticatedOwner();
    if (authError) return authError;
    const unreadOnly = params.unread === 'true' || params.unread === '1';
    return json(200, clone(getUserNotifications(db, userId, { unreadOnly })));
  }

  if (path === '/api/notifications' && method === 'POST') {
    const { userId, response: authError } = getAuthenticatedOwner();
    if (authError) return authError;
    const title = typeof body?.title === 'string' ? body.title.trim() : '';
    const message = typeof body?.message === 'string' ? body.message.trim() : '';
    if (!title || !message) {
      return error(422, 'Tiêu đề và nội dung thông báo là bắt buộc.');
    }
    if (title.length > 120 || message.length > 500) {
      return error(422, 'Tiêu đề tối đa 120 ký tự và nội dung tối đa 500 ký tự.');
    }
    const rawLink = body?.link;
    if (rawLink !== undefined && rawLink !== null && typeof rawLink !== 'string') {
      return error(422, 'Liên kết thông báo không hợp lệ.');
    }
    const link = typeof rawLink === 'string' && rawLink.trim() ? rawLink.trim() : null;
    if (link && !isValidNotificationLink(link)) {
      return error(422, 'Liên kết thông báo phải là đường dẫn nội bộ bắt đầu bằng "/".');
    }
    if (
      body?.type !== undefined &&
      body?.type !== null &&
      (typeof body.type !== 'string' || body.type.trim().length > 50)
    ) {
      return error(422, 'Loại thông báo không hợp lệ.');
    }
    const notification = createNotification(db, userId, {
      title,
      message,
      link,
      type: body.type,
    });
    saveDb(db);
    return json(201, clone(notification));
  }

  if (path === '/api/notifications/import' && method === 'POST') {
    const { userId, response: authError } = getAuthenticatedOwner();
    if (authError) return authError;
    if (!Array.isArray(body?.notifications) || body.notifications.length === 0) {
      return error(422, 'Danh sách thông báo cần nhập không hợp lệ.');
    }
    if (body.notifications.length > MAX_NOTIFICATIONS) {
      return error(422, `Chỉ được nhập tối đa ${MAX_NOTIFICATIONS} thông báo mỗi lần.`);
    }
    const normalized = [];
    for (const item of body.notifications) {
      const title = typeof item?.title === 'string' ? item.title.trim() : '';
      const message = typeof item?.message === 'string' ? item.message.trim() : '';
      if (!title || !message || title.length > 120 || message.length > 500) {
        return error(422, 'Một thông báo cần nhập không hợp lệ.');
      }
      if (item.link !== undefined && item.link !== null && typeof item.link !== 'string') {
        return error(422, 'Liên kết thông báo cần nhập không hợp lệ.');
      }
      const link = typeof item.link === 'string' && item.link.trim() ? item.link.trim() : null;
      if (link && !isValidNotificationLink(link)) {
        return error(422, 'Liên kết thông báo cần nhập phải là đường dẫn nội bộ.');
      }
      if (
        item.type !== undefined &&
        item.type !== null &&
        (typeof item.type !== 'string' || item.type.trim().length > 50)
      ) {
        return error(422, 'Loại thông báo cần nhập không hợp lệ.');
      }
      normalized.push({
        title,
        message,
        link,
        type: typeof item.type === 'string' ? item.type : 'legacy',
        read: item.read === true,
        createdAt: item.createdAt,
      });
    }
    for (const item of [...normalized].reverse()) {
      createNotification(db, userId, item);
    }
    saveDb(db);
    return json(201, {
      imported: normalized.length,
      notifications: clone(getUserNotifications(db, userId)),
    });
  }

  if (path === '/api/notifications/read-all' && method === 'PATCH') {
    const { userId, response: authError } = getAuthenticatedOwner();
    if (authError) return authError;
    let updated = 0;
    for (const item of db.notifications) {
      if (item.userId === userId && !item.read) {
        item.read = true;
        updated += 1;
      }
    }
    if (updated) saveDb(db);
    return json(200, {
      updated,
      unreadCount: 0,
      notifications: clone(getUserNotifications(db, userId)),
    });
  }

  const notificationReadMatch = path.match(/^\/api\/notifications\/([^/]+)\/read$/);
  if (notificationReadMatch && method === 'PATCH') {
    const { userId, response: authError } = getAuthenticatedOwner();
    if (authError) return authError;
    let notificationId;
    try {
      notificationId = decodeURIComponent(notificationReadMatch[1]);
    } catch {
      return error(400, 'ID thông báo không hợp lệ.');
    }
    const notification = db.notifications.find(
      (item) => item.id === notificationId && item.userId === userId,
    );
    if (!notification) return error(404, 'Không tìm thấy thông báo.');
    if (!notification.read) {
      notification.read = true;
      saveDb(db);
    }
    return json(200, clone(notification));
  }

  if (path === '/api/notifications' && method === 'DELETE') {
    const { userId, response: authError } = getAuthenticatedOwner();
    if (authError) return authError;
    const before = db.notifications.length;
    db.notifications = db.notifications.filter((item) => item.userId !== userId);
    const deleted = before - db.notifications.length;
    if (deleted) saveDb(db);
    return json(200, { deleted: true, count: deleted });
  }

  const notificationMatch = path.match(/^\/api\/notifications\/([^/]+)$/);
  if (notificationMatch && method === 'DELETE') {
    const { userId, response: authError } = getAuthenticatedOwner();
    if (authError) return authError;
    let notificationId;
    try {
      notificationId = decodeURIComponent(notificationMatch[1]);
    } catch {
      return error(400, 'ID thông báo không hợp lệ.');
    }
    const index = db.notifications.findIndex(
      (item) => item.id === notificationId && item.userId === userId,
    );
    if (index < 0) return error(404, 'Không tìm thấy thông báo.');
    db.notifications.splice(index, 1);
    saveDb(db);
    return json(200, { deleted: true, id: notificationId });
  }

  /* ─── 404 ──────────────────────────────────────────────────────── */

  return error(404, `Endpoint không tồn tại: ${method} ${path}`);
}

/* ─── Public API ─────────────────────────────────────────────────── */

/**
 * Gửi request đến mock API.
 * @param {{ method: string, url: string, body?: any, headers?: Record<string,string> }} opts
 * @returns {Promise<{ status: number, data: any, time: number, size: number, raw: string }>}
 */
export async function request({ method = 'GET', url, body, headers = {} }) {
  const start = performance.now();
  await sleep();

  const { path, params } = parseUrl(url);
  const db = loadDb();
  if (releaseExpiredReservations(db)) saveDb(db);

  let parsedBody;
  if (body && typeof body === 'string') {
    try { parsedBody = JSON.parse(body); } catch { parsedBody = { _raw: body }; }
  } else {
    parsedBody = body;
  }

  const normalizedHeaders = Object.fromEntries(
    Object.entries(headers || {}).map(([k, v]) => [k.toLowerCase(), v]),
  );

  try {
    const result = await router(method.toUpperCase(), path, params, parsedBody, normalizedHeaders, db);
    const time = Math.round(performance.now() - start);
    const size = new Blob([result.raw]).size;
    return { ...result, time, size };
  } catch (err) {
    const time = Math.round(performance.now() - start);
    return {
      status: 500,
      data: { error: 'Lỗi máy chủ nội bộ: ' + (err?.message || '') },
      raw: JSON.stringify({ error: 'Lỗi máy chủ nội bộ: ' + (err?.message || '') }, null, 2),
      time,
      size: 0,
    };
  }
}
