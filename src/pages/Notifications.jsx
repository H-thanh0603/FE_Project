import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useNotifications } from '../context/NotificationContext';
import { useToast } from '../context/ToastContext';
import Loading from '../components/common/Loading/Loading';
import useDocumentTitle from '../hooks/useDocumentTitle';
import './Notifications.css';

function getNotificationPermission() {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return window.Notification.permission;
}

/** Danh sách thông báo theo tài khoản, tải từ fake API. */
export default function Notifications() {
  useDocumentTitle('Thông báo');
  const {
    notifications,
    unreadCount,
    isLoading,
    isError,
    error,
    refetch,
    markRead,
    markAllRead,
    removeNotification,
    clearNotifications,
  } = useNotifications();
  const { showToast } = useToast();
  const [filter, setFilter] = useState('all');
  const [actionError, setActionError] = useState('');
  const [permission, setPermission] = useState(getNotificationPermission);

  const visibleNotifications = useMemo(
    () => (filter === 'unread'
      ? notifications.filter((item) => !item.read)
      : notifications),
    [filter, notifications],
  );

  const runAction = async (action) => {
    setActionError('');
    const result = await action();
    if (!result?.ok) setActionError(result?.error || 'Không thể thực hiện thao tác.');
  };

  const handleOpenLink = (item) => {
    if (!item.read) runAction(() => markRead(item.id));
  };

  const handleEnableDeviceNotifications = async () => {
    if (permission === 'unsupported') {
      showToast('Trình duyệt hiện tại không hỗ trợ thông báo đẩy.', 'info');
      return;
    }
    if (permission === 'denied') {
      showToast('Thông báo đang bị chặn trong cài đặt trình duyệt.', 'error');
      return;
    }
    if (permission === 'granted') {
      showToast('Thông báo trên thiết bị đã được bật.', 'success');
      return;
    }

    try {
      const next = await window.Notification.requestPermission();
      setPermission(next);
      if (next === 'granted') {
        showToast('Đã bật thông báo trên thiết bị.', 'success');
      } else if (next === 'denied') {
        showToast('Bạn đã tắt quyền nhận thông báo trên trình duyệt.', 'info');
      }
    } catch {
      showToast('Không thể yêu cầu quyền thông báo lúc này.', 'error');
    }
  };

  if (isLoading) {
    return (
      <div className="container">
        <div className="page">
          <Loading message="Đang tải thông báo..." />
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="container">
        <div className="page">
          <div>
            <div className="eyebrow">Cập nhật mới nhất</div>
            <h1 className="section-title">Thông Báo</h1>
          </div>
          <div className="empty-state">
            <span className="icon">error</span>
            <p>{error}</p>
            <button type="button" className="btn btn--dark" onClick={refetch}>
              Thử lại
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container">
      <div className="page noti-page">
        <div className="noti-header">
          <div>
            <div className="eyebrow">Cập nhật mới nhất</div>
            <h1 className="section-title">Thông Báo</h1>
          </div>

          {permission !== 'unsupported' && (
            <button
              type="button"
              className={`btn noti-push-btn ${
                permission === 'granted' ? 'noti-push-btn--enabled' : 'btn--outline'
              }`}
              onClick={handleEnableDeviceNotifications}
            >
              <span className="icon" aria-hidden="true">
                {permission === 'granted'
                  ? 'notifications_active'
                  : permission === 'denied'
                    ? 'notifications_off'
                    : 'notification_add'}
              </span>
              {permission === 'granted'
                ? 'Đã bật thông báo trên máy'
                : permission === 'denied'
                  ? 'Thông báo đang bị chặn'
                  : 'Bật thông báo trên máy'}
            </button>
          )}
        </div>

        {actionError && (
          <p className="form-error" role="alert">{actionError}</p>
        )}

        {notifications.length === 0 ? (
          <div className="empty-state">
            <span className="icon">notifications</span>
            <p>Bạn chưa có thông báo nào.</p>
            <Link to="/products" className="btn btn--dark">
              Mua sắm ngay
            </Link>
          </div>
        ) : (
          <>
            <div className="noti-toolbar">
              <div className="noti-tabs" role="tablist" aria-label="Lọc thông báo">
                <button
                  type="button"
                  role="tab"
                  aria-selected={filter === 'all'}
                  className={`noti-tab${filter === 'all' ? ' is-active' : ''}`}
                  onClick={() => setFilter('all')}
                >
                  Tất cả
                  <span className="noti-tab-count">{notifications.length}</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={filter === 'unread'}
                  className={`noti-tab${filter === 'unread' ? ' is-active' : ''}`}
                  onClick={() => setFilter('unread')}
                >
                  Chưa đọc
                  <span className="noti-tab-count">{unreadCount}</span>
                </button>
              </div>

              <div className="noti-actions-group">
                <button
                  type="button"
                  className="btn btn--outline noti-action-btn"
                  onClick={() => runAction(markAllRead)}
                  disabled={unreadCount === 0}
                >
                  <span className="icon" aria-hidden="true">done_all</span>
                  Đánh dấu đã đọc
                </button>
                <button
                  type="button"
                  className="btn btn--dark noti-action-btn"
                  onClick={() => runAction(clearNotifications)}
                >
                  <span className="icon" aria-hidden="true">delete_sweep</span>
                  Xóa tất cả
                </button>
              </div>
            </div>

            {visibleNotifications.length === 0 ? (
              <div className="empty-state">
                <span className="icon">mark_email_read</span>
                <p>Không còn thông báo chưa đọc.</p>
                <button
                  type="button"
                  className="btn btn--outline"
                  onClick={() => setFilter('all')}
                >
                  Xem tất cả thông báo
                </button>
              </div>
            ) : (
              <ul className="noti-list">
                {visibleNotifications.map((item) => (
                  <li
                    key={item.id}
                    className={`noti-item${item.read ? '' : ' noti-item--unread'}`}
                  >
                    <span className="noti-icon icon" aria-hidden="true">
                      {item.read ? 'notifications_none' : 'notifications_active'}
                    </span>

                    <div className="noti-body">
                      <div className="noti-title-row">
                        <p className="noti-title">{item.title}</p>
                        {!item.read && <span className="noti-unread-dot" aria-label="Chưa đọc" />}
                      </div>
                      <p className="noti-message">{item.message}</p>
                      <span className="noti-time">
                        {new Date(item.createdAt).toLocaleString('vi-VN')}
                      </span>
                    </div>

                    <div className="noti-item-actions">
                      {!item.read && (
                        <button
                          type="button"
                          className="noti-icon-btn"
                          onClick={() => runAction(() => markRead(item.id))}
                          title="Đánh dấu đã đọc"
                          aria-label={`Đánh dấu đã đọc: ${item.title}`}
                        >
                          <span className="icon" aria-hidden="true">check</span>
                        </button>
                      )}
                      {item.link && (
                        <Link
                          to={item.link}
                          className="noti-view-btn"
                          onClick={() => handleOpenLink(item)}
                        >
                          Xem
                          <span className="icon" aria-hidden="true">arrow_forward</span>
                        </Link>
                      )}
                      <button
                        type="button"
                        className="noti-icon-btn noti-icon-btn--danger"
                        onClick={() => runAction(() => removeNotification(item.id))}
                        title="Xóa thông báo"
                        aria-label={`Xóa thông báo: ${item.title}`}
                      >
                        <span className="icon" aria-hidden="true">close</span>
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </div>
  );
}
