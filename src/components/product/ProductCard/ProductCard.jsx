import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useCart } from '../../../context/CartContext';
import { useWishlist } from '../../../context/WishlistContext';
import { useCompare, MAX_COMPARE } from '../../../context/CompareContext';
import { useToast } from '../../../context/ToastContext';
import useCatalog from '../../../hooks/useCatalog';
import { getProductStockMap } from '../../../services/stockService';
import formatPrice from '../../../utils/formatPrice';
import { getProductBadge } from '../../../utils/productLabels';
import './ProductCard.css';

export default function ProductCard({ product, onQuickView }) {
  const { getBrandName } = useCatalog();
  const { addItem } = useCart();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const { isComparing, toggleCompare, isFull } = useCompare();
  const { showToast } = useToast();
  const stockMap = getProductStockMap(product);
  const firstInStockSize =
    product.sizes.find((s) => (stockMap[s] ?? 0) > 0) ?? product.sizes[0] ?? null;
  const [size, setSize] = useState(firstInStockSize);
  const [justAdded, setJustAdded] = useState(false);

  const selectedStock = size != null ? (stockMap[size] ?? 0) : 0;
  const isOutOfStock = selectedStock <= 0;

  const handleAdd = async () => {
    const result = await addItem(product, size);
    if (!result.ok) {
      if (!result.requiresAuth) showToast(result.error, 'info');
      return;
    }
    setJustAdded(true);
    const qtyText = result.added > 1 ? `${result.added}x ` : '';
    const capNote = result.capped ? ` Tồn kho size ${size} hiện có ${result.available} đôi.` : '';
    showToast(`Đã thêm ${qtyText}${product.name} (size ${size}) vào giỏ.${capNote}`);
    setTimeout(() => setJustAdded(false), 1500);
  };

  const wishlisted = isWishlisted(product.id);
  const comparing = isComparing(product.id);
  const onSale = Boolean(product.oldPrice);
  const badge = getProductBadge(product);

  return (
    <article className="shop-card">
      <div>
        <div className="shop-card-image">
          {badge && (
            <span className={`shop-card-tag${badge.tone ? ` shop-card-tag--${badge.tone}` : ''}`}>
              {badge.label}
            </span>
          )}
          <button
            type="button"
            aria-label={wishlisted ? 'Bỏ khỏi danh sách yêu thích' : 'Thêm vào danh sách yêu thích'}
            title={wishlisted ? 'Bỏ khỏi danh sách yêu thích' : 'Thêm vào danh sách yêu thích'}
            className={`fav-btn${wishlisted ? ' active' : ''}`}
            onClick={() => toggleWishlist(product.id)}
          >
            <span className={`icon${wishlisted ? ' icon--fill' : ''}`}>favorite</span>
          </button>
          <button
            type="button"
            aria-label={comparing
              ? `Bỏ ${product.name} khỏi mục so sánh`
              : `Thêm ${product.name} vào mục so sánh`}
            aria-pressed={comparing}
            className={`fav-btn compare-btn${comparing ? ' active' : ''}`}
            disabled={!comparing && isFull}
            title={comparing
              ? 'Bỏ khỏi mục so sánh'
              : isFull
                ? `Chỉ so sánh tối đa ${MAX_COMPARE} sản phẩm`
                : 'Thêm vào mục so sánh'}
            onClick={() => toggleCompare(product.id)}
          >
            <span className="icon">compare_arrows</span>
          </button>
          <Link to={`/products/${product.id}`}>
            {product.image ? (
              <img src={product.image} alt={product.name} loading="lazy" />
            ) : (
              <span className="shop-card-image-placeholder icon" aria-label="Chưa có ảnh sản phẩm">
                image
              </span>
            )}
          </Link>
          {onQuickView && (
            <button
              type="button"
              className="shop-card-quickview"
              onClick={(e) => {
                e.preventDefault();
                onQuickView(product);
              }}
              aria-label={`Xem nhanh ${product.name}`}
            >
              <span className="icon">visibility</span>
              Xem nhanh
            </button>
          )}
        </div>

        {product.colors?.length > 0 && (
          <div className="shop-card-colors">
            {product.colors.map((color) => (
              <span key={color} className="shop-card-swatch" style={{ background: color }} />
            ))}
          </div>
        )}

        {product.rating && (
          <div className="shop-card-rating">
            <span className="icon icon--fill" style={{ fontSize: 14 }}>star</span>
            <span className="shop-card-rating-score">{product.rating}</span>
            <span className="shop-card-rating-count">({product.reviews})</span>
          </div>
        )}

        <p className="shop-card-brand">{getBrandName(product.brandId)}</p>
        <h3 className="shop-card-name">
          <Link to={`/products/${product.id}`}>{product.name}</Link>
        </h3>
        <p className="shop-card-desc">{product.description}</p>
      </div>

      <div>
        <div className="shop-card-sizes-label">Chọn kích cỡ:</div>
        <div className="shop-card-sizes">
          {product.sizes.map((s) => {
            const sOut = (stockMap[s] ?? 0) <= 0;
            return (
              <button
                key={s}
                type="button"
                className={`size-chip${size === s ? ' selected' : ''}${sOut ? ' is-out-of-stock' : ''}`}
                title={sOut ? `Size ${s} - Hết hàng` : `Size ${s} - Còn ${stockMap[s]} đôi`}
                aria-label={`Size ${s}: ${stockMap[s] ?? 0} đôi`}
                onClick={() => setSize(s)}
              >
                {s}
              </button>
            );
          })}
        </div>

        <div className="shop-card-footer">
          <div>
            <span className={`shop-card-price${onSale ? '' : ' shop-card-price--dark'}`}>
              {formatPrice(product.price)}
            </span>
            {onSale && <span className="shop-card-old-price">{formatPrice(product.oldPrice)}</span>}
          </div>
          <button
            type="button"
            className="add-btn"
            disabled={isOutOfStock}
            aria-label={
              isOutOfStock
                ? `Size ${size} đã hết hàng`
                : justAdded
                  ? 'Đã thêm vào giỏ hàng'
                  : 'Thêm vào giỏ hàng'
            }
            title={
              isOutOfStock
                ? `Size ${size} đã hết hàng`
                : justAdded
                  ? 'Đã thêm vào giỏ hàng'
                  : 'Thêm vào giỏ hàng'
            }
            onClick={handleAdd}
          >
            <span className="icon">{isOutOfStock ? 'block' : justAdded ? 'check' : 'shopping_bag'}</span>
          </button>
        </div>
      </div>
    </article>
  );
}
