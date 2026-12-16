import { catalogApi } from './productService.js';

export const ordersApi = catalogApi.injectEndpoints({
  endpoints: (builder) => ({
    getOrders: builder.query({
      query: (userId) => (
        userId ? `orders?userId=${encodeURIComponent(userId)}` : 'orders'
      ),
      providesTags: (result) => (
        Array.isArray(result)
          ? [
              ...result.map(({ id }) => ({ type: 'Order', id })),
              { type: 'Order', id: 'LIST' },
            ]
          : [{ type: 'Order', id: 'LIST' }]
      ),
    }),
    getOrderById: builder.query({
      query: ({ id, userId }) => (
        userId
          ? `orders/${encodeURIComponent(id)}?userId=${encodeURIComponent(userId)}`
          : `orders/${encodeURIComponent(id)}`
      ),
      providesTags: (_result, _error, { id }) => [{ type: 'Order', id }],
    }),
    createOrder: builder.mutation({
      query: ({ idempotencyKey, ...body }) => ({
        url: 'orders',
        method: 'POST',
        ...(idempotencyKey ? { headers: { 'Idempotency-Key': idempotencyKey } } : {}),
        body,
      }),
      invalidatesTags: (result, _error, { userId }) => (
        result
          ? [
              { type: 'Order', id: 'LIST' },
              { type: 'Coupon', id: 'LIST' },
              'Products',
              ...(userId ? [{ type: 'Cart', id: userId }] : [{ type: 'Cart' }]),
            ]
          : []
      ),
    }),
    updateOrderStatus: builder.mutation({
      query: ({ id, status, userId }) => ({
        url: `orders/${encodeURIComponent(id)}/status`,
        method: 'PATCH',
        body: { status, ...(userId ? { userId } : {}) },
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'Order', id },
        { type: 'Order', id: 'LIST' },
        'Products',
      ],
    }),
  }),
});

export const {
  useGetOrdersQuery,
  useGetOrderByIdQuery,
  useCreateOrderMutation,
  useUpdateOrderStatusMutation,
} = ordersApi;
