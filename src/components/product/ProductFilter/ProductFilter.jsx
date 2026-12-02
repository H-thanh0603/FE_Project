export const STATUS_FILTERS = [
  { id: 'all', label: 'Tất cả' },
  { id: 'bestseller', label: 'Bán chạy / Hot seller' },
  { id: 'sale', label: 'Đang giảm giá' },
  { id: 'new', label: 'Hàng mới' },
  { id: 'limited', label: 'Limited' },
  { id: 'pro', label: 'Pro Hoops' },
];

export const VALID_STATUS_IDS = new Set(STATUS_FILTERS.map((item) => item.id));

export default function ProductFilter({
  status,
  onStatusChange,
  minPrice,
  maxPrice,
  onMinPriceChange,
  onMaxPriceChange,
  sizes,
  size,
  onSizeChange,
  colors,
  color,
  onColorChange,
}) {
  return (
    <section className="product-filters" aria-label="Bộ lọc sản phẩm">
      <div className="product-filter-row">
        <div className="product-filter-group">
          <span className="product-filter-label">Trạng thái</span>
          <div
            className="product-filter-options"
            role="group"
            aria-label="Lọc theo trạng thái sản phẩm"
          >
            {STATUS_FILTERS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`product-status-chip${status === item.id ? ' selected' : ''}`}
                aria-pressed={status === item.id}
                onClick={() => onStatusChange(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="product-filter-row">
        <label className="product-filter-group">
          <span className="product-filter-label">Giá từ (₫)</span>
          <input
            type="number"
            className="input"
            min="0"
            step="100000"
            placeholder="Không giới hạn"
            aria-label="Giá thấp nhất bằng đồng"
            value={minPrice}
            onChange={(event) => onMinPriceChange(event.target.value)}
          />
        </label>
        <label className="product-filter-group">
          <span className="product-filter-label">Đến (₫)</span>
          <input
            type="number"
            className="input"
            min="0"
            step="100000"
            placeholder="Không giới hạn"
            aria-label="Giá cao nhất bằng đồng"
            value={maxPrice}
            onChange={(event) => onMaxPriceChange(event.target.value)}
          />
        </label>
      </div>

      <div className="product-filter-row">
        <div className="product-filter-group">
          <span className="product-filter-label">Kích cỡ</span>
          <div className="product-filter-options">
            <button
              type="button"
              className={`size-chip${size === 'all' ? ' selected' : ''}`}
              aria-pressed={size === 'all'}
              onClick={() => onSizeChange('all')}
            >
              Tất cả
            </button>
            {sizes.map((item) => (
              <button
                key={item}
                type="button"
                className={`size-chip${size === String(item) ? ' selected' : ''}`}
                aria-pressed={size === String(item)}
                onClick={() => onSizeChange(size === String(item) ? 'all' : String(item))}
              >
                {item}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="product-filter-row">
        <div className="product-filter-group">
          <span className="product-filter-label">Màu sắc</span>
          <div className="product-filter-options">
            <button
              type="button"
              className={`product-color-option${color === 'all' ? ' selected' : ''}`}
              aria-label="Tất cả màu sắc"
              aria-pressed={color === 'all'}
              onClick={() => onColorChange('all')}
            >
              Tất cả
            </button>
            {colors.map((item) => (
              <button
                key={item}
                type="button"
                className={`product-color-swatch${color === item ? ' selected' : ''}`}
                style={{ '--swatch-color': item }}
                title={item}
                aria-label={`Màu ${item}`}
                aria-pressed={color === item}
                onClick={() => onColorChange(color === item ? 'all' : item)}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
