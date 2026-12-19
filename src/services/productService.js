import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { getApiBaseUrl } from './apiConfig.js';

function readSessionToken() {
  try {
    const raw =
      globalThis.localStorage?.getItem('shoe_store_session') ||
      globalThis.sessionStorage?.getItem('shoe_store_session');
    if (!raw) return null;
    return JSON.parse(raw)?.token || null;
  } catch {
    return null;
  }
}

const fetchApi = fetchBaseQuery({
  baseUrl: getApiBaseUrl(),
  timeout: 10000,
  prepareHeaders: (headers) => {
    const token = readSessionToken();
    if (token && !headers.has('authorization')) {
      headers.set('authorization', `Bearer ${token}`);
    }
    return headers;
  },
});

function isCatalogProduct(item) {
  return Boolean(
    item &&
    typeof item.id === 'string' &&
    typeof item.name === 'string' &&
    typeof item.brandId === 'string' &&
    typeof item.category === 'string' &&
    Number.isFinite(item.price) &&
    item.price >= 0 &&
    Array.isArray(item.tags) &&
    item.tags.every((tag) => typeof tag === 'string') &&
    Array.isArray(item.sizes) &&
    item.sizes.every(Number.isFinite) &&
    Array.isArray(item.colors) &&
    item.colors.every((color) => typeof color === 'string'),
  );
}

function isValidHomepage(data) {
  return Boolean(
    data &&
    typeof data === 'object' &&
    !Array.isArray(data) &&
    data.hero &&
    typeof data.hero.productId === 'string' &&
    Array.isArray(data.hero.titleLines) &&
    data.categories &&
    Array.isArray(data.categories.items) &&
    data.categories.items.every((item) =>
      item &&
      typeof item.category === 'string' &&
      typeof item.name === 'string' &&
      typeof item.badge === 'string',
    ) &&
    data.hotProduct &&
    typeof data.hotProduct === 'object' &&
    data.featured &&
    Array.isArray(data.featured.tabs) &&
    data.tech &&
    Array.isArray(data.tech.hotspots) &&
    Array.isArray(data.trustBadges) &&
    data.community &&
    Array.isArray(data.community.posts) &&
    data.newsletter &&
    typeof data.newsletter === 'object',
  );
}

function isValidHotProduct(data) {
  return Boolean(
    data &&
    typeof data === 'object' &&
    !Array.isArray(data) &&
    (data.product === null || isCatalogProduct(data.product)) &&
    Number.isInteger(data.soldCount) &&
    data.soldCount >= 0 &&
    ['sales', 'bestseller'].includes(data.rankingBasis),
  );
}

export const catalogApi = createApi({
  reducerPath: 'catalogApi',
  tagTypes: ['Order', 'Review', 'Coupon', 'Products', 'Brands', 'Cart', 'Notification', 'Homepage'],
  baseQuery: async (args, api, extraOptions) => {
    const result = await fetchApi(args, api, extraOptions);
    if (result.error) return result;
    const url = typeof args === 'string' ? args : args?.url;
    if (url === 'homepage') {
      return isValidHomepage(result.data)
        ? result
        : { error: { status: 'CUSTOM_ERROR', error: 'Dữ liệu trang chủ không hợp lệ.' } };
    }
    if (url === 'products/hot') {
      return isValidHotProduct(result.data)
        ? result
        : { error: { status: 'CUSTOM_ERROR', error: 'Dữ liệu sản phẩm hot không hợp lệ.' } };
    }
    if (url !== 'products' && url !== 'brands') {
      return result;
    }
    const valid = Array.isArray(result.data) && result.data.every((item) =>
      item && typeof item.id === 'string' && typeof item.name === 'string' &&
      (url !== 'products' || isCatalogProduct(item)),
    );
    return valid ? result : { error: { status: 'CUSTOM_ERROR', error: 'Dữ liệu danh mục không hợp lệ.' } };
  },
  endpoints: (builder) => ({
    getProducts: builder.query({
      query: () => 'products',
      providesTags: ['Products'],
    }),
    getBrands: builder.query({
      query: () => 'brands',
      providesTags: ['Brands'],
    }),
  }),
});

export const { useGetProductsQuery, useGetBrandsQuery } = catalogApi;
