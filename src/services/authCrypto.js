/**
 * Mô phỏng xác thực dùng Web Crypto API (PBKDF2) — chỉ là demo frontend.
 *
 * Dùng PBKDF2 với 1000 lần lặp (cố ý thấp để chạy nhanh trên browser).
 * Muối 16 byte ngẫu nhiên. Output 32 byte (SHA-256).
 * Base64url cho muối và hash để lưu vào localStorage dễ dàng.
 *
 * CẢNH BÁO: Đây KHÔNG phải bảo mật thật (mọi thứ chạy client-side).
 * Khi có backend, toàn bộ file này được thay bằng API gửi password lên server.
 */

// Base64url helpers (không dùng btoa vì không xử lý Unicode)
function bufferToBase64url(buf) {
  const bytes = new Uint8Array(buf);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64urlToBuffer(str) {
  const base64 = str.replace(/-/g, '+').replace(/_/g, '/');
  const padding = base64.length % 4 === 0 ? '' : '='.repeat(4 - (base64.length % 4));
  const binary = atob(base64 + padding);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

/**
 * Băm password với PBKDF2-SHA256.
 * @param {string} password
 * @returns {Promise<{hash: string, salt: string}>} base64url-encoded
 */
export async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt,
      iterations: 1000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256,
  );
  return {
    hash: bufferToBase64url(bits),
    salt: bufferToBase64url(salt),
  };
}

/**
 * Xác thực password với hash+salt đã lưu.
 * @param {string} password
 * @param {{hash: string, salt: string}} stored
 * @returns {Promise<boolean>}
 */
export async function verifyPassword(password, stored) {
  try {
    const salt = base64urlToBuffer(stored.salt);
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(password),
      'PBKDF2',
      false,
      ['deriveBits'],
    );
    const bits = await crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt,
        iterations: 1000,
        hash: 'SHA-256',
      },
      keyMaterial,
      256,
    );
    return bufferToBase64url(bits) === stored.hash;
  } catch {
    return false;
  }
}