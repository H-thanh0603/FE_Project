import { useMemo, useState } from 'react';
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

const ORDER_TABS = [
  { id: 'all', label: 'Tất cả' },
  { id: ORDER_STATUS.PENDING, label: STATUS_LABELS.pending },
  { id: ORDER_STATUS.CONFIRMED, label: STATUS_LABELS.confirmed },
  { id: ORDER_STATUS.SHIPPING, label: STATUS_LABELS.shipping },
  { id: ORDER_STATUS.DELIVERED, label: STATUS_LABELS.delivered },
  { id: ORDER_STATUS.CANCELLED, label: STATUS_LABELS.cancelled },
];

function getStatusLabel(status) {
  return STATUS_LABELS[status] ?? STATUS_LABELS.pending;
}

function getOrderStatusKey(order) {
  return order.status ?? ORDER_STATUS.PENDING;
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
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const { addItem } = useCart();
  const { pushNotification } = useNotifications();
  const { getProductById } = useCatalog();

  const statusCounts = useMemo(() => {
    const counts = {
      all: orders.length,
      [ORDER_STATUS.PENDING]: 0,
      [ORDER_STATUS.CONFIRMED]: 0,
      [ORDER_STATUS.SHIPPING]: 0,
      [ORDER_STATUS.DELIVERED]: 0,
      [ORDER_STATUS.CANCELLED]: 0,
    };
    orders.forEach((order) => {
      const key = getOrderStatusKey(order);
      counts[key] = (counts[key] ?? 0) + 1;
    });
    return counts;
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const keyword = searchQuery.trim().toLowerCase();
    return orders.filter((order) => {
      if (statusFilter !== 'all' && getOrderStatusKey(order) !== statusFilter) {
        return false;
      }
      if (!keyword) return true;
      const matchId = order.id?.toLowerCase().includes(keyword);
      const matchRecipient = order.customer?.name?.toLowerCase().includes(keyword);
      const matchItem = order.items?.some((item) => item.name?.toLowerCase().includes(keyword));
      return Boolean(matchId || matchRecipient || matchItem);
    });
  }, [orders, searchQuery, statusFilter]);

  const hasActiveFilter = statusFilter !== 'all' || searchQuery.trim() !== '';

  const resetFilters = () => {
    setStatusFilter('all');
    setSearchQuery('');
  };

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

  const handleReorder = async (order) => {
    let addedLines = 0;
    let skippedLines = 0;
    for (const item of order.items) {
      const res = await addItem(item, item.size, item.quantity, item.colorway);
      if (res?.ok) addedLines += 1;
      else skippedLines += 1;
    }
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
          <>
            <div className="orders-controls">
              <div
                className="orders-tabs"
                role="group"
                aria-label="Lọc đơn hàng theo trạng thái"
              >
                {ORDER_TABS.map((tab) => {
                  const selected = statusFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      className={`product-status-chip order-tab${selected ? ' selected' : ''}`}
                      aria-pressed={selected}
                      onClick={() => setStatusFilter(tab.id)}
                    >
                      <span>{tab.label}</span>
                      <span className="order-tab-count">{statusCounts[tab.id] ?? 0}</span>
                    </button>
                  );
                })}
              </div>

              <div className="orders-search-row">
                <input
                  type="search"
                  className="input orders-search-input"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Tìm theo mã đơn, tên sản phẩm hoặc người nhận..."
                  aria-label="Tìm kiếm đơn hàng"
                />
                {hasActiveFilter && (
                  <button
                    type="button"
                    className="btn btn--outline"
                    onClick={resetFilters}
                  >
                    Xóa bộ lọc
                  </button>
                )}
              </div>
            </div>

            {hasActiveFilter && (
              <p className="page-note">
                Hiển thị <strong>{filteredOrders.length}</strong> / {orders.length} đơn hàng
              </p>
            )}

            {filteredOrders.length === 0 ? (
              <div className="empty-state">
                <span className="icon">search_off</span>
                <p>Không tìm thấy đơn hàng nào khớp với bộ lọc hiện tại.</p>
                <button type="button" className="btn btn--outline" onClick={resetFilters}>
                  Xóa bộ lọc
                </button>
              </div>
            ) : (
              <ul className="order-list">
                {filteredOrders.map((order) => (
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
                      Trạng thái: {getStatusLabel(getOrderStatusKey(order))} (mô phỏng)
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
          </>
        )}
      </div>
    </div>
  );
}
