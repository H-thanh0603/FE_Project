import { useCallback } from 'react';
import { useDispatch, useSelector, useStore } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import { cartActions } from '../store/cartSlice';
import { calculateItemCount, calculateTotal } from '../services/cartService';
import { calculateDiscount } from '../services/couponService';
import { useValidateCouponMutation } from '../services/couponsApi';
import { getSizeStock } from '../services/stockService';
import useCatalog from '../hooks/useCatalog';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

const normalizeColorway = (colorway) =>
  typeof colorway === 'string' ? colorway : colorway?.name ?? null;

// Giữ API useCart cho các màn hình hiện có; trạng thái nằm trong Redux.
export function useCart() {
  const dispatch = useDispatch();
  const store = useStore();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const { getProductById } = useCatalog();
  const { showToast, dismissToast } = useToast();
  const [validateCouponRequest] = useValidateCouponMutation();
  const { items, coupon, isDrawerOpen } = useSelector((state) => state.cart);
  const total = calculateTotal(items);
  const openDrawer = useCallback(() => dispatch(cartActions.openDrawer()), [dispatch]);
  const closeDrawer = useCallback(() => dispatch(cartActions.closeDrawer()), [dispatch]);

  const getMaxQuantityForItem = useCallback(
    (id, size, colorway = null) => {
      const product = getProductById(id);
      if (!product) return Infinity;
      const available = getSizeStock(product, size);
      const colorwayName = normalizeColorway(colorway);
      const otherQty = store.getState().cart.items.reduce((sum, entry) => {
        if (entry.id === id && entry.size === size && (entry.colorway ?? null) !== colorwayName) {
          return sum + entry.quantity;
        }
        return sum;
      }, 0);
      return Math.max(0, available - otherQty);
    },
    [getProductById, store],
  );

  const removeItem = (id, size, colorway = null) => {
    const colorwayName = normalizeColorway(colorway);
    const item = store.getState().cart.items.find((entry) =>
      entry.id === id && entry.size === size && (entry.colorway ?? null) === colorwayName,
    );
    if (!item) return;
    const expiresAt = Date.now() + 5000;
    const undoId = showToast(`Đã xóa ${item.name} khỏi giỏ.`, 'info', {
      duration: 5000,
      action: {
        label: 'Hoàn tác',
        onClick: () => dispatch(cartActions.undoRemove({ undoId, now: Date.now() })),
      },
      onDismiss: () => dispatch(cartActions.forgetRemoval(undoId)),
    });
    dispatch(cartActions.removeItem({ id, size, colorway: colorwayName, undoId, expiresAt }));
  };

  const addItem = (product, size, quantity = 1, colorway = null) => {
    if (!user) {
      const next = `${location.pathname}${location.search}`;
      showToast('Vui lòng đăng nhập để thêm sản phẩm vào giỏ hàng.', 'info');
      navigate(`/login?next=${encodeURIComponent(next)}`);
      return { ok: false, added: 0, available: 0, requiresAuth: true };
    }
    if (!product || size == null || !Number.isInteger(quantity) || quantity <= 0) {
      return { ok: false, added: 0, available: 0, error: 'Thông tin sản phẩm chưa hợp lệ.' };
    }
    const catalogProduct = getProductById(product.id) ?? product;
    const available = getSizeStock(catalogProduct, size);
    if (available <= 0) {
      return {
        ok: false,
        added: 0,
        available: 0,
        error: `Size ${size} hiện đã hết hàng.`,
      };
    }
    const inCartQty = store.getState().cart.items.reduce((sum, entry) => (
      entry.id === product.id && entry.size === size ? sum + entry.quantity : sum
    ), 0);
    const remaining = available - inCartQty;
    if (remaining <= 0) {
      return {
        ok: false,
        added: 0,
        available,
        error: `Bạn đã chọn tối đa ${available} đôi size ${size} hiện có trong kho.`,
      };
    }
    const safeQty = Math.min(quantity, remaining);
    dispatch(cartActions.addItem({ product, size, quantity: safeQty, colorway }));
    return { ok: true, added: safeQty, available, capped: safeQty < quantity };
  };

  const updateQuantity = (id, size, quantity, colorway = null) => {
    if (Number.isInteger(quantity) && quantity <= 0) {
      removeItem(id, size, colorway);
      return { ok: true };
    }
    const product = getProductById(id);
    if (product) {
      const available = getSizeStock(product, size);
      const maxForEntry = getMaxQuantityForItem(id, size, colorway);
      if (quantity > maxForEntry) {
        if (maxForEntry > 0) {
          dispatch(cartActions.updateQuantity({ id, size, quantity: maxForEntry, colorway }));
        }
        showToast(`Chỉ còn ${available} đôi size ${size} trong kho.`, 'info');
        return { ok: false, available };
      }
    }
    dispatch(cartActions.updateQuantity({ id, size, quantity, colorway }));
    return { ok: true };
  };

  return {
    items,
    coupon,
    isDrawerOpen,
    total,
    itemCount: calculateItemCount(items),
    discount: calculateDiscount(coupon, total),
    getMaxQuantityForItem,
    addItem,
    updateQuantity,
    removeItem,
    clearCart: () => {
      for (const removal of store.getState().cart.pendingRemovals) dismissToast(removal.undoId);
      dispatch(cartActions.clearCart());
    },
    applyCoupon: async (code) => {
      try {
        const result = await validateCouponRequest({ code, subtotal: total }).unwrap();
        if (result?.coupon) {
          dispatch(cartActions.setCoupon(result.coupon));
          return { ok: true, coupon: result.coupon };
        }
        return { ok: false, error: 'Không thể áp dụng mã giảm giá.' };
      } catch (err) {
        return {
          ok: false,
          error: err?.data?.error || 'Không kiểm tra được mã giảm giá. Vui lòng thử lại.',
        };
      }
    },
    removeCoupon: () => dispatch(cartActions.setCoupon(null)),
    openDrawer,
    closeDrawer,
  };
}
