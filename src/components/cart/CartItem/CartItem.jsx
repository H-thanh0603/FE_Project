import { Link } from 'react-router-dom';
import formatPrice from '../../../utils/formatPrice';

export default function CartItem({ item, maxQuantity = Infinity, onUpdateQuantity, onRemove }) {
  const productUrl = item.colorway
    ? `/products/${item.id}?color=${encodeURIComponent(item.colorway)}`
    : `/products/${item.id}`;
  const atStockLimit = Number.isFinite(maxQuantity) && item.quantity >= maxQuantity;
  const overStock = Number.isFinite(maxQuantity) && item.quantity > maxQuantity;

  return (
    <li className="cart-row">
      <Link to={productUrl} className="cart-row-image">
        {item.image ? (
          <img src={item.image} alt={item.name} />
        ) : (
          <span className="icon" style={{ color: 'var(--color-muted)' }}>
            image
          </span>
        )}
      </Link>

      <div className="cart-row-info">
        <Link to={productUrl} className="cart-row-name">
          {item.name}
        </Link>
        <div className="cart-row-size">
          Kích cỡ: <strong>{item.size}</strong>
          {item.colorway && (
            <>
              {' · '}Màu: <strong>{item.colorway}</strong>
            </>
          )}
        </div>
        {(item.unavailable || overStock) && (
          <p className="form-error" role="status">
            {item.unavailable
              ? 'Sản phẩm hoặc kích cỡ này không còn kinh doanh. Vui lòng xóa khỏi giỏ.'
              : 'Số lượng vượt tồn kho hiện tại. Vui lòng giảm số lượng.'}
          </p>
        )}
      </div>

      <span className="cart-row-price">{formatPrice(item.price)}</span>

      <div className="quantity-controls">
        <button
          type="button"
          aria-label="Giảm số lượng"
          onClick={() => onUpdateQuantity(item.id, item.size, item.quantity - 1, item.colorway)}
        >
          −
        </button>
        <span>{item.quantity}</span>
        <button
          type="button"
          aria-label="Tăng số lượng"
          disabled={atStockLimit}
          title={atStockLimit ? `Tối đa ${maxQuantity} đôi hiện có trong kho` : undefined}
          onClick={() => onUpdateQuantity(item.id, item.size, item.quantity + 1, item.colorway)}
        >
          +
        </button>
      </div>

      <span className="cart-row-subtotal">
        {formatPrice(item.price * item.quantity)}
      </span>

      <button
        type="button"
        className="btn btn--light"
        onClick={() => onRemove(item.id, item.size, item.colorway)}
      >
        <span className="icon" style={{ fontSize: 16 }}>delete</span>
        Xóa
      </button>
    </li>
  );
}
