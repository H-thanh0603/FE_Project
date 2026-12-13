import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { isPassword, isMatch } from '../utils/validators';
import './ChangePassword.css';

export default function ChangePassword() {
  useDocumentTitle('Đổi mật khẩu');
  const { user, changePassword, logout } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const setField = (field) => (event) => {
    setForm((prev) => ({ ...prev, [field]: event.target.value }));
    setErrors((previous) => ({ ...previous, [field]: '' }));
    setFormError('');
    setMessage('');
  };

  const validate = () => {
    const next = {};
    if (!isPassword(form.currentPassword)) {
      next.currentPassword = 'Vui lòng nhập mật khẩu hiện tại.';
    }
    if (!isPassword(form.newPassword)) {
      next.newPassword = 'Mật khẩu mới cần ít nhất 6 ký tự.';
    }
    if (isPassword(form.newPassword) && form.currentPassword === form.newPassword) {
      next.newPassword = 'Mật khẩu mới không được giống mật khẩu hiện tại.';
    }
    if (!isMatch(form.newPassword, form.confirm)) {
      next.confirm = 'Mật khẩu nhập lại không khớp.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submitChangePassword = async (shouldLogout = false) => {
    if (!validate()) return;
    if (!user) return;

    setSubmitting(true);
    setFormError('');

    try {
      const result = await changePassword({
        currentPassword: form.currentPassword,
        newPassword: form.newPassword,
        logoutAfterChange: shouldLogout,
      });

      if (!result.ok) {
        setFormError(result.error);
        return;
      }

      setForm({ currentPassword: '', newPassword: '', confirm: '' });
      setErrors({});
      if (shouldLogout) {
        logout();
        navigate('/login', { replace: true });
        return;
      }
      setMessage('Mật khẩu đã được thay đổi thành công.');
    } catch {
      setFormError('Không thể kết nối fake API. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    submitChangePassword();
  };

  if (!user) return null;

  return (
    <div className="container">
      <div className="page page-narrow change-password-page">
        <header className="change-password-header">
          <div className="eyebrow">Tài khoản · Bảo mật</div>
          <h1 className="section-title">Đổi Mật Khẩu</h1>
          <p className="page-note">
            Cập nhật mật khẩu cho <strong>{user.email}</strong>. Bạn có thể giữ phiên hiện tại hoặc đăng xuất sau khi đổi.
          </p>
        </header>

        <form className="change-password-form" onSubmit={handleSubmit} noValidate>
          <div className="field change-password-field">
            <label className="field-label" htmlFor="cp-current">Mật khẩu hiện tại</label>
            <div className={`field-input change-password-input${errors.currentPassword ? ' has-error' : ''}`}>
              <span className="icon">lock</span>
              <input
                id="cp-current"
                type={showCurrent ? 'text' : 'password'}
                placeholder="••••••••"
                value={form.currentPassword}
                onChange={setField('currentPassword')}
                autoComplete="current-password"
                required
                aria-invalid={Boolean(errors.currentPassword)}
                aria-describedby={errors.currentPassword ? 'cp-current-error' : undefined}
              />
              <button
                type="button"
                className="field-eye change-password-eye"
                aria-label={showCurrent ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                aria-pressed={showCurrent}
                onClick={() => setShowCurrent((prev) => !prev)}
              >
                <span className="icon">{showCurrent ? 'visibility_off' : 'visibility'}</span>
              </button>
            </div>
            {errors.currentPassword && <span id="cp-current-error" className="field-error">{errors.currentPassword}</span>}
          </div>

          <div className="field change-password-field">
            <label className="field-label" htmlFor="cp-new">Mật khẩu mới</label>
            <div className={`field-input change-password-input${errors.newPassword ? ' has-error' : ''}`}>
              <span className="icon">lock_reset</span>
              <input
                id="cp-new"
                type={showNew ? 'text' : 'password'}
                placeholder="Tối thiểu 6 ký tự"
                value={form.newPassword}
                onChange={setField('newPassword')}
                autoComplete="new-password"
                required
                aria-invalid={Boolean(errors.newPassword)}
                aria-describedby={errors.newPassword ? 'cp-new-error cp-new-hint' : 'cp-new-hint'}
              />
              <button
                type="button"
                className="field-eye change-password-eye"
                aria-label={showNew ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                aria-pressed={showNew}
                onClick={() => setShowNew((prev) => !prev)}
              >
                <span className="icon">{showNew ? 'visibility_off' : 'visibility'}</span>
              </button>
            </div>
            {errors.newPassword && <span id="cp-new-error" className="field-error">{errors.newPassword}</span>}
            <span id="cp-new-hint" className="change-password-hint">Dùng ít nhất 6 ký tự và khác mật khẩu hiện tại.</span>
          </div>

          <div className="field change-password-field">
            <label className="field-label" htmlFor="cp-confirm">Nhập lại mật khẩu mới</label>
            <div className={`field-input change-password-input${errors.confirm ? ' has-error' : ''}`}>
              <span className="icon">lock_reset</span>
              <input
                id="cp-confirm"
                type={showConfirm ? 'text' : 'password'}
                placeholder="••••••••"
                value={form.confirm}
                onChange={setField('confirm')}
                autoComplete="new-password"
                required
                aria-invalid={Boolean(errors.confirm)}
                aria-describedby={errors.confirm ? 'cp-confirm-error' : undefined}
              />
              <button
                type="button"
                className="field-eye change-password-eye"
                aria-label={showConfirm ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                aria-pressed={showConfirm}
                onClick={() => setShowConfirm((prev) => !prev)}
              >
                <span className="icon">{showConfirm ? 'visibility_off' : 'visibility'}</span>
              </button>
            </div>
            {errors.confirm && <span id="cp-confirm-error" className="field-error">{errors.confirm}</span>}
          </div>

          {formError && <p className="form-error" role="alert">{formError}</p>}
          {message && <p className="form-success" role="status">{message}</p>}

          <div className="change-password-actions">
            <button type="submit" className="btn btn--red" disabled={submitting}>
              {submitting ? 'Đang xử lý...' : 'Đổi mật khẩu'}
            </button>
            <button
              type="button"
              className="btn btn--outline"
              onClick={() => submitChangePassword(true)}
              disabled={submitting}
            >
              Đổi mật khẩu và đăng xuất
            </button>
          </div>

          <button type="button" className="btn btn--light change-password-back" onClick={() => navigate('/profile')}>
            <span aria-hidden="true">←</span> Quay lại hồ sơ
          </button>
        </form>
      </div>
    </div>
  );
}