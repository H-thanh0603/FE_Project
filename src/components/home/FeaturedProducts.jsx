import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import ProductCard from '../product/ProductCard/ProductCard';
import QuickViewModal from '../product/QuickViewModal/QuickViewModal';

const MAX_FEATURED = 8;

export default function FeaturedProducts({ featured, products }) {
  const tabs = featured.tabs ?? [];
  const [tab, setTab] = useState(tabs[0]?.id ?? 'new');
  const [quickViewProduct, setQuickViewProduct] = useState(null);
  const tabRefs = useRef({});

  const filtered = useMemo(
    () => products.filter((product) => product.tags?.includes(tab)),
    [products, tab],
  );
  const visibleProducts = filtered.slice(0, MAX_FEATURED);
  const emptyText = featured.emptyText || 'Chưa có sản phẩm trong nhóm này.';

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % tabs.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + tabs.length) % tabs.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = tabs.length - 1;
    if (nextIndex === null) return;

    event.preventDefault();
    const nextId = tabs[nextIndex]?.id;
    if (!nextId) return;
    setTab(nextId);
    tabRefs.current[nextId]?.focus();
  };

  return (
    <section className="section" id="products-grid">
      <div className="container">
        <div className="featured-head">
          <div>
            <div className="eyebrow">{featured.eyebrow}</div>
            <h2 className="section-title">{featured.title}</h2>
          </div>

          <div className="featured-tabs" role="tablist" aria-label="Lọc sản phẩm nổi bật">
            {tabs.map((item, index) => (
              <button
                key={item.id}
                ref={(node) => {
                  tabRefs.current[item.id] = node;
                }}
                id={`featured-tab-${item.id}`}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                aria-controls="featured-tabpanel"
                tabIndex={tab === item.id ? 0 : -1}
                className={`featured-tab${tab === item.id ? ' active' : ''}`}
                onClick={() => setTab(item.id)}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div
          id="featured-tabpanel"
          role="tabpanel"
          aria-labelledby={`featured-tab-${tab}`}
          tabIndex={-1}
        >
          {visibleProducts.length === 0 ? (
            <div className="empty-state">
              <span className="icon" aria-hidden="true">inventory_2</span>
              <p>{emptyText}</p>
            </div>
          ) : (
            <div className="featured-grid">
              {visibleProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onQuickView={setQuickViewProduct}
                />
              ))}
            </div>
          )}
        </div>

        <div className="featured-footer">
          <Link className="btn btn--outline" to={`/products?status=${encodeURIComponent(tab)}`}>
            {featured.viewAllLabel || 'Xem tất cả'}
            <span className="icon" aria-hidden="true">arrow_forward</span>
          </Link>
        </div>

        <QuickViewModal
          product={quickViewProduct}
          isOpen={Boolean(quickViewProduct)}
          onClose={() => setQuickViewProduct(null)}
        />
      </div>
    </section>
  );
}
