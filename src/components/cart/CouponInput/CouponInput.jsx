import { useState } from 'react';
import { useCart } from '../../../context/CartContext';
import { useToast } from '../../../context/ToastContext';
import formatPrice from '../../../utils/formatPrice';
import './CouponInput.css';

/**
 * Ô nhập mã giảm giá (mô phỏng). Khi đã áp dụng thì hiển thị mã và số tiền tiết kiệm.
 */
export default function CouponInput({ discountAmount }) {
  const { coupon, discount: cartDiscount, applyCoupon, removeCoupon } = useCart();
  const { showToast } = useToast();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const displayDiscount = discountAmount === undefined ? cartDiscount : discountAmount;

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      const result = await applyCoupon(code);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setError('');
      setCode('');
      showToast(`Đã áp dụng mã ${result.coupon.code}.`);
    } finally {
      setSubmitting(false);
    }
  };

  if (coupon) {
    return (
      <div className="coupon-applied">
        <span className="icon">sell</span>
        <span className="coupon-applied-copy">
          <strong>{coupon.code}</strong>
          <span className="coupon-applied-note">
            {coupon.label} · Tiết kiệm {displayDiscount == null
              ? 'Đang xác minh...'
              : formatPrice(displayDiscount)}
          </span>
        </span>
        <button
          type="button"
          className="address-text-button"
          onClick={() => {
            removeCoupon();
            setError('');
          }}
        >
          Bỏ mã
        </button>
      </div>
    );
  }

  return (
    <form className="coupon-form" onSubmit={handleSubmit} noValidate>
      <label className="coupon-form-row">
        <span className="field-label">Mã giảm giá</span>
        <span className="coupon-form-input">
          <input
            className="input"
            placeholder="Ví dụ: WELCOME10"
            value={code}
            onChange={(event) => {
              setCode(event.target.value);
              setError('');
            }}
          />
          <button type="submit" className="btn btn--outline" disabled={submitting}>
            {submitting ? 'Đang kiểm tra...' : 'Áp dụng'}
          </button>
        </span>
      </label>
      {error && <span className="field-error" role="alert">{error}</span>}
    </form>
  );
}
