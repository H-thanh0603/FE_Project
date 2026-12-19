import { catalogApi } from './productService.js';

export const reviewsApi = catalogApi.injectEndpoints({
  endpoints: (builder) => ({
    getReviews: builder.query({
      query: (productId) => `reviews?productId=${encodeURIComponent(productId)}`,
      providesTags: (_result, _error, productId) => [{ type: 'Review', id: productId }],
    }),
    addReview: builder.mutation({
      query: (body) => ({
        url: 'reviews',
        method: 'POST',
        body,
      }),
      invalidatesTags: (_result, _error, { productId }) => [
        { type: 'Review', id: productId },
        'Products',
      ],
    }),
  }),
});

export const { useGetReviewsQuery, useAddReviewMutation } = reviewsApi;
