import { Link } from 'react-router-dom';
import { getProductStockMap } from '../../services/stockService';
import formatPrice from '../../utils/formatPrice';

export default function HotProductSection({ content, hot }) {
  const product = hot?.product;
  if (!product) return null;

  const stockMap = getProductStockMap(product);
  const totalStock = Object.values(stockMap).reduce(
    (sum, stock) => sum + (Number.isFinite(stock) ? stock : 0),
    0,
  );
  const hasSales = hot.rankingBasis === 'sales' && hot.soldCount > 0;
  const hasDiscount = Number(product.oldPrice) > Number(product.price);
  const productUrl = `/products/${product.id}`;

  return (
    <section className="section section--dark" id="hot-product" aria-labelledby="hot-product-title">
      <div className="container">
        <div className="hot-product-box">
          <div className="hot-product-copy">
            <div className="hot-product-tags">
              <span className="hot-product-badge">{content.badge}</span>
              <span className="hot-product-note">{content.note}</span>
            </div>

            <div className="hot-product-eyebrow">{content.eyebrow}</div>
            <h2 className="hot-product-title" id="hot-product-title">{content.title}</h2>
            <p className="hot-product-description">{content.description}</p>

            <div className="hot-product-card">
              <h3 className="hot-product-name">{product.name}</h3>
              <div className="hot-product-meta">
                {product.reviews > 0 ? (
                  <span className="hot-product-rating">
                    <span className="icon icon--fill" aria-hidden="true">star</span>
                    {product.rating}
                    <span className="hot-product-reviews">({product.reviews} đánh giá)</span>
                  </span>
                ) : (
                  <span className="hot-product-no-reviews">Chưa có đánh giá</span>
                )}
                <span className={`hot-product-stock${totalStock > 0 ? ' hot-product-stock--available' : ''}`}>
                  {totalStock > 0 ? `Còn ${totalStock} đôi` : 'Tạm hết hàng'}
                </span>
              </div>
              {!hasSales && (
                <p className="hot-product-reason">{content.fallbackNote}</p>
              )}
            </div>

            <div className="hot-product-actions">
              <Link to={productUrl} className="btn btn--red">
                <span className="icon" aria-hidden="true">shopping_bag</span>
                {content.cta}
              </Link>
            </div>
          </div>

          <Link
            to={productUrl}
            className="hot-product-visual"
            aria-label={`Xem chi tiết ${product.name}`}
          >
            <span className="hot-product-visual-badge">{content.badge}</span>
            {product.image ? (
              <img src={product.image} alt={product.name} loading="lazy" />
            ) : (
              <span className="icon hot-product-placeholder" aria-hidden="true">image</span>
            )}
            <div className="hot-product-price-tag">
              <span className="hot-product-price">{formatPrice(product.price)}</span>
              {hasDiscount && (
                <span className="hot-product-old-price">{formatPrice(product.oldPrice)}</span>
              )}
            </div>
          </Link>
        </div>
      </div>
    </section>
  );
}
