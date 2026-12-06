import { useMemo, useState } from 'react';
import homepage from '../../data/homepage.json';
import useCatalog from '../../hooks/useCatalog';
import ProductCard from '../product/ProductCard/ProductCard';
import ProductCardSkeleton from '../common/Skeleton/ProductCardSkeleton';
import QuickViewModal from '../product/QuickViewModal/QuickViewModal';

export default function FeaturedProducts() {
  const { getProducts, isLoading, isError, refetch } = useCatalog();
  const { featured } = homepage;
  const products = getProducts();
  const [tab, setTab] = useState(featured.tabs[0]?.id ?? 'new');
  const [quickViewProduct, setQuickViewProduct] = useState(null);

  const filtered = useMemo(
    () => products.filter((product) => product.tags.includes(tab)),
    [products, tab],
  );

  return (
    <section className="section" id="products-grid">
      <div className="container">
        <div className="featured-head">
          <div>
            <div className="eyebrow">{featured.eyebrow}</div>
            <h2 className="section-title">{featured.title}</h2>
          </div>

          <div className="featured-tabs">
            {featured.tabs.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`featured-tab${tab === item.id ? ' active' : ''}`}
                onClick={() => setTab(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {isError ? (
          <div className="empty-state">
            <span className="icon">error</span>
            <p>Không tải được danh mục sản phẩm từ API.</p>
            <button type="button" className="btn btn--dark" onClick={refetch}>
              Thử lại
            </button>
          </div>
        ) : isLoading ? (
          <div className="featured-grid" aria-busy="true" aria-label="Đang tải sản phẩm nổi bật">
            {Array.from({ length: 4 }, (_, i) => (
              <ProductCardSkeleton key={i} />
            ))}
          </div>
        ) : (
          <div className="featured-grid">
            {filtered.map((product) => (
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
    </section>
  );
}
