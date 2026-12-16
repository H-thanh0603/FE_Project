import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
} from 'react';
import { useAuth } from './AuthContext';
import { STORAGE_KEYS } from '../utils/constants';
import {
  useClearNotificationsMutation,
  useCreateNotificationMutation,
  useDeleteNotificationMutation,
  useGetNotificationsQuery,
  useImportNotificationsMutation,
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
} from '../services/notificationService';

/**
 * Thông báo được quản lý bởi fake API theo từng tài khoản.
 * Realtime chỉ mô phỏng bằng polling + storage event giữa các tab.
 */
const NotificationContext = createContext(null);
const EMPTY_NOTIFICATIONS = [];
const POLLING_INTERVAL = 15000;

function readLegacyNotifications(ownerId) {
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEYS.NOTIFICATIONS);
    if (!raw) return [];
    const store = JSON.parse(raw);
    if (!store || Array.isArray(store) || typeof store !== 'object') return [];
    const list = store[ownerId];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function removeLegacyNotifications(ownerId) {
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEYS.NOTIFICATIONS);
    if (!raw) return;
    const store = JSON.parse(raw);
    if (!store || Array.isArray(store) || typeof store !== 'object') return;
    delete store[ownerId];
    if (Object.keys(store).length === 0) {
      globalThis.localStorage?.removeItem(STORAGE_KEYS.NOTIFICATIONS);
    } else {
      globalThis.localStorage?.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(store));
    }
  } catch {
    /* Bỏ qua dữ liệu LocalStorage hỏng. */
  }
}

function getErrorMessage(error) {
  return error?.data?.error || error?.error || 'Không thể tải thông báo. Vui lòng thử lại.';
}

function showDeviceNotification(title, body) {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (window.Notification.permission !== 'granted') return;
  try {
    new window.Notification(title, {
      body,
      icon: '/icons/pwa-192x192.png',
      badge: '/icons/pwa-192x192.png',
    });
  } catch {
    // Một số trình duyệt mobile yêu cầu ServiceWorkerRegistration.showNotification
  }
}

export function NotificationProvider({ children }) {
  const { user, loading: authLoading } = useAuth();
  const ownerId = user ? user.id ?? user.email?.toLowerCase() ?? null : null;
  const migratedOwnersRef = useRef(new Set());

  const {
    data,
    isLoading: isQueryLoading,
    isFetching,
    isError: isQueryError,
    error: queryError,
    refetch,
  } = useGetNotificationsQuery(ownerId, {
    skip: authLoading || !ownerId,
    pollingInterval: ownerId ? POLLING_INTERVAL : 0,
    refetchOnFocus: true,
    refetchOnReconnect: true,
    refetchOnMountOrArgChange: true,
  });

  const [createNotification] = useCreateNotificationMutation();
  const [importNotifications] = useImportNotificationsMutation();
  const [markNotificationRead] = useMarkNotificationReadMutation();
  const [markAllNotificationsRead] = useMarkAllNotificationsReadMutation();
  const [deleteNotificationMutation] = useDeleteNotificationMutation();
  const [clearNotificationsMutation] = useClearNotificationsMutation();

  const notifications = ownerId && !authLoading ? data ?? EMPTY_NOTIFICATIONS : EMPTY_NOTIFICATIONS;
  const unreadCount = useMemo(
    () => notifications.filter((item) => !item.read).length,
    [notifications],
  );

  // Đồng bộ thông báo khi tab khác ghi dữ liệu fake API hoặc dữ liệu legacy.
  useEffect(() => {
    if (!ownerId) return undefined;
    const handleStorage = (event) => {
      if (event.key === STORAGE_KEYS.MOCK_DB || event.key === STORAGE_KEYS.NOTIFICATIONS) {
        refetch();
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [ownerId, refetch]);

  // Chuyển thông báo LocalStorage của phiên bản cũ sang fake API một lần.
  useEffect(() => {
    if (authLoading || !ownerId || migratedOwnersRef.current.has(ownerId)) return undefined;
    migratedOwnersRef.current.add(ownerId);

    const legacy = readLegacyNotifications(ownerId)
      .filter((item) => (
        item &&
        typeof item.title === 'string' && item.title.trim() &&
        typeof item.message === 'string' && item.message.trim()
      ))
      .slice(0, 50)
      .map((item) => ({
        title: item.title.trim(),
        message: item.message.trim(),
        link: typeof item.link === 'string' ? item.link : null,
        type: typeof item.type === 'string' ? item.type : 'legacy',
        read: item.read === true,
        createdAt: item.createdAt,
      }));

    if (legacy.length === 0) return undefined;

    importNotifications(legacy)
      .unwrap()
      .then(() => removeLegacyNotifications(ownerId))
      .catch(() => {
        migratedOwnersRef.current.delete(ownerId);
      });

    return undefined;
  }, [authLoading, ownerId, importNotifications]);

  const pushNotification = useCallback(
    async ({ title, message, link = null, type = 'system' }) => {
      if (!ownerId) {
        return { ok: false, error: 'Vui lòng đăng nhập để nhận thông báo.' };
      }
      try {
        const notification = await createNotification({
          title,
          message,
          link,
          type,
        }).unwrap();
        showDeviceNotification(title, message);
        return { ok: true, notification };
      } catch (err) {
        return { ok: false, error: getErrorMessage(err) };
      }
    },
    [ownerId, createNotification],
  );

  const markRead = useCallback(
    async (id) => {
      if (!id) return { ok: false, error: 'Thiếu ID thông báo.' };
      try {
        await markNotificationRead(id).unwrap();
        return { ok: true };
      } catch (err) {
        return { ok: false, error: getErrorMessage(err) };
      }
    },
    [markNotificationRead],
  );

  const markAllRead = useCallback(async () => {
    try {
      await markAllNotificationsRead().unwrap();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: getErrorMessage(err) };
    }
  }, [markAllNotificationsRead]);

  const removeNotification = useCallback(
    async (id) => {
      if (!id) return { ok: false, error: 'Thiếu ID thông báo.' };
      try {
        await deleteNotificationMutation(id).unwrap();
        return { ok: true };
      } catch (err) {
        return { ok: false, error: getErrorMessage(err) };
      }
    },
    [deleteNotificationMutation],
  );

  const clearNotifications = useCallback(async () => {
    try {
      await clearNotificationsMutation().unwrap();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: getErrorMessage(err) };
    }
  }, [clearNotificationsMutation]);

  const isLoading = authLoading || (Boolean(ownerId) && isQueryLoading);
  const isError = Boolean(ownerId) && !authLoading && isQueryError;
  const errorMessage = isError ? getErrorMessage(queryError) : '';

  const value = useMemo(
    () => ({
      notifications,
      unreadCount,
      isLoading,
      isFetching,
      isError,
      error: errorMessage,
      refetch,
      pushNotification,
      markRead,
      markAllRead,
      removeNotification,
      clearNotifications,
    }),
    [
      notifications,
      unreadCount,
      isLoading,
      isFetching,
      isError,
      errorMessage,
      refetch,
      pushNotification,
      markRead,
      markAllRead,
      removeNotification,
      clearNotifications,
    ],
  );

  return (
    <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotifications phải được dùng bên trong <NotificationProvider>');
  }
  return context;
}
