/**
 * Cấu hình và helper thanh toán giả lập (frontend-only).
 * Mọi giao dịch đều chỉ là mô phỏng (`simulated: true`), không gọi secret key
 * và không xử lý tiền thật trên trình duyệt.
 */

export const PAYMENT_METHOD_IDS = {
  COD: 'cod',
  BANK_TRANSFER: 'bank-transfer',
  VNPAY: 'vnpay',
  MOMO: 'momo',
};

export const PAYMENT_STATUS = {
  DUE_ON_DELIVERY: 'due_on_delivery',
  PENDING: 'pending',
  PAID: 'paid',
  FAILED: 'failed',
  REFUNDED: 'refunded',
};

export const PAYMENT_STATUS_LABELS = {
  [PAYMENT_STATUS.DUE_ON_DELIVERY]: 'Thanh toán khi nhận hàng',
  [PAYMENT_STATUS.PENDING]: 'Chờ thanh toán',
  [PAYMENT_STATUS.PAID]: 'Đã thanh toán',
  [PAYMENT_STATUS.FAILED]: 'Thanh toán thất bại',
  [PAYMENT_STATUS.REFUNDED]: 'Đã hoàn tiền',
};

export const PAYMENT_METHODS = [
  {
    id: PAYMENT_METHOD_IDS.COD,
    name: 'Thanh toán khi nhận hàng (COD)',
    shortName: 'COD',
    description: 'Thanh toán trực tiếp bằng tiền mặt khi nhận hàng.',
    online: false,
  },
  {
    id: PAYMENT_METHOD_IDS.BANK_TRANSFER,
    name: 'Chuyển khoản ngân hàng (VietQR)',
    shortName: 'VietQR',
    description: 'Quét mã QR chuyển khoản qua ứng dụng ngân hàng.',
    online: true,
  },
  {
    id: PAYMENT_METHOD_IDS.VNPAY,
    name: 'Cổng thanh toán VNPay',
    shortName: 'VNPay',
    description: 'Thanh toán thẻ ATM nội địa / QR qua cổng VNPay.',
    online: true,
  },
  {
    id: PAYMENT_METHOD_IDS.MOMO,
    name: 'Ví điện tử MoMo',
    shortName: 'MoMo',
    description: 'Thanh toán nhanh qua ứng dụng ví MoMo.',
    online: true,
  },
];

export const ONLINE_PAYMENT_METHODS = PAYMENT_METHODS.filter((method) => method.online);

/** Thông tin tài khoản nhận chuyển khoản VietQR chuẩn NAPAS. */
export const DEMO_BANK_ACCOUNT = {
  bankBin: '970436',
  bankName: 'Vietcombank',
  accountNumber: '0123456789',
  accountName: 'CONG TY TNHH KINETIC SHOES',
};

export function getPaymentMethod(id) {
  return PAYMENT_METHODS.find((method) => method.id === id) ?? null;
}

export function isOnlinePaymentMethod(id) {
  return Boolean(getPaymentMethod(id)?.online);
}

export function getPaymentStatusLabel(status) {
  return PAYMENT_STATUS_LABELS[status] ?? 'Chưa xác định';
}

export function canRetryPayment(order) {
  if (!order || order.status === 'cancelled') return false;
  const payment = order.payment;
  if (!payment || !isOnlinePaymentMethod(payment.id)) return false;
  return payment.status === PAYMENT_STATUS.FAILED || payment.status === PAYMENT_STATUS.PENDING;
}

export function buildVietQrUrl({ amount, addInfo }) {
  const safeAmount = Math.max(0, Math.round(Number(amount) || 0));
  const memo = encodeURIComponent(String(addInfo || 'KINETIC').slice(0, 50));
  const accountName = encodeURIComponent(DEMO_BANK_ACCOUNT.accountName);
  return `https://img.vietqr.io/image/${DEMO_BANK_ACCOUNT.bankBin}-${DEMO_BANK_ACCOUNT.accountNumber}-compact2.png?amount=${safeAmount}&addInfo=${memo}&accountName=${accountName}`;
}
