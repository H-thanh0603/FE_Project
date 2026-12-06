/** Các hàm tính toán dùng chung cho giỏ hàng, tách khỏi UI để tái sử dụng. */

export const FREE_SHIPPING_THRESHOLD = 1500000;

export const SHIPPING_METHODS = [
  {
    id: 'standard',
    name: 'Giao hàng tiêu chuẩn (2–4 ngày)',
    description: 'Miễn phí cho đơn từ 1.500.000₫.',
    baseFee: 30000,
    freeOverThreshold: true,
  },
  {
    id: 'express',
    name: 'Giao hàng nhanh (1–2 ngày)',
    description: 'Ưu tiên xử lý và giao nhanh toàn quốc.',
    baseFee: 60000,
    freeOverThreshold: false,
  },
];

export function getShippingMethod(methodId = 'standard') {
  return SHIPPING_METHODS.find((method) => method.id === methodId) ?? SHIPPING_METHODS[0];
}

export function calculateShippingCost(subtotal, methodId = 'standard') {
  if (!Number.isFinite(subtotal) || subtotal <= 0) return 0;
  const method = getShippingMethod(methodId);
  if (method.freeOverThreshold && subtotal >= FREE_SHIPPING_THRESHOLD) {
    return 0;
  }
  return method.baseFee;
}

export function calculateItemCount(items) {
  return items.reduce((sum, item) => sum + item.quantity, 0);
}

export function calculateTotal(items) {
  return items.reduce((sum, item) => sum + item.price * item.quantity, 0);
}
