import { catalogApi } from './productService.js';

const notificationListTag = { type: 'Notification', id: 'LIST' };

export const notificationsApi = catalogApi.injectEndpoints({
  endpoints: (builder) => ({
    getNotifications: builder.query({
      query: () => 'notifications',
      providesTags: (result, _error, ownerId) => [
        { type: 'Notification', id: ownerId ?? 'GUEST' },
        ...(Array.isArray(result)
          ? result.map(({ id }) => ({ type: 'Notification', id }))
          : []),
        notificationListTag,
      ],
    }),
    createNotification: builder.mutation({
      query: (body) => ({
        url: 'notifications',
        method: 'POST',
        body,
      }),
      invalidatesTags: [notificationListTag],
    }),
    importNotifications: builder.mutation({
      query: (notifications) => ({
        url: 'notifications/import',
        method: 'POST',
        body: { notifications },
      }),
      invalidatesTags: [notificationListTag],
    }),
    markNotificationRead: builder.mutation({
      query: (id) => ({
        url: `notifications/${encodeURIComponent(id)}/read`,
        method: 'PATCH',
      }),
      invalidatesTags: (_result, _error, id) => [
        { type: 'Notification', id },
        notificationListTag,
      ],
    }),
    markAllNotificationsRead: builder.mutation({
      query: () => ({
        url: 'notifications/read-all',
        method: 'PATCH',
      }),
      invalidatesTags: [notificationListTag],
    }),
    deleteNotification: builder.mutation({
      query: (id) => ({
        url: `notifications/${encodeURIComponent(id)}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_result, _error, id) => [
        { type: 'Notification', id },
        notificationListTag,
      ],
    }),
    clearNotifications: builder.mutation({
      query: () => ({
        url: 'notifications',
        method: 'DELETE',
      }),
      invalidatesTags: [notificationListTag],
    }),
  }),
});

export const {
  useGetNotificationsQuery,
  useCreateNotificationMutation,
  useImportNotificationsMutation,
  useMarkNotificationReadMutation,
  useMarkAllNotificationsReadMutation,
  useDeleteNotificationMutation,
  useClearNotificationsMutation,
} = notificationsApi;
