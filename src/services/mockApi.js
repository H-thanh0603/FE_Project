/**
 * Mock API Router — chạy hoàn toàn trong browser.
 *
 * Dùng `request({ method, url, body, headers })` giống như Postman.
 * Không cần chạy server riêng, không cần MSW.
 *
 * Dữ liệu gốc đọc từ file JSON, lưu vào LocalStorage.
 * Khi reload vẫn giữ các thay đổi (thêm/sửa/xoá).
 */

import originalProducts from '../data/products.json';
import originalBrands from '../data/brands.json';

const DB_KEY = 'shoe_store_mock_db';
const DELAY_MIN = 200;
const DELAY_MAX = 600;

/* ─── Khởi tạo DB ────────────────────────────────────────────────── */

function getDb() {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  return null;
}

function initDb() {
  const db = {
    products: originalProducts,
    brands: originalBrands,
    cart: { items: [] },
    orders: [],
    reviews: [],
    notifications: [],
    coupons: [
      {
        id: 'WELCOME15',
        code: 'WELCOME15',
        discount: 15,
        type: 'percent',
        minSubtotal: 0,
        usageLimit: 100,
        used: 0,
        expiresAt: '2027-12-31T23:59:59.999Z',
      },
      {
        id: 'KINETIC200',
        code: 'KINETIC200',
        discount: 200000,
        type: 'fixed',
        minSubtotal: 1000000,
        usageLimit: 50,
        used: 0,
        expiresAt: '2027-12-31T23:59:59.999Z',
      },
    ],
    users: [
      {
        id: 'user-1',
        email: 'user@example.com',
        password: '123456',
        name: 'Nguyễn Văn A',
        phone: '0912345678',
        role: 'customer',
      },
    ],
    authTokens: {},
  };
  localStorage.setItem(DB_KEY, JSON.stringify(db));
  return db;
}

function loadDb() {
  return getDb() || initDb();
}

function saveDb(db) {
  localStorage.setItem(DB_KEY, JSON.stringify(db));
}

function clone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

/* ─── Delay ngẫu nhiên ──────────────────────────────────────────── */

const sleep = () =>
  new Promise((r) => setTimeout(r, DELAY_MIN + Math.random() * (DELAY_MAX - DELAY_MIN)));

/* ─── Parse URL ──────────────────────────────────────────────────── */

function parseUrl(url) {
  const [pathAndQuery, ...hashes] = url.split('#');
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

async function router(method, path, params, body, db) {
  const json = (status, data) => {
    const raw = JSON.stringify(data, null, 2);
    return { status, data, raw };
  };

  const error = (status, message, extra = {}) =>
    json(status, { error: message, ...extra });

  const noContent = () => json(204, null);

  /* helpers */
  const findProduct = (id) => {
    const p = db.products.find((x) => x.id === id);
    return p ? clone(p) : null;
  };

  /* ─── AUTH ────────────────────────────────────────────────────── */

  if (path === '/api/auth/login' && method === 'POST') {
    const { email, password } = body || {};
    const user = db.users.find((u) => u.email === email && u.password === password);
    if (!user) return error(401, 'Email hoặc mật khẩu không đúng.');
    const token = 'mock-token-' + user.id + '-' + Date.now();
    db.authTokens[token] = user.id;
    saveDb(db);
    return json(200, {
      token,
      user: { id: user.id, email: user.email, name: user.name, phone: user.phone, role: user.role },
    });
  }

  if (path === '/api/auth/register' && method === 'POST') {
    const { email, password, name } = body || {};
    if (!email || !password) return error(422, 'Email và mật khẩu là bắt buộc.');
    if (db.users.find((u) => u.email === email)) return error(409, 'Email đã được đăng ký.');
    const user = {
      id: 'user-' + Date.now(),
      email,
      password,
      name: name || '',
      phone: '',
      role: 'customer',
    };
    db.users.push(user);
    saveDb(db);
    return json(201, { id: user.id, email: user.email, name: user.name });
  }

  if (path === '/api/auth/me' && method === 'GET') {
    const token = (body?.headers?.authorization || '').replace('Bearer ', '');
    const userId = db.authTokens[token];
    if (!userId) return error(401, 'Chưa đăng nhập.');
    const user = db.users.find((u) => u.id === userId);
    if (!user) return error(401, 'Người dùng không tồn tại.');
    return json(200, { id: user.id, email: user.email, name: user.name, phone: user.phone, role: user.role });
  }

  /* ─── PRODUCTS ────────────────────────────────────────────────── */

  if (path === '/api/products' && method === 'GET') {
    let list = clone(db.products);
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

  const prodMatch = path.match(/^\/api\/products\/(.+)$/);
  if (prodMatch && method === 'GET') {
    const product = findProduct(prodMatch[1]);
    if (!product) return error(404, 'Không tìm thấy sản phẩm.');
    return json(200, product);
  }

  if (path === '/api/products' && method === 'POST') {
    if (!body || !body.name) return error(422, 'Tên sản phẩm là bắt buộc.');
    const newProduct = {
      id: body.id || 'product-' + Date.now(),
      ...body,
    };
    db.products.push(clone(newProduct));
    saveDb(db);
    return json(201, newProduct);
  }

  if (prodMatch && method === 'PUT') {
    const idx = db.products.findIndex((x) => x.id === prodMatch[1]);
    if (idx < 0) return error(404, 'Không tìm thấy sản phẩm.');
    db.products[idx] = { ...db.products[idx], ...clone(body), id: prodMatch[1] };
    saveDb(db);
    return json(200, db.products[idx]);
  }

  if (prodMatch && method === 'PATCH') {
    const idx = db.products.findIndex((x) => x.id === prodMatch[1]);
    if (idx < 0) return error(404, 'Không tìm thấy sản phẩm.');
    Object.assign(db.products[idx], clone(body));
    saveDb(db);
    return json(200, db.products[idx]);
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

  /* ─── CART ─────────────────────────────────────────────────────── */

  if (path === '/api/cart' && method === 'GET') {
    return json(200, clone(db.cart));
  }

  if (path === '/api/cart/items' && method === 'POST') {
    const { productId, size, color, quantity = 1 } = body || {};
    if (!productId) return error(422, 'Thiếu productId.');
    const product = db.products.find((p) => p.id === productId);
    if (!product) return error(404, 'Sản phẩm không tồn tại.');
    const items = db.cart.items;
    const existing = items.find((i) => i.productId === productId && i.size === size && i.color === color);
    if (existing) {
      existing.quantity += quantity;
    } else {
      items.push({
        id: 'ci-' + Date.now(),
        productId,
        size,
        color,
        quantity,
        name: product.name,
        price: product.price,
        image: product.image,
      });
    }
    saveDb(db);
    return json(201, clone(db.cart));
  }

  const cartItemMatch = path.match(/^\/api\/cart\/items\/(.+)$/);
  if (cartItemMatch && method === 'PATCH') {
    const item = db.cart.items.find((i) => i.id === cartItemMatch[1]);
    if (!item) return error(404, 'Không tìm thấy item trong giỏ.');
    Object.assign(item, clone(body));
    saveDb(db);
    return json(200, clone(db.cart));
  }

  if (cartItemMatch && method === 'DELETE') {
    const idx = db.cart.items.findIndex((i) => i.id === cartItemMatch[1]);
    if (idx < 0) return error(404, 'Không tìm thấy item trong giỏ.');
    db.cart.items.splice(idx, 1);
    saveDb(db);
    return json(200, clone(db.cart));
  }

  /* ─── ORDERS ───────────────────────────────────────────────────── */

  if (path === '/api/orders' && method === 'GET') {
    return json(200, clone(db.orders));
  }

  if (path === '/api/orders' && method === 'POST') {
    if (!body || !body.items || !body.items.length) return error(422, 'Đơn hàng phải có ít nhất một sản phẩm.');
    const newOrder = {
      id: 'order-' + Date.now(),
      ...clone(body),
      createdAt: new Date().toISOString(),
      status: 'pending',
    };
    db.orders.unshift(newOrder);
    saveDb(db);
    return json(201, newOrder);
  }

  const orderMatch = path.match(/^\/api\/orders\/([^/]+)$/);
  if (orderMatch && method === 'GET') {
    const order = db.orders.find((o) => o.id === orderMatch[1]);
    if (!order) return error(404, 'Không tìm thấy đơn hàng.');
    return json(200, clone(order));
  }

  const orderStatusMatch = path.match(/^\/api\/orders\/([^/]+)\/status$/);
  if (orderStatusMatch && method === 'PATCH') {
    const order = db.orders.find((o) => o.id === orderStatusMatch[1]);
    if (!order) return error(404, 'Không tìm thấy đơn hàng.');
    Object.assign(order, clone(body), { statusUpdatedAt: new Date().toISOString() });
    saveDb(db);
    return json(200, clone(order));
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
    if (!body || !body.productId || !body.rating) return error(422, 'Thiếu productId hoặc rating.');
    const newReview = {
      id: 'rev-' + Date.now(),
      ...clone(body),
      createdAt: new Date().toISOString(),
    };
    db.reviews.unshift(newReview);
    saveDb(db);
    return json(201, newReview);
  }

  /* ─── COUPONS ──────────────────────────────────────────────────── */

  if (path === '/api/coupons/validate' && method === 'POST') {
    const code = (body?.code || '').trim().toUpperCase();
    if (!code) return error(422, 'Thiếu mã giảm giá.');
    const coupon = db.coupons.find((c) => c.code === code);
    if (!coupon) return error(404, 'Mã giảm giá không hợp lệ.');
    if (coupon.used >= coupon.usageLimit) return error(409, 'Mã giảm giá đã hết lượt sử dụng.');
    if (new Date(coupon.expiresAt) < new Date()) return error(409, 'Mã giảm giá đã hết hạn.');
    if (body?.subtotal && coupon.minSubtotal > body.subtotal) {
      return error(422, `Đơn hàng tối thiểu ${coupon.minSubtotal.toLocaleString('vi-VN')}₫ để áp dụng mã này.`);
    }
    return json(200, { valid: true, coupon: clone(coupon) });
  }

  /* ─── NOTIFICATIONS ────────────────────────────────────────────── */

  if (path === '/api/notifications' && method === 'GET') {
    return json(200, clone(db.notifications));
  }

  if (path === '/api/notifications' && method === 'POST') {
    if (!body || !body.message) return error(422, 'Thiếu nội dung thông báo.');
    const notif = {
      id: 'notif-' + Date.now(),
      ...clone(body),
      read: false,
      createdAt: new Date().toISOString(),
    };
    db.notifications.unshift(notif);
    saveDb(db);
    return json(201, notif);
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

  let parsedBody;
  if (body && typeof body === 'string') {
    try { parsedBody = JSON.parse(body); } catch { parsedBody = { _raw: body }; }
  } else {
    parsedBody = body;
  }

  try {
    const result = await router(method.toUpperCase(), path, params, parsedBody, db);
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

/**
 * Xoá toàn bộ dữ liệu trong mock DB và khởi tạo lại từ file gốc.
 */
export function resetDb() {
  localStorage.removeItem(DB_KEY);
  loadDb();
}

/**
 * Danh sách endpoint mẫu để hiển thị trên UI.
 */
export const ENDPOINTS = [
  { method: 'GET', path: '/api/products', desc: 'Danh sách sản phẩm (hỗ trợ ?category=&brandId=&search=&tag=&_sort=)' },
  { method: 'GET', path: '/api/products/:id', desc: 'Chi tiết sản phẩm' },
  { method: 'POST', path: '/api/products', desc: 'Thêm sản phẩm mới' },
  { method: 'PUT', path: '/api/products/:id', desc: 'Cập nhật toàn bộ sản phẩm' },
  { method: 'PATCH', path: '/api/products/:id', desc: 'Cập nhật một phần sản phẩm' },
  { method: 'DELETE', path: '/api/products/:id', desc: 'Xoá sản phẩm' },
  { method: 'GET', path: '/api/brands', desc: 'Danh sách thương hiệu' },
  { method: 'GET', path: '/api/cart', desc: 'Xem giỏ hàng' },
  { method: 'POST', path: '/api/cart/items', desc: 'Thêm item vào giỏ' },
  { method: 'PATCH', path: '/api/cart/items/:id', desc: 'Sửa item trong giỏ' },
  { method: 'DELETE', path: '/api/cart/items/:id', desc: 'Xoá item khỏi giỏ' },
  { method: 'GET', path: '/api/orders', desc: 'Danh sách đơn hàng' },
  { method: 'POST', path: '/api/orders', desc: 'Tạo đơn hàng mới' },
  { method: 'GET', path: '/api/orders/:id', desc: 'Chi tiết đơn hàng' },
  { method: 'PATCH', path: '/api/orders/:id/status', desc: 'Cập nhật trạng thái đơn hàng' },
  { method: 'POST', path: '/api/auth/login', desc: 'Đăng nhập (email + password)' },
  { method: 'POST', path: '/api/auth/register', desc: 'Đăng ký tài khoản' },
  { method: 'GET', path: '/api/auth/me', desc: 'Thông tin người dùng hiện tại' },
  { method: 'GET', path: '/api/reviews', desc: 'Danh sách đánh giá (?productId=)' },
  { method: 'POST', path: '/api/reviews', desc: 'Thêm đánh giá' },
  { method: 'POST', path: '/api/coupons/validate', desc: 'Kiểm tra mã giảm giá' },
  { method: 'GET', path: '/api/notifications', desc: 'Danh sách thông báo' },
  { method: 'POST', path: '/api/notifications', desc: 'Tạo thông báo' },
];

/**
 * Màu sắc tương ứng với method.
 */
export const METHOD_COLORS = {
  GET: '#61affe',
  POST: '#49cc90',
  PUT: '#fca130',
  PATCH: '#50e3c2',
  DELETE: '#f93e3e',
};