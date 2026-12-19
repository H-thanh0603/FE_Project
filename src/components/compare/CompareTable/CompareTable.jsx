import { Link } from 'react-router-dom';
import { useCart } from '../../../context/CartContext';
import { useCompare } from '../../../context/CompareContext';
import { useToast } from '../../../context/ToastContext';
import useCatalog from '../../../hooks/useCatalog';
import { useGetReviewsQuery } from '../../../services/reviewsApi';
import { getProductStockMap } from '../../../services/stockService';
import { useGetHomepageQuery } from '../../../services/homepageService';
import formatPrice from '../../../utils/formatPrice';
import './CompareTable.css';

const TAG_LABELS = {
  new: 'Mới',
  bestseller: 'Bán chạy',
  sale: 'Giảm giá',
  limited: 'Limited',
  pro: 'Pro',
};

function getCategoryName(categories, categoryId) {
  return categories.find((item) => item.category === categoryId)?.name ?? categoryId;
}

function CompareRating({ productId }) {
  const { data: reviews = [], isLoading, isError } = useGetReviewsQuery(productId);

  if (isLoading) return <span>Đang tải...</span>;
  if (isError) return <span>Không tải được</span>;
  if (reviews.length === 0) return <span>Chưa có đánh giá (0)</span>;

  const averageRating =
    reviews.reduce((sum, review) => sum + Number(review.rating), 0) / reviews.length;

  return (
    <span className="compare-rating">
      <span className="icon icon--fill">star</span>
      {averageRating.toFixed(1)} ({reviews.length})
    </span>
  );
}

export default function CompareTable({ products }) {
  const { getBrandName } = useCatalog();
  const { data: homepage } = useGetHomepageQuery();
  const categories = homepage?.categories?.items ?? [];
  const { removeCompare } = useCompare();
  const { addItem } = useCart();
  const { showToast } = useToast();

  const handleAddToCart = async (product) => {
    const stockMap = getProductStockMap(product);
    const size = product.sizes.find((s) => (stockMap[s] ?? 0) > 0) ?? product.sizes[0];
    const result = await addItem(product, size);
    if (!result.ok) {
      if (!result.requiresAuth) showToast(result.error, 'info');
      return;
    }
    const qtyText = result.added > 1 ? `${result.added}x ` : '';
    const capNote = result.capped ? ` Tồn kho size ${size} hiện có ${result.available} đôi.` : '';
    showToast(`Đã thêm ${qtyText}${product.name} (size ${size}) vào giỏ.${capNote}`);
  };

  const rows = [
    {
      label: 'Giá',
      render: (product) => (
        <span className="compare-price">{formatPrice(product.price)}</span>
      ),
    },
    { label: 'Thương hiệu', render: (product) => getBrandName(product.brandId) },
    { label: 'Danh mục', render: (product) => getCategoryName(categories, product.category) },
    {
      label: 'Đánh giá',
      render: (product) => <CompareRating productId={product.id} />,
    },
    { label: 'Kích cỡ', render: (product) => product.sizes.join(' · ') },
    {
      label: 'Màu sắc',
      render: (product) => (
        <span className="compare-colors">
          {product.colors.map((color) => (
            <span
              key={color}
              className="shop-card-swatch"
              style={{ background: color }}
              title={color}
            />
          ))}
        </span>
      ),
    },
    {
      label: 'Nhãn',
      render: (product) => product.tags.map((tag) => TAG_LABELS[tag] ?? tag).join(' · '),
    },
    { label: 'Mô tả', render: (product) => product.description },
    {
      label: 'Hành động',
      render: (product) => (
        <button type="button" className="btn btn--dark" onClick={() => handleAddToCart(product)}>
          <span className="icon">shopping_bag</span>
          Thêm vào giỏ
        </button>
      ),
    },
  ];

  return (
    <div className="compare-scroll">
      <table className="compare-table">
        <caption className="compare-caption">
          So sánh {products.length} sản phẩm đã chọn
        </caption>
        <thead>
          <tr>
            <th scope="col" className="compare-corner">
              Sản phẩm
            </th>
            {products.map((product) => (
              <th key={product.id} scope="col">
                <div className="compare-head">
                  <button
                    type="button"
                    className="compare-remove"
                    aria-label={`Bỏ ${product.name} khỏi mục so sánh`}
                    title={`Bỏ ${product.name} khỏi mục so sánh`}
                    onClick={() => removeCompare(product.id)}
                  >
                    <span aria-hidden="true">×</span>
                  </button>
                  <Link to={`/products/${product.id}`} className="compare-head-image">
                    {product.image ? (
                      <img src={product.image} alt={product.name} />
                    ) : (
                      <span className="icon">image</span>
                    )}
                  </Link>
                  <Link to={`/products/${product.id}`} className="compare-head-name">
                    {product.name}
                  </Link>
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label}>
              <th scope="row">{row.label}</th>
              {products.map((product) => (
                <td key={product.id}>{row.render(product)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
