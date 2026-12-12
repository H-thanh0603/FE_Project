import { useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import AuthLayout from '../components/layout/AuthLayout';
import { useAuth } from '../context/AuthContext';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { isEmail, isPhone, isNotEmpty, isPassword, isMatch } from '../utils/validators';

function getSafeRedirect(raw) {
  if (typeof raw !== 'string') return '/';
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return '/';
  return trimmed;
}

const EMPTY_FORM = {
  name: '',
  email: '',
  phone: '',
  password: '',
  confirm: '',
  agree: false,
};

export default function Register() {
  useDocumentTitle('Đăng ký');
  const { register } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const rawNext = searchParams.get('next');
  const redirectTo = getSafeRedirect(rawNext);

  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const setField = (field) => (event) =>
    setForm((prev) => ({
      ...prev,
      [field]: field === 'agree' ? event.target.checked : event.target.value,
    }));

  const validate = () => {
    const next = {};
    if (!isNotEmpty(form.name)) {
      next.name = 'Vui lòng nhập họ tên.';
    }
    if (!isEmail(form.email)) {
      next.email = 'Email chưa đúng định dạng.';
    }
    if (!isPhone(form.phone)) {
      next.phone = 'Số điện thoại gồm 10 chữ số, bắt đầu bằng 0.';
    }
    if (!isPassword(form.password)) {
      next.password = 'Mật khẩu cần ít nhất 6 ký tự.';
    }
    if (!isMatch(form.password, form.confirm)) {
      next.confirm = 'Mật khẩu nhập lại không khớp.';
    }
    if (!form.agree) {
      next.agree = 'Bạn cần đồng ý với điều khoản.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    setFormError('');

    try {
      const result = await register({
        name: form.name,
        email: form.email,
        phone: form.phone,
        password: form.password,
      });

      if (!result.ok) {
        setFormError(result.error);
        return;
      }

      const loginUrl = rawNext
        ? `/login?next=${encodeURIComponent(redirectTo)}`
        : '/login';
      navigate(loginUrl, { replace: true });
    } catch {
      setFormError('Có lỗi xảy ra, vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="Bắt đầu hành trình"
      title="Tạo Tài Khoản"
      subtitle="Tham gia cộng đồng KINETIC để khám phá các dòng giày và ưu đãi mới."
    >
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label className="field-label" htmlFor="reg-name">Họ và tên</label>
          <div className="field-input">
            <span className="icon">person</span>
            <input
              id="reg-name"
              type="text"
              placeholder="Nguyễn Văn A"
              value={form.name}
              onChange={setField('name')}
              autoComplete="name"
            />
          </div>
          {errors.name && <span className="field-error">{errors.name}</span>}
        </div>

        <div className="field">
          <label className="field-label" htmlFor="reg-email">Email</label>
          <div className="field-input">
            <span className="icon">mail</span>
            <input
              id="reg-email"
              type="email"
              placeholder="ban@email.com"
              value={form.email}
              onChange={setField('email')}
              autoComplete="email"
            />
          </div>
          {errors.email && <span className="field-error">{errors.email}</span>}
        </div>

        <div className="field">
          <label className="field-label" htmlFor="reg-phone">Số điện thoại</label>
          <div className="field-input">
            <span className="icon">phone</span>
            <input
              id="reg-phone"
              type="tel"
              placeholder="0912345678"
              value={form.phone}
              onChange={setField('phone')}
              autoComplete="tel"
            />
          </div>
          {errors.phone && <span className="field-error">{errors.phone}</span>}
        </div>

        <div className="field">
          <label className="field-label" htmlFor="reg-password">Mật khẩu</label>
          <div className="field-input">
            <span className="icon">lock</span>
            <input
              id="reg-password"
              type={showPassword ? 'text' : 'password'}
              placeholder="Tối thiểu 6 ký tự"
              value={form.password}
              onChange={setField('password')}
              autoComplete="new-password"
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

        <div className="field">
          <label className="field-label" htmlFor="reg-confirm">Nhập lại mật khẩu</label>
          <div className="field-input">
            <span className="icon">lock_reset</span>
            <input
              id="reg-confirm"
              type={showConfirm ? 'text' : 'password'}
              placeholder="••••••••"
              value={form.confirm}
              onChange={setField('confirm')}
              autoComplete="new-password"
            />
            <button
              type="button"
              className="field-eye"
              aria-label={showConfirm ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              onClick={() => setShowConfirm((prev) => !prev)}
            >
              <span className="icon">{showConfirm ? 'visibility_off' : 'visibility'}</span>
            </button>
          </div>
          {errors.confirm && <span className="field-error">{errors.confirm}</span>}
        </div>

        <div className="field">
          <label className="checkbox">
            <input
              type="checkbox"
              checked={form.agree}
              onChange={setField('agree')}
            />
            Tôi đồng ý với <Link to="#">Điều khoản dịch vụ</Link> và{' '}
            <Link to="#">Chính sách bảo mật</Link>
          </label>
          {errors.agree && <span className="field-error">{errors.agree}</span>}
        </div>

        {formError && <p className="form-error" role="alert">{formError}</p>}

        <button type="submit" className="btn btn--red" disabled={submitting}>
          {submitting ? (
            <>
              <span className="icon spinning">progress_activity</span>
              Đang đăng ký...
            </>
          ) : (
            'Tạo tài khoản'
          )}
        </button>
      </form>

      <p className="auth-switch">
        Đã có tài khoản?{' '}
        <Link to={rawNext ? `/login?next=${encodeURIComponent(redirectTo)}` : '/login'}>
          Đăng nhập
        </Link>
      </p>
    </AuthLayout>
  );
}