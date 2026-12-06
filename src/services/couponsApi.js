import { catalogApi } from './productService.js';

export const couponsApi = catalogApi.injectEndpoints({
  endpoints: (builder) => ({
    getCoupons: builder.query({
      query: () => 'coupons',
      providesTags: [{ type: 'Coupon', id: 'LIST' }],
    }),
    validateCoupon: builder.mutation({
      query: ({ code, subtotal }) => ({
        url: 'coupons/validate',
        method: 'POST',
        body: { code, subtotal },
      }),
    }),
  }),
});

export const { useGetCouponsQuery, useValidateCouponMutation } = couponsApi;
