import { catalogApi } from './productService.js';

export const cartApi = catalogApi.injectEndpoints({
  endpoints: (builder) => ({
    getCart: builder.query({
      query: () => 'cart',
      providesTags: (_result, _error, ownerId) => [{ type: 'Cart', id: ownerId }],
    }),
    addCartItem: builder.mutation({
      query: ({ ownerId: _ownerId, ...body }) => ({
        url: 'cart/items',
        method: 'POST',
        body,
      }),
      invalidatesTags: (_result, _error, { ownerId }) => [{ type: 'Cart', id: ownerId }],
    }),
    updateCartItem: builder.mutation({
      query: ({ ownerId: _ownerId, lineId, quantity }) => ({
        url: `cart/items/${encodeURIComponent(lineId)}`,
        method: 'PATCH',
        body: { quantity },
      }),
      invalidatesTags: (_result, _error, { ownerId }) => [{ type: 'Cart', id: ownerId }],
    }),
    removeCartItem: builder.mutation({
      query: ({ ownerId: _ownerId, lineId }) => ({
        url: `cart/items/${encodeURIComponent(lineId)}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_result, _error, { ownerId }) => [{ type: 'Cart', id: ownerId }],
    }),
    clearRemoteCart: builder.mutation({
      query: ({ ownerId: _ownerId }) => ({ url: 'cart', method: 'DELETE' }),
      invalidatesTags: (_result, _error, { ownerId }) => [{ type: 'Cart', id: ownerId }],
    }),
    applyCartCoupon: builder.mutation({
      query: ({ ownerId: _ownerId, code }) => ({
        url: 'cart/coupon',
        method: 'POST',
        body: { code },
      }),
      invalidatesTags: (_result, _error, { ownerId }) => [{ type: 'Cart', id: ownerId }],
    }),
    removeCartCoupon: builder.mutation({
      query: ({ ownerId: _ownerId }) => ({ url: 'cart/coupon', method: 'DELETE' }),
      invalidatesTags: (_result, _error, { ownerId }) => [{ type: 'Cart', id: ownerId }],
    }),
  }),
});

export const {
  useGetCartQuery,
  useAddCartItemMutation,
  useUpdateCartItemMutation,
  useRemoveCartItemMutation,
  useClearRemoteCartMutation,
  useApplyCartCouponMutation,
  useRemoveCartCouponMutation,
} = cartApi;
