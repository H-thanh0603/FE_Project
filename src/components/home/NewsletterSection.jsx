import useNewsletterSubscription from '../../hooks/useNewsletterSubscription';

export default function NewsletterSection({ newsletter }) {
  const {
    email,
    error,
    result,
    isLoading,
    handleEmailChange,
    handleSubmit,
  } = useNewsletterSubscription('homepage');

  return (
    <section className="section">
      <div className="container">
        <div className="newsletter-box">
          <span className="newsletter-badge">{newsletter.badge}</span>
          <h3 className="newsletter-title">{newsletter.title}</h3>
          <p className="newsletter-desc">{newsletter.description}</p>

          <form className="newsletter-form" onSubmit={handleSubmit} noValidate>
            <input
              type="email"
              className="newsletter-input"
              placeholder={newsletter.placeholder}
              aria-label="Địa chỉ email nhận ưu đãi"
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'newsletter-error' : undefined}
              value={email}
              onChange={(event) => handleEmailChange(event.target.value)}
              required
            />
            <button type="submit" className="btn btn--red" disabled={isLoading}>
              {isLoading ? 'Đang đăng ký...' : newsletter.cta}
            </button>
          </form>

          {error && (
            <p id="newsletter-error" className="newsletter-error" role="alert">
              {error}
            </p>
          )}
          {result && (
            <p className="newsletter-success" role="status">
              {result.alreadySubscribed
                ? `Email ${result.subscription?.email || ''} đã đăng ký trước đó. `
                : '✓ Đăng ký thành công! '}
              Mã ưu đãi của bạn: <strong>{result.promoCode}</strong>
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
