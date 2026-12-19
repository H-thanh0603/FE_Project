import { useState } from 'react';
import { useDispatch } from 'react-redux';
import { catalogApi } from '../services/productService';
import useDocumentTitle from '../hooks/useDocumentTitle';
import './ApiDocs.css';

const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];
const API_MODULES = [
  { value: 'all', label: 'Tất cả module' },
  { value: 'Users', label: 'Users' },
  { value: 'Auth', label: 'Auth' },
  { value: 'Địa chỉ', label: 'Địa chỉ' },
  { value: 'Sản phẩm', label: 'Sản phẩm' },
  { value: 'Trang chủ', label: 'Trang chủ' },
  { value: 'Thương hiệu', label: 'Thương hiệu' },
  { value: 'Giỏ hàng', label: 'Giỏ hàng' },
  { value: 'Checkout', label: 'Checkout' },
  { value: 'Inventory', label: 'Tồn kho' },
  { value: 'Đơn hàng', label: 'Đơn hàng' },
  { value: 'Đánh giá', label: 'Đánh giá' },
  { value: 'Mã giảm giá', label: 'Mã giảm giá' },
  { value: 'Thông báo', label: 'Thông báo' },
  { value: 'Newsletter', label: 'Newsletter' },
];
const PRODUCT_ID = 'kinetic-phantom-velocity';
const BRAND_ID = 'kinetic';
const ADDRESS_ID = 'replace-with-address-id';
const CART_LINE_ID = 'replace-with-cart-line-id';
const RESERVATION_ID = 'replace-with-reservation-id';
const NOTIFICATION_ID = 'replace-with-notification-id';

const API_EXAMPLES = [
  { label: 'Users · Danh sách tài khoản', method: 'GET', path: '/api/users' },
  { label: 'Users · Xóa tài khoản', method: 'DELETE', path: '/api/users/replace-with-user-id' },
  {
    label: 'Auth · Đăng nhập',
    method: 'POST',
    path: '/api/auth/login',
    body: { email: 'email@example.com', password: 'your-password' },
  },
  {
    label: 'Auth · Đăng ký',
    method: 'POST',
    path: '/api/auth/register',
    body: { name: 'Nguyễn Văn A', email: 'new@example.com', phone: '0987654321', password: 'password123' },
  },
  { label: 'Auth · Phiên hiện tại', method: 'GET', path: '/api/auth/me', auth: true },
  {
    label: 'Auth · Cập nhật hồ sơ',
    method: 'PUT',
    path: '/api/auth/profile',
    auth: true,
    body: { name: 'Nguyễn Văn A', email: 'email@example.com', phone: '0987654321' },
  },
  {
    label: 'Auth · Đổi mật khẩu',
    method: 'POST',
    path: '/api/auth/change-password',
    auth: true,
    body: { currentPassword: 'current-password', newPassword: 'new-password' },
  },
  {
    label: 'Auth · Quên mật khẩu',
    method: 'POST',
    path: '/api/auth/forgot-password',
    body: { email: 'email@example.com' },
  },
  {
    label: 'Auth · Kiểm tra token đặt lại',
    method: 'POST',
    path: '/api/auth/validate-reset-token',
    body: { token: 'reset-token-from-response' },
  },
  {
    label: 'Auth · Đặt lại mật khẩu',
    method: 'POST',
    path: '/api/auth/reset-password',
    body: { token: 'reset-token-from-response', newPassword: 'new-password' },
  },
  { label: 'Địa chỉ · Danh sách', method: 'GET', path: '/api/addresses', auth: true },
  {
    label: 'Địa chỉ · Thêm',
    method: 'POST',
    path: '/api/addresses',
    auth: true,
    body: {
      label: 'Nhà riêng',
      name: 'Nguyễn Văn A',
      phone: '0987654321',
      address: 'Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành phố',
    },
  },
  {
    label: 'Địa chỉ · Cập nhật',
    method: 'PUT',
    path: `/api/addresses/${ADDRESS_ID}`,
    auth: true,
    body: {
      label: 'Văn phòng',
      name: 'Nguyễn Văn A',
      phone: '0987654321',
      address: 'Địa chỉ mới',
    },
  },
  {
    label: 'Địa chỉ · Đặt mặc định',
    method: 'PATCH',
    path: `/api/addresses/${ADDRESS_ID}/default`,
    auth: true,
  },
  {
    label: 'Địa chỉ · Xóa',
    method: 'DELETE',
    path: `/api/addresses/${ADDRESS_ID}`,
    auth: true,
  },
  { label: 'Sản phẩm · Danh sách', method: 'GET', path: '/api/products' },
  { label: 'Sản phẩm · Chi tiết', method: 'GET', path: `/api/products/${PRODUCT_ID}` },
  { label: 'Sản phẩm · Hot nhất (mua nhiều / nổi bật)', method: 'GET', path: '/api/products/hot' },
  { label: 'Sản phẩm · Theo thương hiệu (brandId)', method: 'GET', path: `/api/product/${BRAND_ID}` },
  { label: 'Trang chủ · Nội dung và số mẫu theo danh mục', method: 'GET', path: '/api/homepage' },
  {
    label: 'Newsletter · Đăng ký nhận mã WELCOME15',
    method: 'POST',
    path: '/api/newsletter/subscriptions',
    body: { email: 'member@example.com', source: 'homepage' },
  },
  { label: 'Sản phẩm · Tạo', method: 'POST', path: '/api/products', body: {
    id: 'api-docs-demo',
    sku: 'DEMO-001',
    name: 'Sản phẩm thử nghiệm API',
    brandId: BRAND_ID,
    category: 'running',
    tags: [],
    price: 1000000,
    sizes: [39],
    image: '',
    description: 'Sản phẩm được tạo từ API tester.',
    rating: 0,
    reviews: 0,
    colors: [],
  } },
  {
    label: 'Sản phẩm · Cập nhật',
    method: 'PATCH',
    path: `/api/products/${PRODUCT_ID}`,
    body: { description: 'Đã cập nhật từ API tester.' },
  },
  {
    label: 'Sản phẩm · Cập nhật tồn kho theo size',
    method: 'PATCH',
    path: `/api/products/${PRODUCT_ID}`,
    body: { stockBySize: { 39: 12, 40: 8 } },
  },
  {
    label: 'Sản phẩm · Thay thế',
    method: 'PUT',
    path: `/api/products/${PRODUCT_ID}`,
    body: { name: 'Tên sản phẩm cập nhật' },
  },
  { label: 'Sản phẩm · Xóa', method: 'DELETE', path: `/api/products/${PRODUCT_ID}` },
  { label: 'Thương hiệu · Danh sách', method: 'GET', path: '/api/brands' },
  {
    label: 'Thương hiệu · Tạo',
    method: 'POST',
    path: '/api/brands',
    body: { id: 'brand-demo', name: 'Thương hiệu thử nghiệm' },
  },
  {
    label: 'Thương hiệu · Cập nhật',
    method: 'PUT',
    path: `/api/brands/${BRAND_ID}`,
    body: { name: 'KINETIC' },
  },
  {
    label: 'Thương hiệu · Cập nhật một phần',
    method: 'PATCH',
    path: `/api/brands/${BRAND_ID}`,
    body: { name: 'KINETIC' },
  },
  { label: 'Thương hiệu · Xóa', method: 'DELETE', path: '/api/brands/brand-demo' },
  { label: 'Giỏ hàng · Xem', method: 'GET', path: '/api/cart', auth: true },
  {
    label: 'Giỏ hàng · Thêm sản phẩm',
    method: 'POST',
    path: '/api/cart/items',
    auth: true,
    body: { productId: PRODUCT_ID, size: 40, quantity: 1 },
  },
  {
    label: 'Giỏ hàng · Cập nhật item',
    method: 'PATCH',
    path: `/api/cart/items/${CART_LINE_ID}`,
    auth: true,
    body: { quantity: 2 },
  },
  {
    label: 'Giỏ hàng · Xóa item',
    method: 'DELETE',
    path: `/api/cart/items/${CART_LINE_ID}`,
    auth: true,
  },
  { label: 'Giỏ hàng · Xóa toàn bộ', method: 'DELETE', path: '/api/cart', auth: true },
  {
    label: 'Giỏ hàng · Áp mã giảm giá',
    method: 'POST',
    path: '/api/cart/coupon',
    auth: true,
    body: { code: 'WELCOME10' },
  },
  { label: 'Giỏ hàng · Bỏ mã giảm giá', method: 'DELETE', path: '/api/cart/coupon', auth: true },
  {
    label: 'Checkout · Báo giá',
    method: 'GET',
    path: '/api/checkout/quote?shippingId=standard',
    auth: true,
  },
  {
    label: 'Inventory · Giữ hàng 10 phút',
    method: 'POST',
    path: '/api/inventory/reservations',
    auth: true,
    headers: { 'Idempotency-Key': 'demo-reservation-1' },
    body: { shippingId: 'standard', quoteFingerprint: 'copy-from-quote-response' },
  },
  { label: 'Inventory · Danh sách tồn kho', method: 'GET', path: '/api/inventory' },
  { label: 'Inventory · Tồn kho theo sản phẩm', method: 'GET', path: `/api/inventory/${PRODUCT_ID}` },
  {
    label: 'Inventory · Điều chỉnh tồn kho (nhập/xuất)',
    method: 'POST',
    path: '/api/inventory/adjustments',
    body: { productId: PRODUCT_ID, size: 40, delta: 5, reason: 'Nhập hàng' },
  },
  {
    label: 'Inventory · Đặt tồn kho một size',
    method: 'PATCH',
    path: `/api/inventory/${PRODUCT_ID}/40`,
    body: { stock: 10, reason: 'Kiểm kê' },
  },
  { label: 'Đơn hàng · Danh sách', method: 'GET', path: '/api/orders', auth: true },
  {
    label: 'Đơn hàng · Tạo',
    method: 'POST',
    path: '/api/orders',
    auth: true,
    headers: { 'Idempotency-Key': 'demo-order-1' },
    body: {
      reservationId: RESERVATION_ID,
      shippingId: 'standard',
      customer: {
        name: 'Nguyễn Văn A',
        phone: '0987654321',
        email: 'a@example.com',
        address: 'Địa chỉ nhận hàng',
      },
      payment: { id: 'cod' },
    },
  },
  {
    label: 'Đơn hàng · Chi tiết',
    method: 'GET',
    path: '/api/orders/replace-with-order-id',
    auth: true,
  },
  {
    label: 'Đơn hàng · Hủy đơn đang chờ',
    method: 'PATCH',
    path: '/api/orders/replace-with-order-id/status',
    auth: true,
    body: { status: 'cancelled' },
  },
  {
    label: 'Đơn hàng · Yêu cầu trả hàng',
    method: 'POST',
    path: '/api/orders/replace-with-order-id/return-request',
    auth: true,
    body: { reason: 'Sản phẩm không đúng kích cỡ.' },
  },
  { label: 'Đánh giá · Danh sách', method: 'GET', path: '/api/reviews' },
  {
    label: 'Đánh giá · Gửi đánh giá',
    method: 'POST',
    path: '/api/reviews',
    body: { productId: PRODUCT_ID, rating: 5, comment: 'Sản phẩm tốt.' },
  },
  { label: 'Mã giảm giá · Danh sách', method: 'GET', path: '/api/coupons' },
  {
    label: 'Mã giảm giá · Kiểm tra',
    method: 'POST',
    path: '/api/coupons/validate',
    auth: true,
    body: { code: 'WELCOME10', subtotal: 1000000 },
  },
  {
    label: 'Thông báo · Danh sách',
    method: 'GET',
    path: '/api/notifications',
    auth: true,
  },
  {
    label: 'Thông báo · Chỉ chưa đọc',
    method: 'GET',
    path: '/api/notifications?unread=true',
    auth: true,
  },
  {
    label: 'Thông báo · Tạo',
    method: 'POST',
    path: '/api/notifications',
    auth: true,
    body: {
      title: 'Thông báo mới',
      message: 'Nội dung thông báo.',
      link: '/orders/replace-with-order-id',
      type: 'system',
    },
  },
  {
    label: 'Thông báo · Nhập dữ liệu cũ',
    method: 'POST',
    path: '/api/notifications/import',
    auth: true,
    body: {
      notifications: [{
        title: 'Thông báo cũ',
        message: 'Nội dung thông báo cũ.',
        link: null,
        type: 'legacy',
        read: false,
      }],
    },
  },
  {
    label: 'Thông báo · Đánh dấu đã đọc',
    method: 'PATCH',
    path: `/api/notifications/${NOTIFICATION_ID}/read`,
    auth: true,
  },
  {
    label: 'Thông báo · Đánh dấu tất cả đã đọc',
    method: 'PATCH',
    path: '/api/notifications/read-all',
    auth: true,
  },
  {
    label: 'Thông báo · Xóa một thông báo',
    method: 'DELETE',
    path: `/api/notifications/${NOTIFICATION_ID}`,
    auth: true,
  },
  {
    label: 'Thông báo · Xóa tất cả',
    method: 'DELETE',
    path: '/api/notifications',
    auth: true,
  },
];

function getSessionHeaders() {
  try {
    const raw =
      globalThis.localStorage?.getItem('shoe_store_session') ||
      globalThis.sessionStorage?.getItem('shoe_store_session');
    const token = raw ? JSON.parse(raw)?.token : null;
    return token ? JSON.stringify({ Authorization: `Bearer ${token}` }, null, 2) : '{}';
  } catch {
    return '{}';
  }
}

function createRequestForm() {
  return {
    method: 'GET',
    path: '/api/products',
    headers: '{}',
    body: '',
  };
}

async function readResponse(result, startedAt) {
  const rawBody = await result.text();
  let data = rawBody;
  if (rawBody) {
    try {
      data = JSON.parse(rawBody);
    } catch {
      data = rawBody;
    }
  }
  return {
    status: result.status,
    statusText: result.statusText,
    duration: Math.round(performance.now() - startedAt),
    size: new Blob([rawBody]).size,
    data,
  };
}

export default function ApiDocs() {
  useDocumentTitle('Admin API Docs');
  const dispatch = useDispatch();

  const [credentials, setCredentials] = useState({ username: '', password: '' });
  const [hasAccess, setHasAccess] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [requestForm, setRequestForm] = useState(createRequestForm);
  const [response, setResponse] = useState(null);
  const [requestError, setRequestError] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [exampleModule, setExampleModule] = useState('all');
  const [exampleMethod, setExampleMethod] = useState('all');
  const [selectedExample, setSelectedExample] = useState('');
  const filteredExamples = API_EXAMPLES
    .map((example, index) => ({ example, index }))
    .filter(({ example }) => (
      (exampleModule === 'all' || example.label.split(' · ')[0] === exampleModule) &&
      (exampleMethod === 'all' || example.method === exampleMethod)
    ));

  const handleLogin = (event) => {
    event.preventDefault();
    if (credentials.username.trim() !== 'admin' || credentials.password !== '12345') {
      setLoginError('Tên đăng nhập hoặc mật khẩu không đúng.');
      return;
    }
    setLoginError('');
    setHasAccess(true);
  };

  const applyExample = (event) => {
    const selectedIndex = event.target.value;
    setSelectedExample(selectedIndex);
    const example = API_EXAMPLES[Number(selectedIndex)];
    if (!example) return;
    const exampleHeaders = example.auth ? JSON.parse(getSessionHeaders()) : {};
    setRequestForm((current) => ({
      ...current,
      method: example.method,
      path: example.path,
      headers: JSON.stringify({ ...exampleHeaders, ...example.headers }, null, 2),
      body: example.body ? JSON.stringify(example.body, null, 2) : '',
    }));
    setResponse(null);
    setRequestError('');
  };

  const sendRequest = async (event) => {
    event.preventDefault();
    setRequestError('');
    setResponse(null);

    if (
      requestForm.method === 'DELETE' &&
      !window.confirm('Xác nhận gửi DELETE? Thay đổi sẽ được lưu trong mock data của trình duyệt.')
    ) {
      return;
    }

    let url;
    let headers;
    let body;
    try {
      url = new URL(requestForm.path.trim(), window.location.origin);
      if (
        url.origin !== window.location.origin ||
        !url.pathname.startsWith('/api/')
      ) {
        setRequestError('Chỉ gửi được request đến endpoint cùng website, bắt đầu bằng /api/.');
        return;
      }

      const parsedHeaders = JSON.parse(requestForm.headers || '{}');
      if (!parsedHeaders || typeof parsedHeaders !== 'object' || Array.isArray(parsedHeaders)) {
        setRequestError('Headers phải là một JSON object.');
        return;
      }
      headers = new Headers(parsedHeaders);

      if (requestForm.method !== 'GET' && requestForm.body.trim()) {
        JSON.parse(requestForm.body);
        body = requestForm.body;
        if (!headers.has('content-type')) {
          headers.set('Content-Type', 'application/json');
        }
      }
    } catch (error) {
      setRequestError(
        error instanceof SyntaxError
          ? 'Headers hoặc request body không phải JSON hợp lệ.'
          : error.message,
      );
      return;
    }

    setIsSending(true);
    const startedAt = performance.now();
    try {
      const result = await fetch(url, {
        method: requestForm.method,
        headers,
        ...(body ? { body } : {}),
      });
      setResponse(await readResponse(result, startedAt));
      if (
        result.ok &&
        requestForm.method !== 'GET' &&
        /^\/api\/(?:products|brands)(?:\/|$)/.test(url.pathname)
      ) {
        dispatch(catalogApi.util.invalidateTags(['Products', 'Brands']));
      }
      if (result.ok && /^\/api\/cart(?:\/|$)/.test(url.pathname)) {
        dispatch(catalogApi.util.invalidateTags(['Cart']));
      }
    } catch (error) {
      setRequestError(`Không gửi được request: ${error.message}`);
    } finally {
      setIsSending(false);
    }
  };

  if (!hasAccess) {
    return (
      <div className="container">
        <section className="page api-docs-page">
          <div className="eyebrow">Khu vực quản trị</div>
          <h1 className="section-title">Admin API Docs</h1>
          <form className="api-docs-login form" onSubmit={handleLogin}>
            <label>
              Tên đăng nhập
              <input
                className="input"
                autoComplete="username"
                value={credentials.username}
                onChange={(event) =>
                  setCredentials((current) => ({ ...current, username: event.target.value }))
                }
                required
              />
            </label>
            <label>
              Mật khẩu
              <input
                className="input"
                type="password"
                autoComplete="current-password"
                value={credentials.password}
                onChange={(event) =>
                  setCredentials((current) => ({ ...current, password: event.target.value }))
                }
                required
              />
            </label>
            {loginError && <p className="form-error" role="alert">{loginError}</p>}
            <button type="submit" className="btn btn--dark">Đăng nhập</button>
            <p className="api-docs-note">
              Đây là đăng nhập demo phía trình duyệt, không phải cơ chế bảo mật cho môi trường thật.
            </p>
          </form>
        </section>
      </div>
    );
  }

  return (
    <div className="container">
      <section className="page api-docs-page">
        <header className="api-docs-heading">
          <div>
            <div className="eyebrow">Công cụ phát triển</div>
            <h1 className="section-title">API Docs & Tester</h1>
            <p className="api-docs-note">
              Gửi request đến API mock hiện có. Các thao tác ghi dữ liệu sẽ được lưu trong trình duyệt.
            </p>
          </div>
          <button
            type="button"
            className="btn btn--outline"
            onClick={() => {
              setHasAccess(false);
              setCredentials({ username: '', password: '' });
              setResponse(null);
            }}
          >
            Đăng xuất
          </button>
        </header>

        <form className="api-docs-request form" onSubmit={sendRequest}>
          <div className="api-docs-example-filters">
            <label>
              Lọc theo module
              <select
                className="input"
                value={exampleModule}
                onChange={(event) => {
                  setExampleModule(event.target.value);
                  setSelectedExample('');
                }}
              >
                {API_MODULES.map((module) => (
                  <option key={module.value} value={module.value}>{module.label}</option>
                ))}
              </select>
            </label>
            <label>
              Lọc theo method
              <select
                className="input"
                value={exampleMethod}
                onChange={(event) => {
                  setExampleMethod(event.target.value);
                  setSelectedExample('');
                }}
              >
                <option value="all">Tất cả method</option>
                {METHODS.map((method) => <option key={method}>{method}</option>)}
              </select>
            </label>
          </div>

          <label>
            Ví dụ endpoint
            <select className="input" value={selectedExample} onChange={applyExample}>
              <option value="" disabled>Chọn endpoint mẫu</option>
              {filteredExamples.map(({ example, index }) => (
                <option key={`${example.method}-${example.path}`} value={index}>
                  {example.method} {example.path} — {example.label}
                </option>
              ))}
              {filteredExamples.length === 0 && (
                <option value="no-match" disabled>Không có endpoint phù hợp</option>
              )}
            </select>
          </label>

          <div className="api-docs-url-row">
            <label>
              Method
              <select
                className="input"
                value={requestForm.method}
                onChange={(event) =>
                  setRequestForm((current) => ({ ...current, method: event.target.value }))
                }
              >
                {METHODS.map((method) => <option key={method}>{method}</option>)}
              </select>
            </label>
            <label className="api-docs-path-field">
              Endpoint
              <input
                className="input api-docs-mono"
                value={requestForm.path}
                onChange={(event) =>
                  setRequestForm((current) => ({ ...current, path: event.target.value }))
                }
                placeholder="/api/products"
                required
              />
            </label>
            <button type="submit" className="btn btn--dark" disabled={isSending}>
              {isSending ? 'Đang gửi...' : 'Gửi request'}
            </button>
          </div>

          <div className="api-docs-editors">
            <label>
              Headers (JSON)
              <textarea
                className="input api-docs-textarea api-docs-mono"
                value={requestForm.headers}
                onChange={(event) =>
                  setRequestForm((current) => ({ ...current, headers: event.target.value }))
                }
                spellCheck="false"
              />
            </label>
            <label>
              Request body (JSON)
              <textarea
                className="input api-docs-textarea api-docs-mono"
                value={requestForm.body}
                onChange={(event) =>
                  setRequestForm((current) => ({ ...current, body: event.target.value }))
                }
                placeholder='{"name":"Sản phẩm mới"}'
                spellCheck="false"
              />
            </label>
          </div>

          {requestError && <p className="form-error" role="alert">{requestError}</p>}
        </form>

        <section className="api-docs-response" aria-live="polite">
          <h2>Response</h2>
          {response ? (
            <>
              <div className="api-docs-response-meta">
                <strong className={response.status >= 400 ? 'is-error' : 'is-success'}>
                  {response.status} {response.statusText}
                </strong>
                <span>{response.duration} ms</span>
                <span>{response.size} bytes</span>
              </div>
              <pre className="api-docs-output">
                {typeof response.data === 'string'
                  ? response.data || '(Không có nội dung)'
                  : JSON.stringify(response.data, null, 2)}
              </pre>
            </>
          ) : (
            <p className="api-docs-note">Response sẽ hiển thị ở đây sau khi gửi request.</p>
          )}
        </section>
      </section>
    </div>
  );
}
