import { useEffect, useState } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import AuthLayout from '../components/layout/AuthLayout';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { isMatch, isPassword } from '../utils/validators';
import { validateResetToken, resetPassword } from '../services/authService';

export default function ResetPassword() {
  useDocumentTitle('Đặt lại mật khẩu');
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token') ?? '';

  // Validate token ngay khi mount
  const [tokenStatus, setTokenStatus] = useState(token ? 'checking' : 'invalid');

  const [form, setForm] = useState({ password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!token) {
      setTokenStatus('invalid');
      return undefined;
    }

    let active = true;
    validateResetToken(token)
      .then((result) => {
        if (active) setTokenStatus(result.ok ? 'valid' : 'invalid');
      })
      .catch(() => {
        if (active) setTokenStatus('error');
      });

    return () => {
      active = false;
    };
  }, [token]);

  const setField = (field) => (event) =>
    setForm((prev) => ({ ...prev, [field]: event.target.value }));

  const validate = () => {
    const next = {};
    if (!isPassword(form.password)) {
      next.password = 'Mật khẩu cần ít nhất 6 ký tự.';
    }
    if (!isMatch(form.password, form.confirm)) {
      next.confirm = 'Mật khẩu nhập lại không khớp.';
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
      const result = await resetPassword({ token, newPassword: form.password });
      if (!result.ok) {
        setFormError(result.error);
        return;
      }
      setDone(true);
    } catch {
      setFormError('Có lỗi xảy ra, vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  if (tokenStatus === 'checking') {
    return (
      <AuthLayout eyebrow="Khôi phục tài khoản" title="Đang kiểm tra liên kết">
        <p role="status">Vui lòng đợi trong giây lát...</p>
      </AuthLayout>
    );
  }

  if (tokenStatus === 'invalid' || tokenStatus === 'error') {
    return (
      <AuthLayout eyebrow="Khôi phục tài khoản" title="Liên Kết Không Hợp Lệ">
        <div className="forgot-success">
          <span className="icon forgot-success-icon">error</span>
          <p>
            {tokenStatus === 'error'
              ? 'Không thể xác minh liên kết với fake API.'
              : 'Liên kết đặt lại mật khẩu không hợp lệ, đã hết hạn hoặc đã được sử dụng.'}
          </p>
          <Link to="/forgot-password" className="btn btn--red">
            Gửi lại yêu cầu
          </Link>
          <Link to="/login" className="btn btn--dark">
            Về trang đăng nhập
          </Link>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      eyebrow="Khôi phục tài khoản"
      title="Đặt Lại Mật Khẩu"
      subtitle="Tạo mật khẩu mới cho tài khoản của bạn."
    >
      {done ? (
        <div className="forgot-success">
          <span className="icon forgot-success-icon">lock_reset</span>
          <p>Mật khẩu đã được đặt lại thành công.</p>
          <p className="page-note">Giờ bạn có thể đăng nhập với mật khẩu mới.</p>
          <button className="btn btn--red" onClick={() => navigate('/login', { replace: true })}>
            Về trang đăng nhập
          </button>
        </div>
      ) : (
        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <div className="field">
            <label className="field-label" htmlFor="reset-password">Mật khẩu mới</label>
            <div className="field-input">
              <span className="icon">lock</span>
              <input
                id="reset-password"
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
            <label className="field-label" htmlFor="reset-confirm">Nhập lại mật khẩu mới</label>
            <div className="field-input">
              <span className="icon">lock_reset</span>
              <input
                id="reset-confirm"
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

          {formError && <p className="form-error" role="alert">{formError}</p>}

          <button type="submit" className="btn btn--red" disabled={submitting}>
            {submitting ? (
              <>
                <span className="icon spinning">progress_activity</span>
                Đang xử lý...
              </>
            ) : (
              'Đặt lại mật khẩu'
            )}
          </button>
        </form>
      )}
    </AuthLayout>
  );
}