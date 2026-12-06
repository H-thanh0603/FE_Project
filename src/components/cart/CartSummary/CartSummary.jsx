import { Link } from 'react-router-dom';
import { calculateShippingCost } from '../../../services/cartService';
import CouponInput from '../CouponInput/CouponInput';
import CouponSuggestions from '../CouponSuggestions/CouponSuggestions';
import formatPrice from '../../../utils/formatPrice';

export default function CartSummary({ total, discount, onClearCart }) {
  const shippingCost = calculateShippingCost(total, 'standard');
  const finalTotal = Math.max(0, total - discount) + shippingCost;

  return (
    <>
      <div className="cart-coupon">
        <CouponInput />
        <CouponSuggestions />
      </div>

      <div className="cart-footer">
        <p className="cart-total">
          Tổng cộng: <strong className="cart-total-value">{formatPrice(finalTotal)}</strong>
          <span className="cart-discount-note">
            {shippingCost === 0
              ? 'Miễn phí vận chuyển'
              : `gồm ${formatPrice(shippingCost)} phí giao hàng tiêu chuẩn`}
            {discount > 0 ? ` · đã giảm ${formatPrice(discount)}` : ''}
          </span>
        </p>
        <div className="cart-footer-actions">
          <button type="button" className="btn btn--outline" onClick={onClearCart}>
            Xóa tất cả
          </button>
          <Link to="/checkout" className="btn btn--red">
            Thanh toán
          </Link>
        </div>
      </div>
    </>
  );
}
