import { useMemo, useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useGetReviewsQuery, useAddReviewMutation } from '../../../services/reviewsApi';
import { useAuth } from '../../../context/AuthContext';
import { useToast } from '../../../context/ToastContext';
import Loading from '../../common/Loading/Loading';
import './ProductReviews.css';

const STAR_LEVELS = [5, 4, 3, 2, 1];

function parseReviewDate(dateStr) {
  if (typeof dateStr !== 'string') return 0;
  const match = dateStr.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (match) {
    const [, day, month, year] = match;
    return Date.UTC(Number(year), Number(month) - 1, Number(day));
  }
  const parsed = Date.parse(dateStr);
  return Number.isNaN(parsed) ? 0 : parsed;
}

/**
 * Khối đánh giá sản phẩm: phân bố sao, lọc/sắp xếp đánh giá và form viết nhận xét.
 * @param {Object} props
 * @param {string} props.productId
 * @param {number} [props.fallbackRating=5.0]
 */
export default function ProductReviews({ productId, fallbackRating = 5.0 }) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const {
    data: reviews = [],
    isLoading,
    isError,
    refetch,
  } = useGetReviewsQuery(productId, { skip: !productId });
  const [addReview, { isLoading: isSubmitting }] = useAddReviewMutation();
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [comment, setComment] = useState('');
  const [starFilter, setStarFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');

  useEffect(() => {
    setStarFilter('all');
    setSortBy('newest');
    setRating(5);
    setHoverRating(0);
    setComment('');
  }, [productId]);

  const averageRating =
    reviews.length > 0
      ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
      : fallbackRating;

  const ratingCounts = useMemo(() => {
    const counts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    reviews.forEach((rev) => {
      const bucket = Math.min(5, Math.max(1, Math.round(Number(rev.rating) || 0)));
      counts[bucket] += 1;
    });
    return counts;
  }, [reviews]);

  const displayedReviews = useMemo(() => {
    const indexed = reviews
      .map((rev, index) => ({ rev, index }))
      .filter(({ rev }) => starFilter === 'all' || Math.round(Number(rev.rating)) === starFilter);

    indexed.sort((a, b) => {
      if (sortBy === 'rating-desc') {
        return b.rev.rating - a.rev.rating || a.index - b.index;
      }
      if (sortBy === 'rating-asc') {
        return a.rev.rating - b.rev.rating || a.index - b.index;
      }
      const dateDiff = parseReviewDate(b.rev.date) - parseReviewDate(a.rev.date);
      return dateDiff !== 0 ? dateDiff : a.index - b.index;
    });

    return indexed.map(({ rev }) => rev);
  }, [reviews, sortBy, starFilter]);

  const handleToggleStar = (star) => {
    setStarFilter((prev) => (prev === star ? 'all' : star));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!comment.trim()) {
      showToast('Vui lòng nhập nội dung nhận xét.', 'info');
      return;
    }

    try {
      await addReview({
        productId,
        rating,
        comment: comment.trim(),
      }).unwrap();
      setComment('');
      if (starFilter !== 'all' && starFilter !== rating) {
        setStarFilter('all');
      }
      showToast('Cảm ơn bạn đã gửi đánh giá cho sản phẩm!');
    } catch (err) {
      showToast(err?.data?.error || 'Không thể gửi đánh giá lúc này. Vui lòng thử lại.', 'info');
    }
  };

  return (
    <section className="product-reviews-section">
      <div className="reviews-summary-card">
        <div className="reviews-score-block">
          <span className="reviews-score-num">{averageRating.toFixed(1)}</span>
          <div className="reviews-stars-row" aria-label={`Điểm đánh giá: ${averageRating.toFixed(1)} trên 5 sao`}>
            {[1, 2, 3, 4, 5].map((star) => (
              <span
                key={star}
                className={`icon${star <= Math.round(averageRating) ? ' icon--fill' : ''}`}
              >
                star
              </span>
            ))}
          </div>
          <span className="reviews-total-text">{reviews.length} lượt đánh giá</span>
        </div>

        <div className="reviews-breakdown" role="group" aria-label="Phân bố đánh giá theo số sao">
          {STAR_LEVELS.map((star) => {
            const count = ratingCounts[star];
            const pct = reviews.length > 0 ? Math.round((count / reviews.length) * 100) : 0;
            const active = starFilter === star;
            return (
              <button
                key={star}
                type="button"
                className={`rating-bar-row${active ? ' active' : ''}`}
                aria-pressed={active}
                onClick={() => handleToggleStar(star)}
              >
                <span className="rating-bar-label">
                  {star}
                  <span className="icon icon--fill" aria-hidden="true">star</span>
                </span>
                <span className="rating-bar-track" aria-hidden="true">
                  <span className="rating-bar-fill" style={{ width: `${pct}%` }} />
                </span>
                <span className="rating-bar-count">{count}</span>
              </button>
            );
          })}
        </div>

        <div className="reviews-summary-info">
          <div className="eyebrow">Trải nghiệm thực tế</div>
          <h3 className="section-title" style={{ fontSize: '1.25rem', marginBottom: '0.25rem' }}>
            Đánh giá từ khách hàng
          </h3>
          <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--color-muted)' }}>
            Chia sẻ và tham khảo trải nghiệm về sản phẩm.
          </p>
        </div>
      </div>

      {!isLoading && !isError && reviews.length > 0 && (
        <div className="reviews-controls">
          <div className="reviews-filter-chips" role="group" aria-label="Lọc đánh giá theo số sao">
            <button
              type="button"
              className={`product-status-chip${starFilter === 'all' ? ' selected' : ''}`}
              aria-pressed={starFilter === 'all'}
              onClick={() => setStarFilter('all')}
            >
              Tất cả ({reviews.length})
            </button>
            {STAR_LEVELS.map((star) => (
              <button
                key={star}
                type="button"
                className={`product-status-chip${starFilter === star ? ' selected' : ''}`}
                aria-pressed={starFilter === star}
                onClick={() => handleToggleStar(star)}
              >
                {star}★ ({ratingCounts[star]})
              </button>
            ))}
          </div>

          <label className="reviews-sort-control">
            <span className="reviews-sort-label">Sắp xếp:</span>
            <select
              className="input reviews-sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sắp xếp đánh giá"
            >
              <option value="newest">Mới nhất</option>
              <option value="rating-desc">Điểm cao nhất</option>
              <option value="rating-asc">Điểm thấp nhất</option>
            </select>
          </label>
        </div>
      )}

      <div className="reviews-list">
        {isLoading ? (
          <Loading message="Đang tải đánh giá sản phẩm..." />
        ) : isError ? (
          <div className="empty-state" style={{ padding: '2rem 1rem' }}>
            <span className="icon">error</span>
            <p>Không tải được danh sách đánh giá từ API.</p>
            <button type="button" className="btn btn--outline" onClick={refetch}>
              Thử lại
            </button>
          </div>
        ) : reviews.length === 0 ? (
          <div className="empty-state" style={{ padding: '2rem 1rem' }}>
            <span className="icon">rate_review</span>
            <p>Chưa có đánh giá nào cho sản phẩm này. Hãy là người đầu tiên để lại nhận xét!</p>
          </div>
        ) : displayedReviews.length === 0 ? (
          <div className="empty-state" style={{ padding: '2rem 1rem' }}>
            <span className="icon">filter_alt_off</span>
            <p>Chưa có đánh giá {starFilter} sao nào cho sản phẩm này.</p>
            <button
              type="button"
              className="btn btn--outline"
              onClick={() => setStarFilter('all')}
            >
              Xem tất cả đánh giá
            </button>
          </div>
        ) : (
          displayedReviews.map((rev) => (
            <div key={rev.id} className="review-item">
              <div className="review-item-header">
                <div className="review-author-group">
                  <div className="review-avatar">
                    {rev.author.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <span className="review-author-name">{rev.author}</span>
                      {rev.verifiedPurchase && (
                        <span className="review-verified">
                          <span className="icon" style={{ fontSize: 13 }}>verified</span>
                          Đã mua hàng
                        </span>
                      )}
                    </div>
                    <div className="reviews-stars-row" style={{ margin: 0 }}>
                      {[1, 2, 3, 4, 5].map((star) => (
                        <span
                          key={star}
                          className={`icon${star <= rev.rating ? ' icon--fill' : ''}`}
                          style={{ fontSize: 14 }}
                        >
                          star
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
                <span className="review-date">{rev.date}</span>
              </div>

              <p className="review-comment">{rev.comment}</p>
            </div>
          ))
        )}
      </div>

      {user ? (
        <form className="review-form-card" onSubmit={handleSubmit}>
          <div className="review-form-title">
            <span className="icon">edit_note</span>
            Viết nhận xét của bạn
          </div>

          <div className="review-star-picker">
            <span style={{ fontSize: '0.875rem', fontWeight: 600, marginRight: '0.5rem' }}>
              Đánh giá của bạn:
            </span>
            {[1, 2, 3, 4, 5].map((star) => {
              const active = star <= (hoverRating || rating);
              return (
                <button
                  key={star}
                  type="button"
                  className={`star-pick-btn${active ? ' active' : ''}`}
                  onMouseEnter={() => setHoverRating(star)}
                  onMouseLeave={() => setHoverRating(0)}
                  onClick={() => setRating(star)}
                  aria-label={`Chọn ${star} sao`}
                  aria-pressed={rating === star}
                >
                  <span className={`icon${active ? ' icon--fill' : ''}`} style={{ fontSize: 24 }}>
                    star
                  </span>
                </button>
              );
            })}
          </div>

          <div className="review-form-inputs">
            <textarea
              className="input review-textarea"
              placeholder="Chia sẻ cảm nhận chi tiết về form dáng, độ êm, độ bám đường của đôi giày..."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={3}
              maxLength={1000}
              required
            />

            <button
              type="submit"
              className="btn btn--dark"
              disabled={isSubmitting}
              style={{ alignSelf: 'flex-start' }}
            >
              <span className="icon">send</span>
              {isSubmitting ? 'Đang gửi...' : 'Gửi đánh giá'}
            </button>
          </div>
        </form>
      ) : (
        <div className="review-form-card">
          <p>Đăng nhập để đánh giá sản phẩm đã mua và nhận hàng.</p>
          <Link to="/login" className="btn btn--dark">Đăng nhập</Link>
        </div>
      )}
    </section>
  );
}
