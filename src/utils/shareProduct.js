/**
 * Tạo deep-link sản phẩm giữ nguyên phối màu & kích cỡ đang chọn,
 * và hỗ trợ chia sẻ qua Web Share API (mobile/PWA) hoặc sao chép clipboard.
 */

export function buildProductShareUrl({
  origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost',
  productId,
  color = null,
  size = null,
}) {
  const url = new URL(`/products/${encodeURIComponent(productId)}`, origin);
  if (color) url.searchParams.set('color', String(color));
  if (size !== null && size !== undefined && size !== '') {
    url.searchParams.set('size', String(size));
  }
  return url.toString();
}

export function resolveInitialSize(sizes, stockMap = {}, requestedSize = null) {
  if (!Array.isArray(sizes) || sizes.length === 0) return null;
  if (requestedSize !== null && requestedSize !== undefined && requestedSize !== '') {
    const matched = sizes.find((item) => String(item) === String(requestedSize));
    if (matched !== undefined) return matched;
  }
  return sizes.find((item) => (stockMap[item] ?? 0) > 0) ?? sizes[0] ?? null;
}

function copyViaExecCommand(text) {
  if (typeof document === 'undefined' || !document.body) return false;
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  let copied = false;
  try {
    copied = document.execCommand('copy');
  } catch {
    copied = false;
  } finally {
    document.body.removeChild(textarea);
  }
  return copied;
}

export async function shareProductLink({
  title,
  text,
  url,
  nav = typeof navigator !== 'undefined' ? navigator : null,
}) {
  if (typeof nav?.share === 'function') {
    try {
      await nav.share({ title, text, url });
      return { mode: 'shared' };
    } catch (error) {
      if (error?.name === 'AbortError') {
        return { mode: 'cancelled' };
      }
      // Nếu Web Share bị từ chối bởi môi trường, chuyển sang sao chép link
    }
  }

  if (typeof nav?.clipboard?.writeText === 'function') {
    try {
      await nav.clipboard.writeText(url);
      return { mode: 'copied' };
    } catch {
      // Fallback sang execCommand nếu clipboard API bị chặn
    }
  }

  if (copyViaExecCommand(url)) {
    return { mode: 'copied' };
  }

  return { mode: 'unsupported' };
}
