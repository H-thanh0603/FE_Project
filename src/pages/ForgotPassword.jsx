import { useState } from 'react';
import { Link } from 'react-router-dom';
import AuthLayout from '../components/layout/AuthLayout';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { isEmail } from '../utils/validators';
import { createResetToken } from '../services/authService';

export default function ForgotPassword() {
  useDocumentTitle('Quên mật khẩu');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [resetToken, setResetToken] = useState('');

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!isEmail(email)) {
      setError('Email chưa đúng định dạng.');
      return;
    }
    setError('');

    const token = createResetToken(email);
    if (!token) {
      setError('Email chưa được đăng ký.');
      return;
    }

    setResetToken(token);
    setSent(true);
  };

  return (
    <AuthLayout
      eyebrow="Khôi phục tài khoản"
      title="Quên Mật Khẩu"
      subtitle="Nhập email đăng ký, chúng tôi sẽ gửi hướng dẫn đặt lại mật khẩu."
    >
      {sent ? (
        <div className="forgot-success">
          <span className="icon forgot-success-icon">mark_email_read</span>
          <p>
            Đã gửi hướng dẫn tới <strong>{email}</strong>.
          </p>
          <p className="page-note">Kiểm tra hộp thư đến và làm theo các bước đặt lại mật khẩu.</p>
          <Link
            to={`/reset-password?token=${encodeURIComponent(resetToken)}`}
            className="btn btn--red"
          >
            Đặt lại mật khẩu ngay
          </Link>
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

          <button type="submit" className="btn btn--red">
            Gửi hướng dẫn
          </button>
        </form>
      )}
    </AuthLayout>
  );
}