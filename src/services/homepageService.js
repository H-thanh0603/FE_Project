import { catalogApi } from './productService.js';

export const homepageApi = catalogApi.injectEndpoints({
  endpoints: (builder) => ({
    getHomepage: builder.query({
      query: () => 'homepage',
      providesTags: ['Homepage', 'Products'],
    }),
    getHotProduct: builder.query({
      query: () => 'products/hot',
      providesTags: ['Products'],
    }),
    subscribeNewsletter: builder.mutation({
      query: (body) => ({
        url: 'newsletter/subscriptions',
        method: 'POST',
        body,
      }),
    }),
  }),
});

export const {
  useGetHomepageQuery,
  useGetHotProductQuery,
  useSubscribeNewsletterMutation,
} = homepageApi;
