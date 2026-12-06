import { useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import AuthLayout from '../components/layout/AuthLayout';
import { useAuth } from '../context/AuthContext';
import { DEMO_ACCOUNT } from '../services/authService';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { isEmail, isPassword } from '../utils/validators';

function getSafeRedirect(raw) {
  if (typeof raw !== 'string') return '/';
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return '/';
  return trimmed;
}

export default function Login() {
  useDocumentTitle('Đăng nhập');
  const { login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const rawNext = searchParams.get('next');
  const redirectTo = getSafeRedirect(rawNext);

  const [form, setForm] = useState({ email: '', password: '', remember: true });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const setField = (field) => (event) =>
    setForm((prev) => ({
      ...prev,
      [field]: field === 'remember' ? event.target.checked : event.target.value,
    }));

  const validate = () => {
    const next = {};
    if (!isEmail(form.email)) {
      next.email = 'Email chưa đúng định dạng.';
    }
    if (!isPassword(form.password)) {
      next.password = 'Mật khẩu cần ít nhất 6 ký tự.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const fillDemoAccount = () => {
    setForm((prev) => ({
      ...prev,
      email: DEMO_ACCOUNT.email,
      password: DEMO_ACCOUNT.password,
    }));
    setErrors({});
    setFormError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    setFormError('');

    try {
      const result = await login({
        email: form.email,
        password: form.password,
        remember: form.remember,
      });

      if (!result.ok) {
        setFormError(result.error);
        return;
      }

      navigate(redirectTo, { replace: true });
    } catch {
      setFormError('Có lỗi xảy ra, vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="Chào mừng trở lại"
      title="Đăng Nhập"
      subtitle="Tham gia cộng đồng KINETIC để nhận ưu đãi và cập nhật xu hướng giày mới nhất."
    >
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label className="field-label" htmlFor="login-email">Email</label>
          <div className="field-input">
            <span className="icon">mail</span>
            <input
              id="login-email"
              type="email"
              placeholder="ban@email.com"
              value={form.email}
              onChange={setField('email')}
              autoComplete="username"
            />
          </div>
          {errors.email && <span className="field-error">{errors.email}</span>}
        </div>

        <div className="field">
          <label className="field-label" htmlFor="login-password">Mật khẩu</label>
          <div className="field-input">
            <span className="icon">lock</span>
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              placeholder="••••••••"
              value={form.password}
              onChange={setField('password')}
              autoComplete="current-password"
            />
            <button
              type="button"
              className="field-eye"
              aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              onClick={() => setShowPassword((prev) => !prev)}
            >
              <span className="icon">{showPassword ? 'visibility_off' : 'visibility'}</span>
            </button>
          </div>
          {errors.password && <span className="field-error">{errors.password}</span>}
        </div>

        <div className="field field--checkbox-row">
          <label className="checkbox">
            <input
              type="checkbox"
              checked={form.remember}
              onChange={setField('remember')}
            />
            Ghi nhớ đăng nhập
          </label>
          <Link to="/forgot-password" className="forgot-link">
            Quên mật khẩu?
          </Link>
        </div>

        {formError && <p className="form-error" role="alert">{formError}</p>}

        <button type="submit" className="btn btn--red" disabled={submitting}>
          {submitting ? (
            <>
              <span className="icon spinning">progress_activity</span>
              Đang đăng nhập...
            </>
          ) : (
            'Đăng nhập'
          )}
        </button>
      </form>

      <div className="auth-demo-box">
        <div className="auth-demo-info">
          <span className="auth-demo-label">Tài khoản demo</span>
          <code>{DEMO_ACCOUNT.email} / {DEMO_ACCOUNT.password}</code>
        </div>
        <button
          type="button"
          className="btn btn--outline auth-demo-btn"
          onClick={fillDemoAccount}
          disabled={submitting}
        >
          Điền nhanh
        </button>
      </div>

      <p className="auth-switch">
        Chưa có tài khoản?{' '}
        <Link to={rawNext ? `/register?next=${encodeURIComponent(redirectTo)}` : '/register'}>
          Đăng ký
        </Link>
      </p>
    </AuthLayout>
  );
}