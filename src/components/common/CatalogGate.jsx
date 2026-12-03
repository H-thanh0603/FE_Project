import { useGetProductsQuery, useGetBrandsQuery } from '../../services/productService';
import Loading from './Loading/Loading';

export default function CatalogGate({ children }) {
  const products = useGetProductsQuery();
  const brands = useGetBrandsQuery();

  if (products.isError || brands.isError) {
    return (
      <main className="container page">
        <p role="alert">Không tải được danh mục sản phẩm. Vui lòng thử lại.</p>
        <button type="button" className="btn btn--dark" onClick={() => {
          products.refetch();
          brands.refetch();
        }}>Thử lại</button>
      </main>
    );
  }

  if (!products.data || !brands.data) {
    return <Loading message="Đang tải sản phẩm từ API..." fullPage />;
  }

  return children;
}
