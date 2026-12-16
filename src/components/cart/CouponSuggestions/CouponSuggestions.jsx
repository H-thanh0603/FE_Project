import { useState } from 'react';
import { useGetCouponsQuery } from '../../../services/couponsApi';
import { useCart } from '../../../context/CartContext';
import { useToast } from '../../../context/ToastContext';
import './CouponSuggestions.css';

/**
 * Hiển thị danh sách mã voucher có sẵn và cho phép áp dụng nhanh bằng 1 click.
 */
export default function CouponSuggestions() {
  const { coupon, applyCoupon, total } = useCart();
  const { showToast } = useToast();
  const { data: coupons = [], isLoading, isError, refetch } = useGetCouponsQuery();
  const [applyingCode, setApplyingCode] = useState(null);

  const handleApply = async (code) => {
    if (applyingCode) return;
    setApplyingCode(code);
    try {
      const res = await applyCoupon(code);
      if (res.ok) {
        showToast(`Áp dụng thành công mã ${code}!`);
      } else {
        showToast(res.error || 'Không thể áp dụng mã', 'info');
      }
    } finally {
      setApplyingCode(null);
    }
  };

  return (
    <div className="coupon-suggestions">
      <div className="coupon-suggestions-title">
        <span className="icon">sell</span>
        Mã ưu đãi gợi ý cho bạn
      </div>

      {isLoading ? (
        <p className="page-note">Đang tải danh sách mã ưu đãi...</p>
      ) : isError ? (
        <p className="page-note">
          Không tải được mã ưu đãi.{' '}
          <button type="button" className="address-text-button" onClick={refetch}>
            Thử lại
          </button>
        </p>
      ) : (
        <div className="coupon-suggestions-list">
          {coupons.map((c) => {
            const isApplied = coupon?.code === c.code;
            const eligible = total >= (c.minSubtotal ?? 0);
            const isApplying = applyingCode === c.code;
            const isExpired = c.expiresAt && Date.parse(c.expiresAt) <= Date.now();
            const isExhausted = Number.isFinite(c.remainingUses) && c.remainingUses <= 0;
            const expiryLabel = c.expiresAt
              ? new Date(c.expiresAt).toLocaleDateString('vi-VN')
              : null;

            return (
              <div key={c.code} className="coupon-ticket">
                <div className="coupon-ticket-info">
                  <span className="coupon-ticket-code">{c.code}</span>
                  <span className="coupon-ticket-desc">{c.label}</span>
                  <span className="coupon-ticket-meta">
                    {Number.isFinite(c.remainingUses) ? `Còn ${c.remainingUses} lượt` : ''}
                    {expiryLabel ? ` · Hạn ${expiryLabel}` : ''}
                  </span>
                </div>
                <button
                  type="button"
                  className={`coupon-ticket-btn${isApplied ? ' applied' : ''}`}
                  onClick={() => handleApply(c.code)}
                  disabled={isApplied || !eligible || isExpired || isExhausted || Boolean(applyingCode)}
                >
                  {isApplied
                    ? 'Đã áp dụng'
                    : isApplying
                      ? 'Đang áp...'
                      : isExpired
                        ? 'Đã hết hạn'
                        : isExhausted
                          ? 'Hết lượt'
                      : eligible
                        ? 'Áp dụng'
                        : 'Chưa đủ điều kiện'}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
