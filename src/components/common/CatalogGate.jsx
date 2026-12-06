import { useGetProductsQuery, useGetBrandsQuery } from '../../services/productService';

/**
 * Kích hoạt tải trước danh mục (products + brands) vào RTK Query cache
 * mà không chặn render khung trang, Navbar hay Hero.
 */
export default function CatalogGate({ children }) {
  useGetProductsQuery();
  useGetBrandsQuery();
  return children;
}
