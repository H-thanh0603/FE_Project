import { createContext, useCallback, useContext, useMemo } from 'react';
import useAccountStorage from '../hooks/useAccountStorage';
import { STORAGE_KEYS } from '../utils/constants';

export const MAX_COMPARE = 4;
const EMPTY_PRODUCT_IDS = [];

const CompareContext = createContext(null);

export function CompareProvider({ children }) {
  // Danh sách id sản phẩm đang so sánh, tối đa MAX_COMPARE
  const [productIds, setProductIds] = useAccountStorage(
    STORAGE_KEYS.COMPARE,
    EMPTY_PRODUCT_IDS,
  );

  const isComparing = useCallback((productId) => productIds.includes(productId), [productIds]);
  const isFull = productIds.length >= MAX_COMPARE;

  const toggleCompare = useCallback(
    (productId) =>
      setProductIds((prev) => {
        if (prev.includes(productId)) return prev.filter((id) => id !== productId);
        if (prev.length >= MAX_COMPARE) return prev;
        return [...prev, productId];
      }),
    [setProductIds],
  );

  const removeCompare = useCallback(
    (productId) => setProductIds((prev) => prev.filter((id) => id !== productId)),
    [setProductIds],
  );

  const clearCompare = useCallback(() => setProductIds([]), [setProductIds]);

  const value = useMemo(
    () => ({
      productIds,
      isComparing,
      isFull,
      toggleCompare,
      removeCompare,
      clearCompare,
    }),
    [productIds, isComparing, isFull, toggleCompare, removeCompare, clearCompare],
  );

  return <CompareContext.Provider value={value}>{children}</CompareContext.Provider>;
}

export function useCompare() {
  const context = useContext(CompareContext);
  if (!context) {
    throw new Error('useCompare phải được dùng bên trong <CompareProvider>');
  }
  return context;
}
