import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { getProducts, getBrands } from '../services/productService';
import useDebounce from '../hooks/useDebounce';
import ProductCardSkeleton from '../components/common/Skeleton/ProductCardSkeleton';
import useDocumentTitle from '../hooks/useDocumentTitle';
import ProductCard from '../components/product/ProductCard/ProductCard';
import Pagination from '../components/common/Pagination/Pagination';
import SearchAutocomplete from '../components/common/SearchAutocomplete/SearchAutocomplete';
import QuickViewModal from '../components/product/QuickViewModal/QuickViewModal';
import homepage from '../data/homepage.json';

const PAGE_SIZE = 8;

const SORT_OPTIONS = [
  { value: 'default', label: 'Sắp xếp: Mặc định' },
  { value: 'price-asc', label: 'Giá: Thấp đến cao' },
  { value: 'price-desc', label: 'Giá: Cao đến thấp' },
  { value: 'rating-desc', label: 'Đánh giá cao nhất' },
  { value: 'name-asc', label: 'Tên: A đến Z' },
];
const VALID_SORT_VALUES = new Set(SORT_OPTIONS.map((option) => option.value));

const STATUS_FILTERS = [
  { id: 'all', label: 'Tất cả' },
  { id: 'bestseller', label: 'Bán chạy / Hot seller' },
  { id: 'sale', label: 'Đang giảm giá' },
  { id: 'new', label: 'Hàng mới' },
  { id: 'limited', label: 'Limited' },
  { id: 'pro', label: 'Pro Hoops' },
];
const VALID_STATUS_IDS = new Set(STATUS_FILTERS.map((item) => item.id));

function sanitizePriceParam(value) {
  if (!value) return '';
  const trimmed = value.trim();
  return /^\d+$/.test(trimmed) ? trimmed : '';
}

function parsePageParam(value) {
  if (!value) return 1;
  const parsed = Number.parseInt(value, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 1;
}

function matchesStatus(product, status) {
  if (status === 'all') return true;
  if (status === 'sale') {
    return product.tags.includes('sale') && product.oldPrice > product.price;
  }
  return product.tags.includes(status);
}

export default function Products() {
  useDocumentTitle('Tất cả sản phẩm');
  const products = getProducts();
  const brands = getBrands();
  const categories = homepage.categories.items;
  const categoryIds = categories.map((item) => item.category);
  const brandIds = brands.map((item) => item.id);
  const sizes = [...new Set(products.flatMap((product) => product.sizes))]
    .sort((a, b) => a - b);
  const sizeStrings = sizes.map(String);
  const colors = [...new Set(products.flatMap((product) => product.colors))];
  const [searchParams, setSearchParams] = useSearchParams();

  const requestedQuery = searchParams.get('q') ?? '';
  const requestedCategory = searchParams.get('category');
  const requestedBrand = searchParams.get('brand');
  const requestedSize = searchParams.get('size');
  const requestedColor = searchParams.get('color');
  const requestedStatus = searchParams.get('status');
  const requestedSort = searchParams.get('sort');

  const category = categoryIds.includes(requestedCategory) ? requestedCategory : 'all';
  const brand = brandIds.includes(requestedBrand) ? requestedBrand : 'all';
  const size = sizeStrings.includes(requestedSize) ? requestedSize : 'all';
  const color = colors.includes(requestedColor) ? requestedColor : 'all';
  const status = VALID_STATUS_IDS.has(requestedStatus) ? requestedStatus : 'all';
  const minPrice = sanitizePriceParam(searchParams.get('minPrice'));
  const maxPrice = sanitizePriceParam(searchParams.get('maxPrice'));
  const sort = VALID_SORT_VALUES.has(requestedSort) ? requestedSort : 'default';
  const page = parsePageParam(searchParams.get('page'));

  const [search, setSearch] = useState(requestedQuery);
  const [quickViewProduct, setQuickViewProduct] = useState(null);
  const [loading, setLoading] = useState(false);
  const debouncedSearch = useDebounce(search);
  const firstLoad = useRef(true);
  const activeCategory = categories.find((item) => item.category === category);
  const minPriceValue = minPrice === '' ? null : Number(minPrice);
  const maxPriceValue = maxPrice === '' ? null : Number(maxPrice);
  const invalidPriceRange =
    minPriceValue !== null &&
    maxPriceValue !== null &&
    minPriceValue > maxPriceValue;
  const hasActiveFilters =
    brand !== 'all' ||
    category !== 'all' ||
    search.trim() !== '' ||
    size !== 'all' ||
    color !== 'all' ||
    status !== 'all' ||
    minPrice !== '' ||
    maxPrice !== '';

  const updateFilterParam = (key, value, defaultValue = 'all', options = {}) => {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      if (value === defaultValue || value === '') {
        next.delete(key);
      } else {
        next.set(key, value);
      }
      next.delete('page');
      return next;
    }, options);
  };

  const setCategory = (value) => updateFilterParam('category', value);
  const setBrand = (value) => updateFilterParam('brand', value);
  const setSize = (value) => updateFilterParam('size', value);
  const setColor = (value) => updateFilterParam('color', value);
  const setStatus = (value) => updateFilterParam('status', value);
  const setSort = (value) => updateFilterParam('sort', value, 'default');
  const setMinPrice = (value) =>
    updateFilterParam('minPrice', sanitizePriceParam(value), '', { replace: true });
  const setMaxPrice = (value) =>
    updateFilterParam('maxPrice', sanitizePriceParam(value), '', { replace: true });

  const setPage = (nextPage) => {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      if (nextPage <= 1) {
        next.delete('page');
      } else {
        next.set('page', String(nextPage));
      }
      return next;
    });
  };

  useEffect(() => {
    setSearch(requestedQuery);
  }, [requestedQuery]);

  // Đồng bộ từ khóa tìm kiếm đã debounce lên URL mà không đụng trang khi điều hướng Back/Forward.
  useEffect(() => {
    if (debouncedSearch !== search) return;
    const normalizedSearch = debouncedSearch.trim();
    const normalizedQuery = requestedQuery.trim();
    if (normalizedSearch === normalizedQuery) return;

    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (normalizedSearch === '') {
          next.delete('q');
        } else {
          next.set('q', normalizedSearch);
        }
        next.delete('page');
        return next;
      },
      { replace: true },
    );
  }, [debouncedSearch, requestedQuery, search, setSearchParams]);

  const clearFilters = () => {
    setSearch('');
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      [
        'category',
        'q',
        'brand',
        'size',
        'color',
        'status',
        'minPrice',
        'maxPrice',
        'page',
      ].forEach((key) => next.delete(key));
      return next;
    });
  };

  const filtered = useMemo(
    () =>
      products.filter(
        (product) =>
          !invalidPriceRange &&
          (category === 'all' || product.category === category) &&
          (brand === 'all' || product.brandId === brand) &&
          product.name.toLowerCase().includes(debouncedSearch.trim().toLowerCase()) &&
          (size === 'all' || product.sizes.includes(Number(size))) &&
          (color === 'all' || product.colors.includes(color)) &&
          matchesStatus(product, status) &&
          (minPriceValue === null || product.price >= minPriceValue) &&
          (maxPriceValue === null || product.price <= maxPriceValue),
      ),
    [
      brand,
      category,
      color,
      debouncedSearch,
      invalidPriceRange,
      maxPriceValue,
      minPriceValue,
      products,
      size,
      status,
    ],
  );

  const sorted = useMemo(() => {
    const result = [...filtered];

    switch (sort) {
      case 'price-asc':
        return result.sort((a, b) => a.price - b.price);
      case 'price-desc':
        return result.sort((a, b) => b.price - a.price);
      case 'rating-desc':
        return result.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
      case 'name-asc':
        return result.sort((a, b) => a.name.localeCompare(b.name, 'vi'));
      default:
        return result;
    }
  }, [filtered, sort]);

  // Hiện skeleton trong lúc đổi filter hoặc chuyển trang.
  useEffect(() => {
    if (firstLoad.current) {
      firstLoad.current = false;
      return undefined;
    }
    setLoading(true);
    const timer = setTimeout(() => setLoading(false), 350);
    return () => clearTimeout(timer);
  }, [
    brand,
    category,
    color,
    debouncedSearch,
    maxPrice,
    minPrice,
    page,
    size,
    sort,
    status,
  ]);

  const totalPages = Math.ceil(sorted.length / PAGE_SIZE);
  const currentPage = Math.min(page, Math.max(totalPages, 1));
  const visibleProducts = sorted.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );
  const firstVisibleProduct = sorted.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const lastVisibleProduct = Math.min(currentPage * PAGE_SIZE, sorted.length);

  return (
    <div className="container">
      <div className="page">
        <div>
          <div className="eyebrow">Cửa hàng KINETIC</div>
          <h1 className="section-title">{activeCategory?.name ?? 'Tất Cả Sản Phẩm'}</h1>
        </div>

        <div className="toolbar">
          <SearchAutocomplete
            value={search}
            onChange={setSearch}
            placeholder="Tìm kiếm giày..."
          />
          <select
            className="input"
            value={brand}
            onChange={(event) => setBrand(event.target.value)}
            aria-label="Lọc theo thương hiệu"
          >
            <option value="all">Tất cả thương hiệu</option>
            {brands.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
          <select
            className="input"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            aria-label="Lọc theo danh mục"
          >
            <option value="all">Tất cả danh mục</option>
            {categories.map((item) => (
              <option key={item.category} value={item.category}>
                {item.name}
              </option>
            ))}
          </select>
          <select
            className="input"
            value={sort}
            onChange={(event) => setSort(event.target.value)}
            aria-label="Sắp xếp sản phẩm"
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn btn--outline"
            onClick={clearFilters}
            disabled={!hasActiveFilters}
          >
            Xóa bộ lọc
          </button>
        </div>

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
                    onClick={() => setStatus(item.id)}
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
                onChange={(event) => setMinPrice(event.target.value)}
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
                onChange={(event) => setMaxPrice(event.target.value)}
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
                  onClick={() => setSize('all')}
                >
                  Tất cả
                </button>
                {sizes.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className={`size-chip${size === String(item) ? ' selected' : ''}`}
                    aria-pressed={size === String(item)}
                    onClick={() => setSize(size === String(item) ? 'all' : String(item))}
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
                  onClick={() => setColor('all')}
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
                    onClick={() => setColor(color === item ? 'all' : item)}
                  />
                ))}
              </div>
            </div>
          </div>
        </section>

        {invalidPriceRange && (
          <p className="form-error" role="alert">
            Giá tối thiểu không được lớn hơn giá tối đa.
          </p>
        )}

        <p className="page-note">
          Hiển thị <strong>{firstVisibleProduct}–{lastVisibleProduct}</strong> / {sorted.length}{' '}
          sản phẩm phù hợp ({products.length} sản phẩm trong cửa hàng)
        </p>

        {loading ? (
          <div className="product-grid" aria-busy="true" aria-label="Đang tải sản phẩm">
            {Array.from({ length: Math.min(visibleProducts.length || PAGE_SIZE, PAGE_SIZE) }, (_, i) => (
              <ProductCardSkeleton key={i} />
            ))}
          </div>
        ) : sorted.length === 0 ? (
          <div className="empty-state">
            <span className="icon">search_off</span>
            <p>Không tìm thấy sản phẩm nào phù hợp.</p>
            {hasActiveFilters && (
              <button type="button" className="btn btn--outline" onClick={clearFilters}>
                Xóa bộ lọc
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="product-grid">
              {visibleProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onQuickView={setQuickViewProduct}
                />
              ))}
            </div>
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={setPage}
            />
          </>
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
