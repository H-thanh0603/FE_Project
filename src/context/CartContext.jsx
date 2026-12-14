import { useCallback, useEffect } from 'react';
import { useDispatch, useSelector, useStore } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import { cartActions } from '../store/cartSlice';
import { calculateItemCount, calculateTotal } from '../services/cartService';
import { calculateDiscount } from '../services/couponService';
import {
  useAddCartItemMutation,
  useApplyCartCouponMutation,
  useClearRemoteCartMutation,
  useGetCartQuery,
  useRemoveCartCouponMutation,
  useRemoveCartItemMutation,
  useUpdateCartItemMutation,
} from '../services/cartApi';
import { getSizeStock } from '../services/stockService';
import useCatalog from '../hooks/useCatalog';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

const normalizeColorway = (colorway) =>
  typeof colorway === 'string' ? colorway : colorway?.name ?? null;

const getApiError = (error, fallback) =>
  error?.data?.error || error?.error || fallback;

export function useCart() {
  const dispatch = useDispatch();
  const store = useStore();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, loading } = useAuth();
  const ownerId = user?.id ?? null;
  const { getProductById } = useCatalog();
  const { showToast, dismissToast } = useToast();
  const {
    currentData: remoteCart,
    isLoading: isCartLoading,
    isError: isCartError,
    error: cartError,
    refetch: refetchCart,
  } = useGetCartQuery(ownerId, {
    skip: loading || !ownerId,
    refetchOnMountOrArgChange: true,
  });
  const [addCartItemRequest] = useAddCartItemMutation();
  const [updateCartItemRequest] = useUpdateCartItemMutation();
  const [removeCartItemRequest] = useRemoveCartItemMutation();
  const [clearRemoteCartRequest] = useClearRemoteCartMutation();
  const [applyCartCouponRequest] = useApplyCartCouponMutation();
  const [removeCartCouponRequest] = useRemoveCartCouponMutation();
  const { items, coupon, isDrawerOpen } = useSelector((state) => state.cart);

  useEffect(() => {
    if (remoteCart && ownerId) {
      dispatch(cartActions.syncCart(remoteCart));
    }
  }, [dispatch, ownerId, remoteCart]);

  const total = calculateTotal(items);
  const openDrawer = useCallback(() => dispatch(cartActions.openDrawer()), [dispatch]);
  const closeDrawer = useCallback(() => dispatch(cartActions.closeDrawer()), [dispatch]);

  const getMaxQuantityForItem = useCallback(
    (id, size, colorway = null) => {
      const colorwayName = normalizeColorway(colorway);
      const matchingItems = store.getState().cart.items.filter(
        (entry) => entry.id === id && entry.size === size,
      );
      const currentItem = matchingItems.find(
        (entry) => (entry.colorway ?? null) === colorwayName,
      );
      const product = getProductById(id);
      if (!product) return currentItem?.quantity ?? 0;
      const available = getSizeStock(product, size);
      const otherQty = matchingItems.reduce(
        (sum, entry) => sum + (entry === currentItem ? 0 : entry.quantity),
        0,
      );
      return Math.max(0, available - otherQty);
    },
    [getProductById, store],
  );

  const restoreRemoval = async (undoId) => {
    const removal = store.getState().cart.pendingRemovals.find(
      (entry) => entry.undoId === undoId,
    );
    if (!removal || Date.now() >= removal.expiresAt || !ownerId) return;

    try {
      const result = await addCartItemRequest({
        ownerId,
        productId: removal.item.id,
        size: removal.item.size,
        quantity: removal.item.quantity,
        colorway: removal.item.colorway ?? null,
      }).unwrap();
      dispatch(cartActions.syncCart(result.cart));
      if (result.capped) {
        showToast(`Đã khôi phục ${result.added} đôi; tồn kho hiện chỉ còn ${result.available} đôi.`, 'info');
      }

      if (removal.coupon) {
        try {
          const cart = await applyCartCouponRequest({
            ownerId,
            code: removal.coupon.code,
          }).unwrap();
          dispatch(cartActions.syncCart(cart));
        } catch (error) {
          showToast(getApiError(error, 'Không thể khôi phục mã giảm giá.'), 'info');
        }
      }
    } catch (error) {
      showToast(getApiError(error, 'Không thể hoàn tác xóa sản phẩm.'), 'error');
    } finally {
      dispatch(cartActions.forgetRemoval(undoId));
    }
  };

  const removeItem = async (id, size, colorway = null) => {
    if (!ownerId) return { ok: false, error: 'Vui lòng đăng nhập để sử dụng giỏ hàng.' };
    const colorwayName = normalizeColorway(colorway);
    const item = store.getState().cart.items.find(
      (entry) =>
        entry.id === id &&
        entry.size === size &&
        (entry.colorway ?? null) === colorwayName,
    );
    if (!item?.lineId) return { ok: false, error: 'Không tìm thấy sản phẩm trong giỏ.' };

    try {
      const cart = await removeCartItemRequest({
        ownerId,
        lineId: item.lineId,
      }).unwrap();
      const expiresAt = Date.now() + 5000;
      const undoId = showToast(`Đã xóa ${item.name} khỏi giỏ.`, 'info', {
        duration: 5000,
        action: {
          label: 'Hoàn tác',
          onClick: () => restoreRemoval(undoId),
        },
        onDismiss: () => dispatch(cartActions.forgetRemoval(undoId)),
      });
      dispatch(cartActions.removeItem({
        id,
        size,
        colorway: colorwayName,
        undoId,
        expiresAt,
      }));
      dispatch(cartActions.syncCart(cart));
      return { ok: true };
    } catch (error) {
      const message = getApiError(error, 'Không thể xóa sản phẩm khỏi giỏ.');
      showToast(message, 'error');
      return { ok: false, error: message };
    }
  };

  const addItem = async (product, size, quantity = 1, colorway = null) => {
    if (!ownerId) {
      const next = `${location.pathname}${location.search}`;
      showToast('Vui lòng đăng nhập để thêm sản phẩm vào giỏ hàng.', 'info');
      navigate(`/login?next=${encodeURIComponent(next)}`);
      return { ok: false, added: 0, available: 0, requiresAuth: true };
    }
    if (!product?.id || size == null || !Number.isInteger(quantity) || quantity <= 0) {
      return { ok: false, added: 0, available: 0, error: 'Thông tin sản phẩm chưa hợp lệ.' };
    }

    try {
      const result = await addCartItemRequest({
        ownerId,
        productId: product.id,
        size,
        quantity,
        colorway: normalizeColorway(colorway),
      }).unwrap();
      dispatch(cartActions.syncCart(result.cart));
      return {
        ok: true,
        added: result.added,
        available: result.available,
        capped: result.capped,
      };
    } catch (error) {
      return {
        ok: false,
        added: 0,
        available: error?.data?.available ?? 0,
        error: getApiError(error, 'Không thể thêm sản phẩm vào giỏ.'),
      };
    }
  };

  const updateQuantity = async (id, size, quantity, colorway = null) => {
    if (Number.isInteger(quantity) && quantity <= 0) {
      return removeItem(id, size, colorway);
    }
    if (!ownerId) return { ok: false, error: 'Vui lòng đăng nhập để sử dụng giỏ hàng.' };

    const colorwayName = normalizeColorway(colorway);
    const item = store.getState().cart.items.find(
      (entry) =>
        entry.id === id &&
        entry.size === size &&
        (entry.colorway ?? null) === colorwayName,
    );
    if (!item?.lineId) return { ok: false, error: 'Không tìm thấy sản phẩm trong giỏ.' };

    const product = getProductById(id);
    const maxForEntry = getMaxQuantityForItem(id, size, colorway);
    if (product && quantity > maxForEntry) {
      if (maxForEntry > 0) {
        try {
          const cart = await updateCartItemRequest({
            ownerId,
            lineId: item.lineId,
            quantity: maxForEntry,
          }).unwrap();
          dispatch(cartActions.syncCart(cart));
        } catch (error) {
          showToast(getApiError(error, 'Không thể cập nhật số lượng.'), 'error');
          return { ok: false };
        }
      }
      showToast(`Chỉ còn ${getSizeStock(product, size)} đôi size ${size} trong kho.`, 'info');
      return { ok: false, available: getSizeStock(product, size) };
    }

    try {
      const cart = await updateCartItemRequest({
        ownerId,
        lineId: item.lineId,
        quantity,
      }).unwrap();
      dispatch(cartActions.syncCart(cart));
      return { ok: true };
    } catch (error) {
      const message = getApiError(error, 'Không thể cập nhật số lượng.');
      showToast(message, 'error');
      return { ok: false, error: message };
    }
  };

  const clearCart = async () => {
    if (!ownerId) return { ok: false, error: 'Vui lòng đăng nhập để sử dụng giỏ hàng.' };
    try {
      const cart = await clearRemoteCartRequest({ ownerId }).unwrap();
      dispatch(cartActions.syncCart(cart));
      for (const removal of store.getState().cart.pendingRemovals) {
        dismissToast(removal.undoId);
      }
      dispatch(cartActions.clearCart());
      return { ok: true };
    } catch (error) {
      const message = getApiError(error, 'Không thể xóa giỏ hàng.');
      showToast(message, 'error');
      return { ok: false, error: message };
    }
  };

  const applyCoupon = async (code) => {
    if (!ownerId) return { ok: false, error: 'Vui lòng đăng nhập để sử dụng giỏ hàng.' };
    try {
      const cart = await applyCartCouponRequest({ ownerId, code }).unwrap();
      dispatch(cartActions.syncCart(cart));
      return { ok: true, coupon: cart.coupon };
    } catch (error) {
      return {
        ok: false,
        error: getApiError(error, 'Không thể áp dụng mã giảm giá.'),
      };
    }
  };

  const removeCoupon = async () => {
    if (!ownerId) return { ok: false, error: 'Vui lòng đăng nhập để sử dụng giỏ hàng.' };
    try {
      const cart = await removeCartCouponRequest({ ownerId }).unwrap();
      dispatch(cartActions.syncCart(cart));
      return { ok: true };
    } catch (error) {
      const message = getApiError(error, 'Không thể bỏ mã giảm giá.');
      showToast(message, 'error');
      return { ok: false, error: message };
    }
  };

  return {
    items,
    coupon,
    isDrawerOpen,
    isCartLoading,
    isCartError,
    cartError,
    refetchCart,
    total,
    itemCount: calculateItemCount(items),
    discount: calculateDiscount(coupon, total),
    getMaxQuantityForItem,
    addItem,
    updateQuantity,
    removeItem,
    clearCart,
    applyCoupon,
    removeCoupon,
    openDrawer,
    closeDrawer,
  };
}
