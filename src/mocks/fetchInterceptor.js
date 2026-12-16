let cachedDefaultMockRequest = null;

async function getDefaultMockRequest() {
  if (!cachedDefaultMockRequest) {
    const mod = await import('../services/mockApi.js');
    cachedDefaultMockRequest = mod.request;
  }
  return cachedDefaultMockRequest;
}

function normalizeBaseUrl(baseUrl = '/') {
  if (!baseUrl) return '/';
  const withLeading = baseUrl.startsWith('/') ? baseUrl : `/${baseUrl}`;
  return withLeading.endsWith('/') ? withLeading : `${withLeading}/`;
}

function createAbortError() {
  if (typeof DOMException !== 'undefined') {
    return new DOMException('The operation was aborted.', 'AbortError');
  }
  const err = new Error('The operation was aborted.');
  err.name = 'AbortError';
  return err;
}

async function extractBody(input, init, method) {
  if (method === 'GET' || method === 'HEAD') return undefined;
  if (init && init.body !== undefined) {
    if (init.body === null) return undefined;
    if (typeof init.body === 'string') return init.body;
    return new Response(init.body).text();
  }
  if (typeof Request !== 'undefined' && input instanceof Request) {
    const text = await input.clone().text();
    return text === '' ? undefined : text;
  }
  return undefined;
}

function extractHeaders(input, init) {
  const merged = new Headers();
  if (typeof Request !== 'undefined' && input instanceof Request) {
    input.headers.forEach((value, key) => merged.set(key, value));
  }
  if (init?.headers) {
    new Headers(init.headers).forEach((value, key) => merged.set(key, value));
  }
  return Object.fromEntries(merged.entries());
}

/**
 * Chặn các lời gọi fetch tới `${origin}${baseUrl}api/*` ngay trong ứng dụng
 * và định tuyến trực tiếp sang `mockApi.request` thay vì chiếm Service Worker gốc.
 * Nhờ đó Service Worker của PWA hoạt động độc lập, chạy được cả offline lẫn không cần HTTPS.
 */
export function installMockFetch({
  target = globalThis,
  origin = globalThis.location?.origin || 'http://localhost',
  baseUrl = '/',
  mockRequest = null,
} = {}) {
  const originalFetch = target.fetch?.bind(target);
  if (!originalFetch) {
    return () => {};
  }

  const normalizedBase = normalizeBaseUrl(baseUrl);
  const apiPrefix = `${normalizedBase}api/`;

  const interceptedFetch = async (input, init) => {
    const rawUrl = typeof Request !== 'undefined' && input instanceof Request ? input.url : String(input);
    let parsedUrl;
    try {
      parsedUrl = new URL(rawUrl, origin);
    } catch {
      return originalFetch(input, init);
    }

    if (parsedUrl.origin !== origin || !parsedUrl.pathname.startsWith(apiPrefix)) {
      return originalFetch(input, init);
    }

    const signal = init?.signal || (typeof Request !== 'undefined' && input instanceof Request ? input.signal : undefined);
    if (signal?.aborted) {
      throw createAbortError();
    }

    const method = (
      init?.method ||
      (typeof Request !== 'undefined' && input instanceof Request ? input.method : 'GET')
    ).toUpperCase();
    const headers = extractHeaders(input, init);
    const body = await extractBody(input, init, method);
    const apiPath = `/${parsedUrl.pathname.slice(normalizedBase.length)}${parsedUrl.search}`;

    const handler = mockRequest || await getDefaultMockRequest();
    const result = await handler({
      method,
      url: apiPath,
      body,
      headers,
    });

    if (signal?.aborted) {
      throw createAbortError();
    }

    return new Response(result.status === 204 ? null : result.raw, {
      status: result.status,
      headers: { 'Content-Type': 'application/json' },
    });
  };

  target.fetch = interceptedFetch;

  return () => {
    if (target.fetch === interceptedFetch) {
      target.fetch = originalFetch;
    }
  };
}

/** Gỡ bỏ mockServiceWorker.js cũ (nếu còn đăng ký trong trình duyệt) để tránh xung đột với PWA SW. */
export async function unregisterLegacyMockWorker() {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  try {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(
      registrations
        .filter((reg) => reg.active?.scriptURL?.endsWith('mockServiceWorker.js'))
        .map((reg) => reg.unregister()),
    );
  } catch {
    // Bỏ qua nếu môi trường không cho truy cập ServiceWorker (vd: private mode)
  }
}
