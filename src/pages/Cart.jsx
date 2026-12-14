import { Link } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import CartItem from '../components/cart/CartItem/CartItem';
import CartSummary from '../components/cart/CartSummary/CartSummary';
import FreeShippingProgress from '../components/cart/FreeShippingProgress/FreeShippingProgress';
import useDocumentTitle from '../hooks/useDocumentTitle';
import Loading from '../components/common/Loading/Loading';

export default function Cart() {
  useDocumentTitle('Giỏ hàng');
  const {
    items,
    updateQuantity,
    removeItem,
    total,
    clearCart,
    discount,
    getMaxQuantityForItem,
    isCartLoading,
    isCartError,
    cartError,
    refetchCart,
  } = useCart();

  if (isCartLoading) {
    return <Loading message="Đang tải giỏ hàng..." fullPage />;
  }

  if (isCartError) {
    return (
      <div className="container">
        <div className="page">
          <h1 className="section-title">Không tải được giỏ hàng</h1>
          <div className="empty-state">
            <p>{cartError?.data?.error || 'Vui lòng thử lại sau.'}</p>
            <button type="button" className="btn btn--dark" onClick={refetchCart}>
              Thử lại
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="container">
        <div className="page">
          <div className="eyebrow">Giỏ hàng của bạn</div>
          <h1 className="section-title">Giỏ Hàng Trống</h1>
          <div className="empty-state">
            <span className="icon">shopping_bag</span>
            <p>Chưa có sản phẩm nào trong giỏ hàng.</p>
          </div>
          <Link to="/products" className="btn btn--dark" style={{ alignSelf: 'flex-start' }}>
            Khám phá sản phẩm
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container">
      <div className="page">
        <div>
          <div className="eyebrow">Giỏ hàng của bạn</div>
          <h1 className="section-title">
            Giỏ Hàng <span className="highlight">({items.length})</span>
          </h1>
        </div>

        <FreeShippingProgress subtotal={total} />

        <ul className="cart-list">
          {items.map((item) => (
            <CartItem
              key={`${item.id}-${item.size}-${item.colorway ?? ''}`}
              item={item}
              maxQuantity={getMaxQuantityForItem(item.id, item.size, item.colorway)}
              onUpdateQuantity={updateQuantity}
              onRemove={removeItem}
            />
          ))}
        </ul>

        <CartSummary total={total} discount={discount} onClearCart={clearCart} />
      </div>
    </div>
  );
}
