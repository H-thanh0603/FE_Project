import assert from 'node:assert/strict';
import { test } from 'node:test';
import matchesProductSearch from './matchesProductSearch.js';

test('tìm theo tên thương hiệu trả về tất cả sản phẩm của thương hiệu, không tìm theo SKU', () => {
  const products = Array.from({ length: 10 }, (_, index) => ({
    id: `kinetic-${index}`,
    name: `Mẫu giày ${index}`,
    brandId: 'kinetic',
    sku: `KNT-${index}`,
  }));
  const skuOnlyProduct = {
    id: 'nike-1',
    name: 'Giày chạy bộ',
    brandId: 'nike',
    sku: 'KINETIC-001',
  };

  assert.equal(
    products.filter((product) => matchesProductSearch(product, 'kinetic', 'KINETIC')).length,
    10,
  );
  assert.equal(matchesProductSearch(skuOnlyProduct, 'kinetic', 'Nike'), false);
  assert.equal(matchesProductSearch(products[0], 'mẫu giày', 'KINETIC'), true);
});
