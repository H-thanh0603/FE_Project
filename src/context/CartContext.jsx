import { useCallback } from 'react';
import { useDispatch, useSelector, useStore } from 'react-redux';
import { cartActions } from '../store/cartSlice';
import { calculateItemCount, calculateTotal } from '../services/cartService';
import { calculateDiscount, validateCoupon } from '../services/couponService';
import { useToast } from './ToastContext';

// Giữ API useCart cho các màn hình hiện có; trạng thái nằm trong Redux.
export function useCart() {
  const dispatch = useDispatch();
  const store = useStore();
  const { showToast, dismissToast } = useToast();
  const { items, coupon, isDrawerOpen } = useSelector((state) => state.cart);
  const total = calculateTotal(items);
  const openDrawer = useCallback(() => dispatch(cartActions.openDrawer()), [dispatch]);
  const closeDrawer = useCallback(() => dispatch(cartActions.closeDrawer()), [dispatch]);

  const removeItem = (id, size, colorway = null) => {
    const colorwayName = typeof colorway === 'string' ? colorway : colorway?.name ?? null;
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

  return {
    items,
    coupon,
    isDrawerOpen,
    total,
    itemCount: calculateItemCount(items),
    discount: calculateDiscount(coupon, total),
    addItem: (product, size, quantity = 1, colorway = null) =>
      dispatch(cartActions.addItem({ product, size, quantity, colorway })),
    updateQuantity: (id, size, quantity, colorway = null) => {
      if (Number.isInteger(quantity) && quantity <= 0) removeItem(id, size, colorway);
      else dispatch(cartActions.updateQuantity({ id, size, quantity, colorway }));
    },
    removeItem,
    clearCart: () => {
      for (const removal of store.getState().cart.pendingRemovals) dismissToast(removal.undoId);
      dispatch(cartActions.clearCart());
    },
    applyCoupon: (code) => {
      const result = validateCoupon(code, total);
      if (result.ok) dispatch(cartActions.setCoupon(result.coupon));
      return result;
    },
    removeCoupon: () => dispatch(cartActions.setCoupon(null)),
    openDrawer,
    closeDrawer,
  };
}
