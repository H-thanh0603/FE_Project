import { useState } from 'react';
import { useDispatch } from 'react-redux';
import { catalogApi } from '../services/productService';
import useDocumentTitle from '../hooks/useDocumentTitle';
import './ApiDocs.css';

const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];
const PRODUCT_ID = 'kinetic-phantom-velocity';
const MAX_IMAGE_FILE_SIZE = 1024 * 1024;

const API_EXAMPLES = [
  { label: 'Danh sách sản phẩm', method: 'GET', path: '/api/products' },
  { label: 'Chi tiết sản phẩm', method: 'GET', path: `/api/products/${PRODUCT_ID}` },
  { label: 'Danh sách tài khoản demo', method: 'GET', path: '/api/users' },
  { label: 'Thương hiệu', method: 'GET', path: '/api/brands' },
  { label: 'Giỏ hàng', method: 'GET', path: '/api/cart' },
  { label: 'Danh sách đơn hàng', method: 'GET', path: '/api/orders' },
  { label: 'Đánh giá sản phẩm', method: 'GET', path: '/api/reviews' },
  { label: 'Mã giảm giá', method: 'GET', path: '/api/coupons' },
  { label: 'Thông báo', method: 'GET', path: '/api/notifications' },
  {
    label: 'Tạo sản phẩm',
    method: 'POST',
    path: '/api/products',
    body: {
      id: 'api-docs-demo',
      sku: 'DEMO-001',
      name: 'Sản phẩm thử nghiệm API',
      brandId: 'kinetic',
      category: 'running',
      tags: [],
      price: 1000000,
      sizes: [39],
      image: '',
      description: 'Sản phẩm được tạo từ API tester.',
      rating: 0,
      reviews: 0,
      colors: [],
    },
  },
  {
    label: 'Cập nhật sản phẩm',
    method: 'PATCH',
    path: `/api/products/${PRODUCT_ID}`,
    body: { description: 'Đã cập nhật từ API tester.' },
  },
  {
    label: 'Thay thế sản phẩm (PUT)',
    method: 'PUT',
    path: `/api/products/${PRODUCT_ID}`,
    body: { name: 'Sản phẩm cập nhật bằng PUT' },
  },
  {
    label: 'Xóa sản phẩm',
    method: 'DELETE',
    path: `/api/products/${PRODUCT_ID}`,
  },
];

function createRequestForm() {
  return {
    method: 'GET',
    path: '/api/products',
    headers: '{}',
    body: '',
  };
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener('load', () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Không đọc được nội dung ảnh.'));
      }
    }, { once: true });
    reader.addEventListener('error', () => {
      reject(reader.error || new Error('Không đọc được nội dung ảnh.'));
    }, { once: true });
    reader.readAsDataURL(file);
  });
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
  const [imageProductId, setImageProductId] = useState('nike-air-zoom-pegasus-41');
  const [imageFile, setImageFile] = useState(null);
  const [imageUploadError, setImageUploadError] = useState('');
  const [imageUploadSuccess, setImageUploadSuccess] = useState(false);
  const [uploadedProductId, setUploadedProductId] = useState('');
  const [isUploadingImage, setIsUploadingImage] = useState(false);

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
    const example = API_EXAMPLES[Number(event.target.value)];
    if (!example) return;
    setRequestForm((current) => ({
      ...current,
      method: example.method,
      path: example.path,
      body: example.body ? JSON.stringify(example.body, null, 2) : '',
    }));
    setResponse(null);
    setRequestError('');
  };

  const uploadProductImage = async (event) => {
    event.preventDefault();
    setImageUploadError('');
    setImageUploadSuccess(false);
    setUploadedProductId('');
    setResponse(null);

    const productId = imageProductId.trim();
    if (!productId) {
      setImageUploadError('Nhập ID sản phẩm cần cập nhật ảnh.');
      return;
    }
    if (!imageFile) {
      setImageUploadError('Chọn một file ảnh trước khi upload.');
      return;
    }
    if (!imageFile.type.startsWith('image/')) {
      setImageUploadError('File đã chọn không phải định dạng ảnh.');
      return;
    }
    if (imageFile.size > MAX_IMAGE_FILE_SIZE) {
      setImageUploadError('Ảnh vượt quá giới hạn 1 MB.');
      return;
    }

    setIsUploadingImage(true);
    const startedAt = performance.now();
    try {
      const image = await readFileAsDataUrl(imageFile);
      const result = await fetch(`/api/products/${encodeURIComponent(productId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image }),
      });
      const nextResponse = await readResponse(result, startedAt);
      setResponse(nextResponse);
      if (!result.ok) {
        const message = nextResponse.data?.error || `HTTP ${result.status}`;
        setImageUploadError(`Upload không thành công: ${message}`);
        return;
      }
      dispatch(catalogApi.util.invalidateTags(['Products']));
      setImageUploadSuccess(true);
      setUploadedProductId(productId);
    } catch (error) {
      setImageUploadError(`Không thể lưu ảnh: ${error.message}`);
    } finally {
      setIsUploadingImage(false);
    }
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
        /^\/api\/products(?:\/|$)/.test(url.pathname)
      ) {
        dispatch(catalogApi.util.invalidateTags(['Products']));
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

        <section className="api-docs-image-upload">
          <div>
            <h2>Upload ảnh sản phẩm (demo)</h2>
            <p className="api-docs-note">
              File được chuyển thành Data URL và lưu trong LocalStorage của trình duyệt này.
              Giới hạn 1 MB mỗi ảnh; không upload lên server.
            </p>
          </div>
          <form className="api-docs-image-form" onSubmit={uploadProductImage}>
            <label>
              ID sản phẩm
              <input
                className="input api-docs-mono"
                value={imageProductId}
                onChange={(event) => setImageProductId(event.target.value)}
                required
              />
            </label>
            <label>
              Chọn ảnh
              <input
                className="input"
                type="file"
                accept="image/*"
                onChange={(event) => {
                  setImageFile(event.target.files?.[0] ?? null);
                  setImageUploadError('');
                  setImageUploadSuccess(false);
                }}
              />
            </label>
            <button type="submit" className="btn btn--dark" disabled={isUploadingImage || isSending}>
              {isUploadingImage ? 'Đang lưu ảnh...' : 'Upload ảnh'}
            </button>
            {imageUploadError && <p className="form-error" role="alert">{imageUploadError}</p>}
            {imageUploadSuccess && (
              <p className="api-docs-upload-success" role="status">
                Đã lưu ảnh vào mock data; danh mục đang được cập nhật tự động.
                {' '}
                <a href={`/products/${encodeURIComponent(uploadedProductId)}`}>
                  Mở trang sản phẩm
                </a>
              </p>
            )}
          </form>
        </section>

        <form className="api-docs-request form" onSubmit={sendRequest}>
          <label>
            Ví dụ endpoint
            <select className="input" defaultValue="" onChange={applyExample}>
              <option value="" disabled>Chọn endpoint mẫu</option>
              {API_EXAMPLES.map((example, index) => (
                <option key={`${example.method}-${example.path}`} value={index}>
                  {example.method} {example.path} — {example.label}
                </option>
              ))}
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
            <button type="submit" className="btn btn--dark" disabled={isSending || isUploadingImage}>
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
