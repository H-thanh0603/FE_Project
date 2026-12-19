import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useNotifications } from '../context/NotificationContext';
import Loading from '../components/common/Loading/Loading';
import useDocumentTitle from '../hooks/useDocumentTitle';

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
  const [filter, setFilter] = useState('all');
  const [actionError, setActionError] = useState('');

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
      <div className="page">
        <div>
          <div className="eyebrow">Cập nhật mới nhất</div>
          <h1 className="section-title">Thông Báo</h1>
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
            <div className="noti-actions">
              <span className="noti-summary">
                {unreadCount > 0
                  ? `${unreadCount} thông báo chưa đọc`
                  : 'Đã đọc hết thông báo'}
              </span>
              <div
                className="noti-filters"
                role="group"
                aria-label="Lọc thông báo"
              >
                <button
                  type="button"
                  className={`product-status-chip${filter === 'all' ? ' selected' : ''}`}
                  aria-pressed={filter === 'all'}
                  onClick={() => setFilter('all')}
                >
                  Tất cả ({notifications.length})
                </button>
                <button
                  type="button"
                  className={`product-status-chip${filter === 'unread' ? ' selected' : ''}`}
                  aria-pressed={filter === 'unread'}
                  onClick={() => setFilter('unread')}
                >
                  Chưa đọc ({unreadCount})
                </button>
              </div>
              <button
                type="button"
                className="btn btn--outline"
                onClick={() => runAction(markAllRead)}
                disabled={unreadCount === 0}
              >
                Đánh dấu tất cả đã đọc
              </button>
              <button
                type="button"
                className="btn btn--dark"
                onClick={() => runAction(clearNotifications)}
              >
                Xóa tất cả
              </button>
            </div>

            {visibleNotifications.length === 0 ? (
              <div className="empty-state">
                <span className="icon">mark_email_read</span>
                <p>Bạn đã đọc hết thông báo chưa đọc.</p>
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
                    <span className="noti-icon icon">notifications</span>
                    <div className="noti-body">
                      <p className="noti-title">{item.title}</p>
                      <p className="noti-message">{item.message}</p>
                      <span className="noti-time">
                        {new Date(item.createdAt).toLocaleString('vi-VN')}
                      </span>
                    </div>
                    <div className="noti-item-actions">
                      {!item.read && (
                        <button
                          type="button"
                          className="order-action-link"
                          onClick={() => runAction(() => markRead(item.id))}
                        >
                          Đánh dấu đã đọc
                        </button>
                      )}
                      {item.link && (
                        <Link
                          to={item.link}
                          className="order-detail-link"
                          onClick={() => handleOpenLink(item)}
                        >
                          Xem
                          <span className="icon">arrow_forward</span>
                        </Link>
                      )}
                      <button
                        type="button"
                        className="order-action-link order-action-link--danger"
                        aria-label={`Xóa thông báo: ${item.title}`}
                        onClick={() => runAction(() => removeNotification(item.id))}
                      >
                        Xóa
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
