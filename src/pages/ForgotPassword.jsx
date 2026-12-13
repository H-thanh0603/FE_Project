import { useState } from 'react';
import { Link } from 'react-router-dom';
import AuthLayout from '../components/layout/AuthLayout';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { isEmail } from '../utils/validators';
import { requestPasswordReset } from '../services/authService';

export default function ForgotPassword() {
  useDocumentTitle('Quên mật khẩu');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [resetToken, setResetToken] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!isEmail(email)) {
      setError('Email chưa đúng định dạng.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const result = await requestPasswordReset(email);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setResetToken(result.resetToken || '');
      setSent(true);
    } catch {
      setError('Không thể kết nối fake API. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="Khôi phục tài khoản"
      title="Quên Mật Khẩu"
      subtitle="Nhập email đăng ký để yêu cầu tạo liên kết đặt lại mật khẩu."
    >
      {sent ? (
        <div className="forgot-success">
          <span className="icon forgot-success-icon">mark_email_read</span>
          <p>
            Nếu email <strong>{email}</strong> tồn tại, hệ thống sẽ gửi hướng dẫn đặt lại mật khẩu.
          </p>
          <p className="page-note">
            Fake API hiện không gửi email thật. Token bên dưới chỉ dùng để kiểm thử luồng demo.
          </p>
          {resetToken && (
            <Link
              to={`/reset-password?token=${encodeURIComponent(resetToken)}`}
              className="btn btn--red"
            >
              Mở liên kết đặt lại (demo)
            </Link>
          )}
          <Link to="/login" className="btn btn--dark">
            Về trang đăng nhập
          </Link>
        </div>
      ) : (
        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <div className="field">
            <label className="field-label" htmlFor="forgot-email">Email đăng ký</label>
            <div className="field-input">
              <span className="icon">mail</span>
              <input
                id="forgot-email"
                type="email"
                placeholder="ban@email.com"
                value={email}
                onChange={(e) => { setEmail(e.target.value); setError(''); }}
                autoComplete="email"
              />
            </div>
            {error && <span className="field-error">{error}</span>}
          </div>

          <button type="submit" className="btn btn--red" disabled={submitting}>
            {submitting ? 'Đang xử lý...' : 'Gửi hướng dẫn'}
          </button>
        </form>
      )}
    </AuthLayout>
  );
}