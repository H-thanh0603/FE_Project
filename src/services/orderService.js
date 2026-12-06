import { STORAGE_KEYS } from '../utils/constants.js';

export const ORDER_STATUS = {
  PENDING: 'pending',
  CONFIRMED: 'confirmed',
  SHIPPING: 'shipping',
  DELIVERED: 'delivered',
  CANCELLED: 'cancelled',
};

const NEXT_ORDER_STATUS = {
  [ORDER_STATUS.PENDING]: ORDER_STATUS.CONFIRMED,
  [ORDER_STATUS.CONFIRMED]: ORDER_STATUS.SHIPPING,
  [ORDER_STATUS.SHIPPING]: ORDER_STATUS.DELIVERED,
};

/**
 * Lưu và đọc lịch sử đơn hàng trong LocalStorage (mô phỏng backend).
 * ⚠️ Đặt hàng chỉ mang tính mô phỏng — không có thanh toán hay lưu trữ thật.
 */

function readAllOrders() {
  try {
    return JSON.parse(globalThis.localStorage?.getItem(STORAGE_KEYS.ORDERS)) || [];
  } catch {
    return [];
  }
}

function writeAllOrders(orders) {
  globalThis.localStorage?.setItem(STORAGE_KEYS.ORDERS, JSON.stringify(orders));
}

export function getOrders(ownerId = null) {
  const all = readAllOrders();
  if (!ownerId) return all;
  return all.filter((order) => order.userId === ownerId);
}

export function getOrderById(orderId, ownerId = null) {
  return getOrders(ownerId).find((order) => order.id === orderId) || null;
}

function replaceOrder(orderId, update, ownerId = null) {
  const orders = readAllOrders();
  const index = orders.findIndex(
    (order) => order.id === orderId && (!ownerId || order.userId === ownerId),
  );
  if (index < 0) return { ok: false, error: 'Không tìm thấy đơn hàng.' };

  const updatedOrder = update(orders[index]);
  if (!updatedOrder) return { ok: false, error: 'Trạng thái hiện tại không cho phép thao tác này.' };

  orders[index] = updatedOrder;
  writeAllOrders(orders);
  return { ok: true, order: updatedOrder };
}

export function canCancelOrder(order) {
  return [ORDER_STATUS.PENDING, ORDER_STATUS.CONFIRMED].includes(
    order.status ?? ORDER_STATUS.PENDING,
  );
}

export function getNextOrderStatus(order) {
  return NEXT_ORDER_STATUS[order.status ?? ORDER_STATUS.PENDING] ?? null;
}

export function cancelOrder(orderId, ownerId = null) {
  return replaceOrder(
    orderId,
    (order) => {
      if (!canCancelOrder(order)) return null;
      return {
        ...order,
        status: ORDER_STATUS.CANCELLED,
        cancelledAt: new Date().toISOString(),
      };
    },
    ownerId,
  );
}

export function advanceOrderStatus(orderId, ownerId = null) {
  return replaceOrder(
    orderId,
    (order) => {
      const nextStatus = getNextOrderStatus(order);
      if (!nextStatus) return null;
      return {
        ...order,
        status: nextStatus,
        statusUpdatedAt: new Date().toISOString(),
      };
    },
    ownerId,
  );
}

let orderSeq = 0;

export function saveOrder(order, ownerId = null) {
  orderSeq += 1;
  const newOrder = {
    ...order,
    ...(ownerId ? { userId: ownerId } : {}),
    id: `order-${Date.now()}-${orderSeq}`,
    createdAt: new Date().toISOString(),
  };
  const orders = [newOrder, ...readAllOrders()];
  writeAllOrders(orders);
  return newOrder;
}
