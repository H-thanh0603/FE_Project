import { getApiBaseUrl } from './apiConfig.js';

function readSessionToken() {
  const raw =
    globalThis.localStorage?.getItem('shoe_store_session') ||
    globalThis.sessionStorage?.getItem('shoe_store_session');
  if (!raw) return null;

  try {
    return JSON.parse(raw)?.token || null;
  } catch {
    return null;
  }
}

async function requestAddresses(path, { method = 'GET', body } = {}) {
  const token = readSessionToken();
  if (!token) throw new Error('Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại.');

  const response = await fetch(`${getApiBaseUrl()}addresses${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  let data;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  if (!response.ok) {
    throw new Error(data?.error || 'Không thể cập nhật sổ địa chỉ.');
  }
  if (!Array.isArray(data)) {
    throw new Error('Phản hồi sổ địa chỉ từ fake API không hợp lệ.');
  }
  return data;
}

export function getAddresses() {
  return requestAddresses('');
}

export function createAddress(address) {
  return requestAddresses('', { method: 'POST', body: address });
}

export function updateAddress(addressId, changes) {
  return requestAddresses(`/${encodeURIComponent(addressId)}`, {
    method: 'PUT',
    body: changes,
  });
}

export function deleteAddress(addressId) {
  return requestAddresses(`/${encodeURIComponent(addressId)}`, { method: 'DELETE' });
}

export function setDefaultAddress(addressId) {
  return requestAddresses(`/${encodeURIComponent(addressId)}/default`, {
    method: 'PATCH',
  });
}
