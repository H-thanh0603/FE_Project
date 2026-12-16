import { NavLink } from 'react-router-dom';
import { useAuth } from '../../../context/AuthContext';
import { useCart } from '../../../context/CartContext';
import './MobileBottomNav.css';

/** Thanh điều hướng cố định dưới đáy cho giao diện mobile và ứng dụng PWA. */
export default function MobileBottomNav() {
  const { user } = useAuth();
  const { itemCount } = useCart();

  const itemClass = ({ isActive }) =>
    `mobile-bottom-nav__item${isActive ? ' is-active' : ''}`;

  return (
    <nav className="mobile-bottom-nav" aria-label="Điều hướng nhanh ứng dụng">
      <NavLink to="/" end className={itemClass}>
        {({ isActive }) => (
          <>
            <span className={`icon${isActive ? ' icon--fill' : ''}`} aria-hidden="true">
              home
            </span>
            <span className="mobile-bottom-nav__label">Trang chủ</span>
          </>
        )}
      </NavLink>

      <NavLink to="/products" className={itemClass}>
        {({ isActive }) => (
          <>
            <span className={`icon${isActive ? ' icon--fill' : ''}`} aria-hidden="true">
              storefront
            </span>
            <span className="mobile-bottom-nav__label">Sản phẩm</span>
          </>
        )}
      </NavLink>

      <NavLink to="/cart" className={itemClass}>
        {({ isActive }) => (
          <>
            <span className="mobile-bottom-nav__icon-wrap">
              <span className={`icon${isActive ? ' icon--fill' : ''}`} aria-hidden="true">
                shopping_bag
              </span>
              {user && itemCount > 0 && (
                <span className="mobile-bottom-nav__badge" aria-label={`${itemCount} sản phẩm`}>
                  {itemCount > 99 ? '99+' : itemCount}
                </span>
              )}
            </span>
            <span className="mobile-bottom-nav__label">Giỏ hàng</span>
          </>
        )}
      </NavLink>

      <NavLink to="/orders" className={itemClass}>
        {({ isActive }) => (
          <>
            <span className={`icon${isActive ? ' icon--fill' : ''}`} aria-hidden="true">
              receipt_long
            </span>
            <span className="mobile-bottom-nav__label">Đơn hàng</span>
          </>
        )}
      </NavLink>

      <NavLink to={user ? '/profile' : '/login'} className={itemClass}>
        {({ isActive }) => (
          <>
            <span className={`icon${isActive ? ' icon--fill' : ''}`} aria-hidden="true">
              person
            </span>
            <span className="mobile-bottom-nav__label">{user ? 'Tài khoản' : 'Đăng nhập'}</span>
          </>
        )}
      </NavLink>
    </nav>
  );
}
