import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useWishlist } from '../context/WishlistContext';
import { useToast } from '../context/ToastContext';
import useCatalog from '../hooks/useCatalog';
import ProductCard from '../components/product/ProductCard/ProductCard';
import QuickViewModal from '../components/product/QuickViewModal/QuickViewModal';
import ProductCardSkeleton from '../components/common/Skeleton/ProductCardSkeleton';
import useDocumentTitle from '../hooks/useDocumentTitle';

export default function Wishlist() {
  const { getProductById, isLoading, isError, refetch } = useCatalog();
  useDocumentTitle('Danh sách yêu thích');
  const { productIds, clearWishlist, restoreWishlist } = useWishlist();
  const { showToast } = useToast();
  const [quickViewProduct, setQuickViewProduct] = useState(null);
  const products = productIds.map(getProductById).filter(Boolean);

  const handleClearWishlist = () => {
    if (productIds.length === 0) return;
    const removedIds = [...productIds];
    const removedCount = products.length || removedIds.length;
    setQuickViewProduct(null);
    clearWishlist();
    showToast(`Đã xóa ${removedCount} sản phẩm khỏi danh sách yêu thích.`, 'info', {
      duration: 5000,
      action: {
        label: 'Hoàn tác',
        onClick: () => restoreWishlist(removedIds),
      },
    });
  };

  return (
    <div className="container">
      <div className="page">
        <div>
          <div className="eyebrow">Danh sách cá nhân</div>
          <h1 className="section-title">Sản Phẩm Yêu Thích</h1>
        </div>

        <div className="wishlist-toolbar">
          <p className="page-note">
            Hiện có <strong>{products.length}</strong> sản phẩm trong danh sách yêu thích
          </p>
          {products.length > 0 && (
            <button
              type="button"
              className="btn btn--outline"
              onClick={handleClearWishlist}
            >
              Xóa tất cả
            </button>
          )}
        </div>

        {isError ? (
          <div className="empty-state">
            <span className="icon">error</span>
            <p>Không tải được danh mục sản phẩm từ API.</p>
            <button type="button" className="btn btn--dark" onClick={refetch}>
              Thử lại
            </button>
          </div>
        ) : isLoading && productIds.length > 0 ? (
          <div className="product-grid" aria-busy="true" aria-label="Đang tải sản phẩm yêu thích">
            {productIds.map((id) => (
              <ProductCardSkeleton key={id} />
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="empty-state">
            <span className="icon">favorite_border</span>
            <p>Bạn chưa yêu thích sản phẩm nào. Bấm biểu tượng trái tim trên thẻ sản phẩm để lưu.</p>
            <Link to="/products" className="btn btn--dark">
              Khám phá sản phẩm
            </Link>
          </div>
        ) : (
          <div className="product-grid">
            {products.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onQuickView={setQuickViewProduct}
              />
            ))}
          </div>
        )}

        <QuickViewModal
          product={quickViewProduct}
          isOpen={Boolean(quickViewProduct)}
          onClose={() => setQuickViewProduct(null)}
        />
      </div>
    </div>
  );
}
