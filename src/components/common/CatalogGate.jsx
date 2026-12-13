import { useEffect } from 'react';
import { useDispatch } from 'react-redux';
import {
  catalogApi,
  useGetProductsQuery,
  useGetBrandsQuery,
} from '../../services/productService';
import { STORAGE_KEYS } from '../../utils/constants';

function getStoredProducts(serializedDb) {
  if (!serializedDb) return null;
  return JSON.stringify(JSON.parse(serializedDb)?.products ?? null);
}

/**
 * Kích hoạt tải trước danh mục (products + brands) vào RTK Query cache
 * mà không chặn render khung trang, Navbar hay Hero.
 */
export default function CatalogGate({ children }) {
  const dispatch = useDispatch();
  useGetProductsQuery();
  useGetBrandsQuery();

  useEffect(() => {
    const handleStorage = (event) => {
      if (event.key !== STORAGE_KEYS.MOCK_DB) return;
      try {
        if (getStoredProducts(event.oldValue) !== getStoredProducts(event.newValue)) {
          dispatch(catalogApi.util.invalidateTags(['Products']));
        }
      } catch (error) {
        console.error('Không thể so sánh dữ liệu sản phẩm giữa các tab.', error);
        dispatch(catalogApi.util.invalidateTags(['Products']));
      }
    };

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [dispatch]);

  return children;
}
