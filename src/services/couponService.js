import formatPrice from '../utils/formatPrice';

/** Seed data cho API coupon mô phỏng; trạng thái sử dụng được lưu trong mock DB. */
export const COUPONS = [
  {
    code: 'WELCOME10',
    type: 'percent',
    value: 10,
    minSubtotal: 0,
    label: 'Giảm 10% tổng đơn',
    expiresAt: '2027-12-31T16:59:59.999Z',
    usageLimit: 100,
    perUserLimit: 1,
  },
  {
    code: 'KINETIC200',
    type: 'amount',
    value: 200000,
    minSubtotal: 1000000,
    label: 'Giảm 200.000₫ cho đơn từ 1.000.000₫',
    expiresAt: '2027-12-31T16:59:59.999Z',
    usageLimit: 50,
    perUserLimit: 1,
  },
  {
    code: 'WELCOME15',
    type: 'percent',
    value: 15,
    minSubtotal: 0,
    label: 'Giảm 15% đơn đầu tiên (ưu đãi email)',
    expiresAt: '2027-12-31T16:59:59.999Z',
    usageLimit: 100,
    perUserLimit: 1,
    firstOrderOnly: true,
  },
  {
    code: 'SUMMER15',
    type: 'percent',
    value: 15,
    minSubtotal: 2000000,
    label: 'Giảm 15% cho đơn từ 2.000.000₫',
    expiresAt: '2027-12-31T16:59:59.999Z',
    usageLimit: 30,
    perUserLimit: 1,
  },
];

/** Tìm mã giảm giá theo mã người dùng nhập (không phân biệt hoa thường) */
export function findCoupon(code) {
  const normalized = String(code ?? '').trim().toUpperCase();
  return COUPONS.find((coupon) => coupon.code === normalized) || null;
}

/** Số tiền được giảm; không vượt quá tạm tính để tổng đơn không bị âm */
export function calculateDiscount(coupon, subtotal) {
  if (!coupon || subtotal < (coupon.minSubtotal ?? 0)) return 0;
  const raw =
    coupon.type === 'percent'
      ? Math.round((subtotal * coupon.value) / 100)
      : coupon.value;
  return Math.min(raw, subtotal);
}

/** Kiểm tra mã có dùng được cho đơn hiện tại và người dùng hay không */
export function validateCoupon(
  code,
  subtotal,
  {
    coupons = COUPONS,
    ownerId = null,
    orders = [],
    redemptions = [],
    now = Date.now(),
  } = {},
) {
  const normalized = String(code ?? '').trim().toUpperCase();
  const coupon = coupons.find((entry) => entry.code === normalized) || null;
  if (!coupon) {
    return { ok: false, error: 'Mã giảm giá không tồn tại.' };
  }
  if (!Number.isFinite(subtotal) || subtotal < 0) {
    return { ok: false, error: 'Giá trị đơn hàng không hợp lệ.' };
  }
  if (subtotal < coupon.minSubtotal) {
    return {
      ok: false,
      error: `Mã ${coupon.code} chỉ áp dụng cho đơn từ ${formatPrice(coupon.minSubtotal)}.`,
    };
  }
  const expiresAt = Date.parse(coupon.expiresAt);
  if (!Number.isFinite(expiresAt)) {
    return { ok: false, error: `Thời hạn của mã ${coupon.code} không hợp lệ.` };
  }
  if (expiresAt <= now) {
    return { ok: false, error: `Mã ${coupon.code} đã hết hạn.` };
  }

  const couponRedemptions = redemptions.filter(
    (redemption) => redemption.couponCode === coupon.code,
  );
  if (
    Number.isInteger(coupon.usageLimit) &&
    coupon.usageLimit >= 0 &&
    couponRedemptions.length >= coupon.usageLimit
  ) {
    return { ok: false, error: `Mã ${coupon.code} đã hết lượt sử dụng.` };
  }

  if (coupon.perUserLimit != null || coupon.firstOrderOnly) {
    if (!ownerId) {
      return { ok: false, error: 'Vui lòng đăng nhập để sử dụng mã giảm giá.' };
    }
    const userRedemptions = couponRedemptions.filter(
      (redemption) => redemption.userId === ownerId,
    );
    if (
      Number.isInteger(coupon.perUserLimit) &&
      userRedemptions.length >= coupon.perUserLimit
    ) {
      return { ok: false, error: `Bạn đã sử dụng mã ${coupon.code} tối đa số lần cho phép.` };
    }
    if (
      coupon.firstOrderOnly &&
      orders.some((order) => order.userId === ownerId)
    ) {
      return { ok: false, error: `Mã ${coupon.code} chỉ áp dụng cho đơn hàng đầu tiên.` };
    }
  }
  return { ok: true, coupon };
}
