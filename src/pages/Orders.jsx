import { useState } from 'react';
import { Link } from 'react-router-dom';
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
  useGetOrdersQuery,
  useUpdateOrderStatusMutation,
} from '../services/ordersApi';
import useDocumentTitle from '../hooks/useDocumentTitle';
import formatPrice from '../utils/formatPrice';

const STATUS_LABELS = {
  pending: 'Đã tiếp nhận',
  confirmed: 'Đã xác nhận',
  shipping: 'Đang giao hàng',
  delivered: 'Đã giao hàng',
  cancelled: 'Đã hủy',
};

function getStatusLabel(status) {
  return STATUS_LABELS[status] ?? STATUS_LABELS.pending;
}

export default function Orders() {
  useDocumentTitle('Đơn hàng của bạn');
  const { user } = useAuth();
  const ownerId = user ? user.id ?? user.email.toLowerCase() : null;
  const {
    data: orders = [],
    isLoading,
    isError,
    refetch,
  } = useGetOrdersQuery(ownerId, { skip: !ownerId });
  const [updateOrderStatus, { isLoading: isUpdating }] = useUpdateOrderStatusMutation();
  const [confirmCancelId, setConfirmCancelId] = useState(null);
  const [actionMessage, setActionMessage] = useState('');
  const { addItem } = useCart();
  const { pushNotification } = useNotifications();
  const { getProductById } = useCatalog();

  const handleCancel = async (order) => {
    try {
      const updated = await updateOrderStatus({
        id: order.id,
        status: ORDER_STATUS.CANCELLED,
        userId: ownerId,
      }).unwrap();
      restoreStockForItems(updated.items, getProductById);
      setConfirmCancelId(null);
      setActionMessage(`Đã hủy đơn ${order.id} và hoàn lại tồn kho (mô phỏng).`);
      pushNotification({
        title: 'Đơn hàng đã hủy',
        message: `Đơn ${order.id} đã được hủy (mô phỏng).`,
        link: `/orders/${encodeURIComponent(order.id)}`,
      });
    } catch (err) {
      setActionMessage(err?.data?.error || 'Không thể hủy đơn hàng lúc này.');
    }
  };

  const handleAdvanceStatus = async (order) => {
    const nextStatus = getNextOrderStatus(order);
    if (!nextStatus) return;
    try {
      const updated = await updateOrderStatus({
        id: order.id,
        status: nextStatus,
        userId: ownerId,
      }).unwrap();
      setActionMessage(`Trạng thái đơn ${order.id} đã được cập nhật (mô phỏng).`);
      pushNotification({
        title: 'Cập nhật đơn hàng',
        message: `Đơn ${order.id} chuyển sang "${getStatusLabel(updated.status)}".`,
        link: `/orders/${encodeURIComponent(order.id)}`,
      });
    } catch (err) {
      setActionMessage(err?.data?.error || 'Không thể cập nhật trạng thái đơn hàng.');
    }
  };

  const handleReorder = (order) => {
    let addedLines = 0;
    let skippedLines = 0;
    order.items.forEach((item) => {
      const res = addItem(item, item.size, item.quantity, item.colorway);
      if (res?.ok) addedLines += 1;
      else skippedLines += 1;
    });
    if (addedLines === 0) {
      setActionMessage(`Các sản phẩm trong đơn ${order.id} hiện đã hết hàng hoặc đạt giới hạn tồn kho.`);
    } else if (skippedLines > 0) {
      setActionMessage(`Đã thêm ${addedLines} dòng sản phẩm từ đơn ${order.id} (${skippedLines} dòng hết hàng).`);
    } else {
      setActionMessage(`Đã thêm ${addedLines} dòng sản phẩm từ đơn ${order.id} vào giỏ.`);
    }
  };

  return (
    <div className="container">
      <div className="page">
        <div>
          <div className="eyebrow">Lịch sử mua sắm</div>
          <h1 className="section-title">Đơn Hàng Của Bạn</h1>
        </div>

        {actionMessage && <p className="profile-success" role="status">{actionMessage}</p>}

        {isLoading ? (
          <Loading message="Đang tải danh sách đơn hàng..." />
        ) : isError ? (
          <div className="empty-state">
            <span className="icon">error</span>
            <p>Không tải được danh sách đơn hàng từ API.</p>
            <button type="button" className="btn btn--dark" onClick={refetch}>
              Thử lại
            </button>
          </div>
        ) : orders.length === 0 ? (
          <div className="empty-state">
            <span className="icon">receipt_long</span>
            <p>Bạn chưa có đơn hàng nào.</p>
            <Link to="/products" className="btn btn--dark">
              Mua sắm ngay
            </Link>
          </div>
        ) : (
          <ul className="order-list">
            {orders.map((order) => (
              <li key={order.id} className="order-card">
                <div className="order-card-head">
                  <strong>{order.id}</strong>
                  <span className="order-card-date">
                    {new Date(order.createdAt).toLocaleString('vi-VN')}
                  </span>
                </div>
                <p>Người nhận: {order.customer.name}</p>
                {order.shipping && (
                  <p>
                    Giao hàng: {order.shipping.name}
                    {order.shipping.cost === 0 ? ' — Miễn phí' : ''}
                  </p>
                )}
                {order.payment && (
                  <p>Thanh toán: {order.payment.name} (mô phỏng)</p>
                )}
                <div className="order-card-foot">
                  <span>{order.items.length} sản phẩm</span>
                  <span className="order-card-total">{formatPrice(order.total)}</span>
                </div>
                <p className="order-card-status">
                  Trạng thái: {STATUS_LABELS[order.status ?? 'pending'] ?? 'Đã tiếp nhận'} (mô phỏng)
                </p>
                <Link to={`/orders/${encodeURIComponent(order.id)}`} className="order-detail-link">
                  Xem chi tiết đơn hàng
                  <span className="icon">arrow_forward</span>
                </Link>
                <div className="order-actions">
                  <button
                    type="button"
                    className="btn btn--outline"
                    onClick={() => handleReorder(order)}
                  >
                    Mua lại
                  </button>
                  {getNextOrderStatus(order) && (
                    <button
                      type="button"
                      className="btn btn--outline"
                      disabled={isUpdating}
                      onClick={() => handleAdvanceStatus(order)}
                    >
                      Cập nhật: {getStatusLabel(getNextOrderStatus(order))}
                    </button>
                  )}
                  {canCancelOrder(order) && (
                    confirmCancelId === order.id ? (
                      <span className="order-cancel-confirm">
                        Xác nhận hủy?
                        <button
                          type="button"
                          className="order-action-link order-action-link--danger"
                          disabled={isUpdating}
                          onClick={() => handleCancel(order)}
                        >
                          Có, hủy đơn
                        </button>
                        <button
                          type="button"
                          className="order-action-link"
                          onClick={() => setConfirmCancelId(null)}
                        >
                          Không
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        className="order-action-link order-action-link--danger"
                        onClick={() => setConfirmCancelId(order.id)}
                      >
                        Hủy đơn
                      </button>
                    )
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
