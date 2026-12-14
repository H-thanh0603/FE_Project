import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useNotifications } from '../context/NotificationContext';
import useCatalog from '../hooks/useCatalog';
import Loading from '../components/common/Loading/Loading';
import { restoreStockForItems } from '../services/stockService';
import {
  ORDER_STATUS,
  canCancelOrder,
  getNextOrderStatus,
} from '../services/orderService';
import {
  useGetOrderByIdQuery,
  useUpdateOrderStatusMutation,
} from '../services/ordersApi';
import useDocumentTitle from '../hooks/useDocumentTitle';
import formatPrice from '../utils/formatPrice';

const ORDER_STATUSES = {
  pending: { label: 'Đã tiếp nhận', icon: 'receipt_long' },
  confirmed: { label: 'Đã xác nhận', icon: 'fact_check' },
  shipping: { label: 'Đang giao hàng', icon: 'local_shipping' },
  delivered: { label: 'Đã giao hàng', icon: 'check_circle' },
  cancelled: { label: 'Đã hủy', icon: 'cancel' },
};

const ORDER_STATUS_LABELS = {
  pending: 'Đã tiếp nhận',
  confirmed: 'Đã xác nhận',
  shipping: 'Đang giao hàng',
  delivered: 'Đã giao hàng',
  cancelled: 'Đã hủy',
};

function getOrderStatus(order) {
  const status = ORDER_STATUSES[order.status];
  if (status) return status;
  return { label: 'Đã tiếp nhận', icon: 'receipt_long' };
}

function getSubtotal(order) {
  return order.subtotal ?? order.items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0,
  );
}

export default function OrderDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const ownerId = user ? user.id ?? user.email.toLowerCase() : null;
  const {
    data: order,
    isLoading,
    isError,
    error,
    refetch,
  } = useGetOrderByIdQuery({ id, userId: ownerId }, { skip: !id || !ownerId });
  const [updateOrderStatus, { isLoading: isUpdating }] = useUpdateOrderStatusMutation();
  useDocumentTitle(order ? `Đơn hàng ${order.id}` : 'Chi tiết đơn hàng');
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [actionMessage, setActionMessage] = useState('');
  const { addItem } = useCart();
  const { pushNotification } = useNotifications();
  const { getProductById } = useCatalog();

  useEffect(() => {
    setConfirmCancel(false);
    setActionMessage('');
  }, [id, ownerId]);

  const handleCancel = async () => {
    try {
      const updated = await updateOrderStatus({
        id,
        status: ORDER_STATUS.CANCELLED,
        userId: ownerId,
      }).unwrap();
      restoreStockForItems(updated.items, getProductById);
      setConfirmCancel(false);
      setActionMessage('Đơn hàng đã được hủy và hoàn lại tồn kho (mô phỏng).');
      pushNotification({
        title: 'Đơn hàng đã hủy',
        message: `Đơn ${id} đã được hủy (mô phỏng).`,
        link: `/orders/${encodeURIComponent(id)}`,
      });
    } catch (err) {
      setActionMessage(err?.data?.error || 'Không thể hủy đơn hàng lúc này.');
    }
  };

  const handleAdvanceStatus = async () => {
    const nextStatus = getNextOrderStatus(order);
    if (!nextStatus) return;
    try {
      const updated = await updateOrderStatus({
        id,
        status: nextStatus,
        userId: ownerId,
      }).unwrap();
      setActionMessage('Trạng thái đơn hàng đã được cập nhật (mô phỏng).');
      pushNotification({
        title: 'Cập nhật đơn hàng',
        message: `Đơn ${id} chuyển sang "${ORDER_STATUS_LABELS[updated.status] ?? 'trạng thái mới'}".`,
        link: `/orders/${encodeURIComponent(id)}`,
      });
    } catch (err) {
      setActionMessage(err?.data?.error || 'Không thể cập nhật trạng thái đơn hàng.');
    }
  };

  const handleReorder = async () => {
    let addedLines = 0;
    let skippedLines = 0;
    for (const item of order.items) {
      const res = await addItem(item, item.size, item.quantity, item.colorway);
      if (res?.ok) addedLines += 1;
      else skippedLines += 1;
    }
    if (addedLines === 0) {
      setActionMessage('Các sản phẩm trong đơn hàng hiện đã hết hàng hoặc đạt giới hạn tồn kho.');
    } else if (skippedLines > 0) {
      setActionMessage(`Đã thêm ${addedLines} dòng sản phẩm vào giỏ (${skippedLines} dòng hết hàng).`);
    } else {
      setActionMessage('Đã thêm sản phẩm từ đơn hàng vào giỏ.');
    }
  };

  if (isLoading) {
    return (
      <div className="container">
        <div className="page">
          <Loading message="Đang tải chi tiết đơn hàng..." />
        </div>
      </div>
    );
  }

  if (isError && error?.status !== 404) {
    return (
      <div className="container">
        <div className="page">
          <div className="eyebrow">Lịch sử mua sắm</div>
          <h1 className="section-title">Không Tải Được Đơn Hàng</h1>
          <div className="empty-state">
            <span className="icon">error</span>
            <p>Không kết nối được tới API đơn hàng. Vui lòng thử lại.</p>
            <button type="button" className="btn btn--dark" onClick={refetch}>Thử lại</button>
          </div>
        </div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="container">
        <div className="page">
          <div className="eyebrow">Lịch sử mua sắm</div>
          <h1 className="section-title">Không Tìm Thấy Đơn Hàng</h1>
          <div className="empty-state">
            <span className="icon">receipt_long</span>
            <p>Đơn hàng không tồn tại hoặc không còn trong dữ liệu trình duyệt này.</p>
            <Link to="/orders" className="btn btn--dark">Về danh sách đơn hàng</Link>
          </div>
        </div>
      </div>
    );
  }

  const status = getOrderStatus(order);
  const subtotal = getSubtotal(order);
  const shippingCost = order.shipping?.cost ?? Math.max(order.total - subtotal, 0);

  return (
    <div className="container">
      <div className="page order-detail-page">
        <nav className="breadcrumb" aria-label="Đường dẫn">
          <Link to="/">Trang chủ</Link>
          <span className="icon">chevron_right</span>
          <Link to="/orders">Đơn hàng</Link>
          <span className="icon">chevron_right</span>
          <span>{order.id}</span>
        </nav>

        <header className="order-detail-header">
          <div>
            <div className="eyebrow">Chi tiết đơn hàng</div>
            <h1 className="section-title">{order.id}</h1>
            <p className="page-note">
              Đặt lúc {new Date(order.createdAt).toLocaleString('vi-VN')}
            </p>
          </div>
          <div className="order-status-badge">
            <span className="icon">{status.icon}</span>
            {status.label}
            <span className="order-status-demo">Mô phỏng</span>
          </div>
        </header>

        <div className="order-detail-grid">
          <section className="order-detail-panel">
            <h2 className="order-detail-panel-title">Sản Phẩm Đã Đặt</h2>
            <ul className="order-detail-items">
              {order.items.map((item) => (
                <li key={`${item.id}-${item.size}-${item.colorway ?? ''}`} className="order-detail-item">
                  <div className="order-detail-item-info">
                    <strong>{item.name}</strong>
                    <span>
                      {item.colorway ? `${item.colorway} · ` : ''}Size {item.size} · Số lượng {item.quantity}
                    </span>
                  </div>
                  <div className="order-detail-item-price">
                    <span>{formatPrice(item.price)} / đôi</span>
                    <strong>{formatPrice(item.price * item.quantity)}</strong>
                  </div>
                </li>
              ))}
            </ul>

            <div className="order-detail-totals">
              <p><span>Tạm tính</span><strong>{formatPrice(subtotal)}</strong></p>
              {order.discount?.amount > 0 && (
                <p className="order-detail-discount">
                  <span>Giảm giá{order.discount.code ? ` (${order.discount.code})` : ''}</span>
                  <strong>-{formatPrice(order.discount.amount)}</strong>
                </p>
              )}
              {order.shipping && (
                <p>
                  <span>Giao hàng{order.shipping.name ? ` — ${order.shipping.name}` : ''}</span>
                  <strong>{shippingCost === 0 ? 'Miễn phí' : formatPrice(shippingCost)}</strong>
                </p>
              )}
              {order.payment && (
                <p><span>Thanh toán</span><strong>{order.payment.name}</strong></p>
              )}
              <p className="order-detail-grand-total">
                <span>Tổng cộng</span><strong>{formatPrice(order.total)}</strong>
              </p>
            </div>
          </section>

          <div className="order-detail-aside">
            <section className="order-detail-panel">
              <h2 className="order-detail-panel-title">Thông Tin Giao Hàng</h2>
              <div className="order-detail-info">
                <strong>{order.customer.name}</strong>
                <span>{order.customer.phone}</span>
                <span>{order.customer.email}</span>
                <span>{order.customer.address}</span>
              </div>
            </section>

            <section className="order-detail-panel">
              <h2 className="order-detail-panel-title">Trạng Thái Đơn</h2>
              <p className="page-note">
                {status.label}. Trạng thái chỉ để minh họa giao diện, không phản ánh vận chuyển thực tế.
              </p>
            </section>
          </div>
        </div>

        {actionMessage && <p className="profile-success" role="status">{actionMessage}</p>}
        <div className="order-actions order-detail-actions">
          <button type="button" className="btn btn--outline" onClick={handleReorder}>
            Mua lại
          </button>
          {getNextOrderStatus(order) && (
            <button
              type="button"
              className="btn btn--outline"
              disabled={isUpdating}
              onClick={handleAdvanceStatus}
            >
              Cập nhật: {ORDER_STATUS_LABELS[getNextOrderStatus(order)]}
            </button>
          )}
          {canCancelOrder(order) && (
            confirmCancel ? (
              <span className="order-cancel-confirm">
                Xác nhận hủy đơn này?
                <button
                  type="button"
                  className="order-action-link order-action-link--danger"
                  disabled={isUpdating}
                  onClick={handleCancel}
                >
                  Có, hủy đơn
                </button>
                <button
                  type="button"
                  className="order-action-link"
                  onClick={() => setConfirmCancel(false)}
                >
                  Không
                </button>
              </span>
            ) : (
              <button
                type="button"
                className="order-action-link order-action-link--danger"
                onClick={() => setConfirmCancel(true)}
              >
                Hủy đơn
              </button>
            )
          )}
        </div>

        <Link to="/orders" className="btn btn--outline order-detail-back">
          <span className="icon">arrow_back</span>
          Quay lại đơn hàng
        </Link>
      </div>
    </div>
  );
}
