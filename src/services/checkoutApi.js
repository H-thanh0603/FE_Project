import { catalogApi } from './productService.js';

export const checkoutApi = catalogApi.injectEndpoints({
  endpoints: (builder) => ({
    getCheckoutQuote: builder.query({
      query: ({ ownerId: _ownerId, shippingId }) =>
        `checkout/quote?shippingId=${encodeURIComponent(shippingId)}`,
      providesTags: (_result, _error, { ownerId }) => [{ type: 'Cart', id: ownerId }],
    }),
    createInventoryReservation: builder.mutation({
      query: ({ ownerId: _ownerId, idempotencyKey, quoteFingerprint, shippingId }) => ({
        url: 'inventory/reservations',
        method: 'POST',
        headers: { 'Idempotency-Key': idempotencyKey },
        body: { quoteFingerprint, shippingId },
      }),
      invalidatesTags: (result) => (result ? ['Products'] : []),
    }),
  }),
});

export const {
  useGetCheckoutQuoteQuery,
  useCreateInventoryReservationMutation,
} = checkoutApi;
