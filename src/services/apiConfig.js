/**
 * Cấu hình endpoint API và chế độ MSW mock qua biến môi trường Vite.
 *
 * - VITE_API_BASE_URL: URL backend thật (vd: https://api.example.com/api). Để trống -> dùng /api/ cục bộ.
 * - VITE_USE_MOCK_API: 'false' để tắt MSW khi nối backend thật; mặc định bật cho bản demo FE.
 */

export function getApiBaseUrl(env = import.meta.env) {
  const configured = typeof env?.VITE_API_BASE_URL === 'string'
    ? env.VITE_API_BASE_URL.trim()
    : '';
  if (configured) {
    return configured.endsWith('/') ? configured : `${configured}/`;
  }
  const base = env?.BASE_URL ?? '/';
  return `${base.endsWith('/') ? base : `${base}/`}api/`;
}

export function isMockApiEnabled(env = import.meta.env) {
  const flag = env?.VITE_USE_MOCK_API;
  if (flag === undefined || flag === null || flag === '') return true;
  return String(flag).trim().toLowerCase() !== 'false';
}
