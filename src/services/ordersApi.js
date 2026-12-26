import { catalogApi } from './productService.js';

export const ordersApi = catalogApi.injectEndpoints({
  endpoints: (builder) => ({
    getOrders: builder.query({
      query: () => 'orders',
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
      query: ({ id }) => `orders/${encodeURIComponent(id)}`,
      providesTags: (_result, _error, { id }) => [{ type: 'Order', id }],
    }),
    createOrder: builder.mutation({
      query: ({ idempotencyKey, ...body }) => ({
        url: 'orders',
        method: 'POST',
        ...(idempotencyKey ? { headers: { 'Idempotency-Key': idempotencyKey } } : {}),
        body,
      }),
      invalidatesTags: (result) => (
        result
          ? [
              { type: 'Order', id: 'LIST' },
              { type: 'Coupon', id: 'LIST' },
              { type: 'Notification', id: 'LIST' },
              'Products',
              'Cart',
            ]
          : []
      ),
    }),
    updateOrderStatus: builder.mutation({
      query: ({ id, status, developmentTransition }) => ({
        url: `orders/${encodeURIComponent(id)}/status`,
        method: 'PATCH',
        body: {
          status,
          ...(developmentTransition ? { developmentTransition: true } : {}),
        },
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'Order', id },
        { type: 'Order', id: 'LIST' },
        { type: 'Notification', id: 'LIST' },
        'Products',
      ],
    }),
    payOrder: builder.mutation({
      query: ({ id, methodId, simulatedResult }) => ({
        url: `orders/${encodeURIComponent(id)}/payments`,
        method: 'POST',
        body: {
          ...(methodId ? { methodId } : {}),
          simulatedResult,
        },
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'Order', id },
        { type: 'Order', id: 'LIST' },
        { type: 'Notification', id: 'LIST' },
      ],
    }),
    requestOrderReturn: builder.mutation({
      query: ({ id, reason }) => ({
        url: `orders/${encodeURIComponent(id)}/return-request`,
        method: 'POST',
        body: { reason },
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'Order', id },
        { type: 'Order', id: 'LIST' },
        { type: 'Notification', id: 'LIST' },
      ],
    }),
  }),
});

export const {
  useGetOrdersQuery,
  useGetOrderByIdQuery,
  useCreateOrderMutation,
  useUpdateOrderStatusMutation,
  usePayOrderMutation,
  useRequestOrderReturnMutation,
} = ordersApi;
