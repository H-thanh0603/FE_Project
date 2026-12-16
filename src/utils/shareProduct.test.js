import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildProductShareUrl,
  resolveInitialSize,
  shareProductLink,
} from './shareProduct.js';

test('buildProductShareUrl đính kèm color và size hợp lệ vào deep-link sản phẩm', () => {
  const url = buildProductShareUrl({
    origin: 'https://kinetic.shop',
    productId: 'kinetic-nitro-runner',
    color: 'Carbon Stealth',
    size: 42,
  });
  assert.equal(
    url,
    'https://kinetic.shop/products/kinetic-nitro-runner?color=Carbon+Stealth&size=42',
  );

  const plainUrl = buildProductShareUrl({
    origin: 'https://kinetic.shop',
    productId: 'kinetic-nitro-runner',
  });
  assert.equal(plainUrl, 'https://kinetic.shop/products/kinetic-nitro-runner');
});

test('resolveInitialSize ưu tiên size hợp lệ từ URL, không hợp lệ thì chọn size còn hàng đầu tiên', () => {
  const sizes = [39, 40, 41, 42];
  const stockMap = { 39: 0, 40: 3, 41: 2, 42: 0 };

  assert.equal(resolveInitialSize(sizes, stockMap, '42'), 42);
  assert.equal(resolveInitialSize(sizes, stockMap, '99'), 40);
  assert.equal(resolveInitialSize(sizes, stockMap, null), 40);
});

test('shareProductLink dùng Web Share API trước, hủy trả cancelled, không có thì fallback clipboard', async () => {
  let sharedPayload = null;
  const sharedRes = await shareProductLink({
    title: 'KINETIC Nitro',
    text: 'Size 42',
    url: 'https://kinetic.shop/products/p1?size=42',
    nav: {
      share: async (payload) => {
        sharedPayload = payload;
      },
    },
  });
  assert.deepEqual(sharedRes, { mode: 'shared' });
  assert.equal(sharedPayload.url, 'https://kinetic.shop/products/p1?size=42');

  const cancelledRes = await shareProductLink({
    title: 'KINETIC Nitro',
    text: 'Size 42',
    url: 'https://kinetic.shop/products/p1?size=42',
    nav: {
      share: async () => {
        const err = new Error('cancelled');
        err.name = 'AbortError';
        throw err;
      },
    },
  });
  assert.deepEqual(cancelledRes, { mode: 'cancelled' });

  let copiedText = '';
  const copiedRes = await shareProductLink({
    title: 'KINETIC Nitro',
    text: 'Size 42',
    url: 'https://kinetic.shop/products/p1?size=42',
    nav: {
      clipboard: {
        writeText: async (value) => {
          copiedText = value;
        },
      },
    },
  });
  assert.deepEqual(copiedRes, { mode: 'copied' });
  assert.equal(copiedText, 'https://kinetic.shop/products/p1?size=42');
});
