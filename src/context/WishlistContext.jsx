import { createContext, useCallback, useContext, useMemo } from 'react';
import useLocalStorage from '../hooks/useLocalStorage';
import { STORAGE_KEYS } from '../utils/constants';

const WishlistContext = createContext(null);

export function WishlistProvider({ children }) {
  // Danh sách id sản phẩm yêu thích, lưu trong LocalStorage
  const [productIds, setProductIds] = useLocalStorage(STORAGE_KEYS.WISHLIST, []);

  const toggleWishlist = useCallback(
    (productId) =>
      setProductIds((prev) =>
        prev.includes(productId)
          ? prev.filter((id) => id !== productId)
          : [...prev, productId],
      ),
    [setProductIds],
  );

  const isWishlisted = useCallback((productId) => productIds.includes(productId), [productIds]);

  const clearWishlist = useCallback(() => setProductIds([]), [setProductIds]);

  const restoreWishlist = useCallback(
    (ids) => setProductIds((prev) => Array.from(new Set([...ids, ...prev]))),
    [setProductIds],
  );

  const value = useMemo(
    () => ({ productIds, toggleWishlist, isWishlisted, clearWishlist, restoreWishlist }),
    [productIds, toggleWishlist, isWishlisted, clearWishlist, restoreWishlist],
  );

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist() {
  const context = useContext(WishlistContext);
  if (!context) {
    throw new Error('useWishlist phải được dùng bên trong <WishlistProvider>');
  }
  return context;
}
