import './Loading.css';

/**
 * Trạng thái tải dữ liệu / trang lazy dùng chung.
 * @param {Object} props
 * @param {string} [props.message] - Thông điệp hiển thị cạnh vòng quay
 * @param {boolean} [props.fullPage] - Bọc trong container/page khi làm fallback cho route
 */
export default function Loading({ message = 'Đang tải...', fullPage = false }) {
  const indicator = (
    <div className="loading-indicator" role="status" aria-live="polite">
      <span className="loading-spinner" aria-hidden="true" />
      <span className="loading-text">{message}</span>
    </div>
  );

  if (!fullPage) return indicator;

  return (
    <div className="container">
      <div className="page">{indicator}</div>
    </div>
  );
}
