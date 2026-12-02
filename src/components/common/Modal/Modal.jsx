import { useEffect, useId, useRef } from 'react';
import useFocusTrap from '../../../hooks/useFocusTrap';
import './Modal.css';

/**
 * Component Modal dùng chung trong ứng dụng.
 * @param {Object} props
 * @param {boolean} props.isOpen - Trạng thái hiển thị modal
 * @param {() => void} props.onClose - Hàm đóng modal
 * @param {string} [props.title] - Tiêu đề modal
 * @param {string} [props.ariaLabel] - Nhãn trợ năng khi không truyền title
 * @param {React.ReactNode} props.children - Nội dung bên trong
 * @param {string} [props.className] - Class phụ
 */
export default function Modal({
  isOpen,
  onClose,
  title,
  ariaLabel = 'Hộp thoại',
  children,
  className = '',
}) {
  const dialogRef = useRef(null);
  const titleId = useId();

  useFocusTrap(dialogRef, isOpen);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className={`modal-content ${className}`.trim()}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-label={title ? undefined : ariaLabel}
        tabIndex={-1}
      >
        {title && (
          <div className="modal-header">
            <h2 id={titleId} className="modal-title">{title}</h2>
            <button
              type="button"
              className="modal-close-btn"
              onClick={onClose}
              aria-label="Đóng"
            >
              <span className="icon">close</span>
            </button>
          </div>
        )}
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}
