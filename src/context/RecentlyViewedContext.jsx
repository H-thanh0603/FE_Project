import { createContext, useCallback, useContext, useMemo } from 'react';
import useAccountStorage from '../hooks/useAccountStorage';
import { STORAGE_KEYS } from '../utils/constants';

const RecentlyViewedContext = createContext(null);
const MAX_RECENTLY_VIEWED = 8;
const EMPTY_PRODUCT_IDS = [];

export function RecentlyViewedProvider({ children }) {
  const [productIds, setProductIds] = useAccountStorage(
    STORAGE_KEYS.RECENTLY_VIEWED,
    EMPTY_PRODUCT_IDS,
  );

  const recordView = useCallback((productId) => {
    setProductIds((previous) => [
      productId,
      ...previous.filter((id) => id !== productId),
    ].slice(0, MAX_RECENTLY_VIEWED));
  }, [setProductIds]);

  const clearRecentlyViewed = useCallback(() => setProductIds([]), [setProductIds]);

  const value = useMemo(
    () => ({ productIds, recordView, clearRecentlyViewed }),
    [productIds, recordView, clearRecentlyViewed],
  );

  return (
    <RecentlyViewedContext.Provider value={value}>
      {children}
    </RecentlyViewedContext.Provider>
  );
}

export function useRecentlyViewed() {
  const context = useContext(RecentlyViewedContext);
  if (!context) {
    throw new Error('useRecentlyViewed phải được dùng bên trong <RecentlyViewedProvider>');
  }
  return context;
}
