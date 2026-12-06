import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';

const fetchApi = fetchBaseQuery({ baseUrl: `${import.meta.env?.BASE_URL ?? '/'}api/`, timeout: 10000 });

export const catalogApi = createApi({
  reducerPath: 'catalogApi',
  tagTypes: ['Order', 'Review', 'Coupon'],
  baseQuery: async (args, api, extraOptions) => {
    const result = await fetchApi(args, api, extraOptions);
    if (result.error) return result;
    const url = typeof args === 'string' ? args : args?.url;
    if (url !== 'products' && url !== 'brands') {
      return result;
    }
    const valid = Array.isArray(result.data) && result.data.every((item) =>
      item && typeof item.id === 'string' && typeof item.name === 'string' &&
      (url !== 'products' || (
        typeof item.brandId === 'string' && typeof item.category === 'string' &&
        Number.isFinite(item.price) && item.price >= 0 &&
        Array.isArray(item.tags) && item.tags.every((tag) => typeof tag === 'string') &&
        Array.isArray(item.sizes) && item.sizes.every(Number.isFinite) &&
        Array.isArray(item.colors) && item.colors.every((color) => typeof color === 'string')
      )),
    );
    return valid ? result : { error: { status: 'CUSTOM_ERROR', error: 'Dữ liệu danh mục không hợp lệ.' } };
  },
  endpoints: (builder) => ({
    getProducts: builder.query({ query: () => 'products' }),
    getBrands: builder.query({ query: () => 'brands' }),
  }),
});

export const { useGetProductsQuery, useGetBrandsQuery } = catalogApi;
