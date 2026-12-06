import { createContext, useContext, useMemo } from 'react';
import { useAuth } from './AuthContext';
import useLocalStorage from '../hooks/useLocalStorage';
import { STORAGE_KEYS } from '../utils/constants';

/**
 * ⚠️ Thông báo trong ứng dụng chỉ MÔ PHỎNG, lưu trong LocalStorage theo từng tài khoản.
 * Được tạo khi đặt đơn hoặc đổi trạng thái đơn; khi có backend cần thay bằng API.
 */
const NotificationContext = createContext(null);

const MAX_NOTIFICATIONS = 20;

export function NotificationProvider({ children }) {
  const { user } = useAuth();
  const [rawStore, setRawStore] = useLocalStorage(STORAGE_KEYS.NOTIFICATIONS, {});
  const notificationMap =
    rawStore && !Array.isArray(rawStore) && typeof rawStore === 'object' ? rawStore : {};
  const ownerId = user ? user.id ?? user.email.toLowerCase() : null;
  const notifications = ownerId ? notificationMap[ownerId] ?? [] : [];

  const updateOwnerList = (updater) => {
    if (!ownerId) return;
    setRawStore((prev) => {
      const base = prev && !Array.isArray(prev) && typeof prev === 'object' ? prev : {};
      const current = base[ownerId] ?? [];
      return {
        ...base,
        [ownerId]: updater(current),
      };
    });
  };

  /** Thêm thông báo mới lên đầu danh sách, giữ tối đa MAX_NOTIFICATIONS mục */
  const pushNotification = ({ title, message, link = null }) =>
    updateOwnerList((prev) =>
      [
        {
          id: `noti-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          title,
          message,
          link,
          read: false,
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ].slice(0, MAX_NOTIFICATIONS),
    );

  const markAllRead = () =>
    updateOwnerList((prev) => prev.map((item) => ({ ...item, read: true })));

  const clearNotifications = () => updateOwnerList(() => []);

  const value = useMemo(
    () => ({
      notifications,
      unreadCount: notifications.filter((item) => !item.read).length,
      pushNotification,
      markAllRead,
      clearNotifications,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [notifications, ownerId],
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
