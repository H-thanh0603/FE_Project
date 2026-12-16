import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Modal from '../../common/Modal/Modal';
import { useCart } from '../../../context/CartContext';
import { useToast } from '../../../context/ToastContext';
import useCatalog from '../../../hooks/useCatalog';
import { getProductStockMap } from '../../../services/stockService';
import formatPrice from '../../../utils/formatPrice';
import './QuickViewModal.css';

/**
 * Modal xem nhanh thông tin sản phẩm và thêm vào giỏ hàng.
 * @param {Object} props
 * @param {Object|null} props.product
 * @param {boolean} props.isOpen
 * @param {() => void} props.onClose
 */
export default function QuickViewModal({ product, isOpen, onClose }) {
  const { getBrandName } = useCatalog();
  const { addItem } = useCart();
  const { showToast } = useToast();
  const [selectedSize, setSelectedSize] = useState(null);
  const [justAdded, setJustAdded] = useState(false);

  useEffect(() => {
    if (product?.sizes?.length) {
      const freshStock = getProductStockMap(product);
      const firstAvailable =
        product.sizes.find((s) => (freshStock[s] ?? 0) > 0) ?? product.sizes[0];
      setSelectedSize(firstAvailable);
      setJustAdded(false);
    }
  }, [product]);

  if (!product) return null;

  const stockMap = getProductStockMap(product);
  const currentStock = selectedSize != null ? (stockMap[selectedSize] ?? 0) : 0;
  const isOutOfStock = currentStock <= 0;
  const onSale = Boolean(product.oldPrice);

  const handleAddToCart = async () => {
    const result = await addItem(product, selectedSize);
    if (!result.ok) {
      if (result.requiresAuth) onClose();
      else showToast(result.error, 'info');
      return;
    }
    setJustAdded(true);
    const qtyText = result.added > 1 ? `${result.added}x ` : '';
    const capNote = result.capped
      ? ` Tồn kho size ${selectedSize} hiện có ${result.available} đôi.`
      : '';
    showToast(`Đã thêm ${qtyText}${product.name} (size ${selectedSize}) vào giỏ.${capNote}`);
    setTimeout(() => {
      setJustAdded(false);
      onClose();
    }, 1200);
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Xem nhanh sản phẩm" className="quickview-modal">
      <div className="quickview-layout">
        <div className="quickview-image-box">
          {product.image ? (
            <img src={product.image} alt={product.name} />
          ) : (
            <span className="icon" style={{ fontSize: 48, color: 'var(--color-muted)' }}>
              image
            </span>
          )}
        </div>

        <div className="quickview-info">
          <span className="quickview-brand">{getBrandName(product.brandId)}</span>
          <h3 className="quickview-name">{product.name}</h3>

          <div className="quickview-price-row">
            <span className="quickview-price">{formatPrice(product.price)}</span>
            {onSale && (
              <span className="quickview-old-price">{formatPrice(product.oldPrice)}</span>
            )}
          </div>

          <p className="quickview-desc">{product.description}</p>

          <div className="detail-block" style={{ marginBottom: 0 }}>
            <div className="shop-card-sizes-label">Chọn kích cỡ:</div>
            <div className="quickview-sizes">
              {product.sizes?.map((s) => {
                const sStock = stockMap[s] ?? 0;
                const sOut = sStock <= 0;
                return (
                  <button
                    key={s}
                    type="button"
                    className={`size-chip size-chip--stock${selectedSize === s ? ' selected' : ''}${sOut ? ' is-out-of-stock' : ''}`}
                    title={sOut ? `Size ${s} - Hết hàng` : `Size ${s} - Còn ${sStock} đôi`}
                    aria-label={`Size ${s}: ${sStock} đôi`}
                    onClick={() => setSelectedSize(s)}
                  >
                    <span>{s}</span>
                    <span className="size-chip-stock">{sStock} đôi</span>
                  </button>
                );
              })}
            </div>
            <div
              className={`detail-stock-status${
                isOutOfStock ? ' is-out' : currentStock <= 2 ? ' is-low' : ' is-available'
              }`}
            >
              <span className="icon" style={{ fontSize: 16 }}>
                {isOutOfStock ? 'block' : currentStock <= 2 ? 'local_fire_department' : 'check_circle'}
              </span>
              {isOutOfStock
                ? `Size ${selectedSize} đã hết hàng`
                : `Còn ${currentStock} đôi cho size ${selectedSize}`}
            </div>
          </div>

          <div className="quickview-actions">
            <button
              type="button"
              className="btn btn--dark"
              disabled={isOutOfStock}
              title={
                isOutOfStock
                  ? `Size ${selectedSize} đã hết hàng`
                  : justAdded
                    ? 'Đã thêm vào giỏ hàng'
                    : 'Thêm sản phẩm vào giỏ hàng'
              }
              onClick={handleAddToCart}
            >
              <span className="icon">{isOutOfStock ? 'block' : justAdded ? 'check' : 'shopping_bag'}</span>
              {isOutOfStock ? 'Hết hàng' : justAdded ? 'Đã thêm thành công' : 'Thêm vào giỏ'}
            </button>
            <Link
              to={`/products/${product.id}`}
              className="quickview-link"
              onClick={onClose}
            >
              Xem trang chi tiết đầy đủ →
            </Link>
          </div>
        </div>
      </div>
    </Modal>
  );
}
