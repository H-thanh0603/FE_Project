import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { isPassword, isMatch } from '../utils/validators';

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
    if (form.currentPassword === form.newPassword) {
      next.newPassword = 'Mật khẩu mới không được giống mật khẩu hiện tại.';
    }
    if (!isMatch(form.newPassword, form.confirm)) {
      next.confirm = 'Mật khẩu nhập lại không khớp.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    if (!user) return;

    setSubmitting(true);
    setFormError('');

    try {
      const result = await changePassword({
        email: user.email,
        currentPassword: form.currentPassword,
        newPassword: form.newPassword,
      });

      if (!result.ok) {
        setFormError(result.error);
        return;
      }

      setMessage('Mật khẩu đã được thay đổi thành công.');
      setForm({ currentPassword: '', newPassword: '', confirm: '' });
    } catch {
      setFormError('Có lỗi xảy ra, vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleChangeAndLogout = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    if (!user) return;

    setSubmitting(true);
    setFormError('');

    try {
      const result = await changePassword({
        email: user.email,
        currentPassword: form.currentPassword,
        newPassword: form.newPassword,
      });

      if (!result.ok) {
        setFormError(result.error);
        return;
      }

      logout();
      navigate('/login', { replace: true });
    } catch {
      setFormError('Có lỗi xảy ra, vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!user) return null;

  return (
    <div className="container">
      <div className="page page-narrow">
        <div className="eyebrow">Tài khoản</div>
        <h1 className="section-title">Đổi Mật Khẩu</h1>
        <p className="page-note">
          Đổi mật khẩu cho tài khoản <strong>{user.email}</strong>.
        </p>

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <div className="field">
            <label className="field-label" htmlFor="cp-current">Mật khẩu hiện tại</label>
            <div className="field-input">
              <span className="icon">lock</span>
              <input
                id="cp-current"
                type={showCurrent ? 'text' : 'password'}
                placeholder="••••••••"
                value={form.currentPassword}
                onChange={setField('currentPassword')}
                autoComplete="current-password"
              />
              <button
                type="button"
                className="field-eye"
                aria-label={showCurrent ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                onClick={() => setShowCurrent((prev) => !prev)}
              >
                <span className="icon">{showCurrent ? 'visibility_off' : 'visibility'}</span>
              </button>
            </div>
            {errors.currentPassword && <span className="field-error">{errors.currentPassword}</span>}
          </div>

          <div className="field">
            <label className="field-label" htmlFor="cp-new">Mật khẩu mới</label>
            <div className="field-input">
              <span className="icon">lock_reset</span>
              <input
                id="cp-new"
                type={showNew ? 'text' : 'password'}
                placeholder="Tối thiểu 6 ký tự"
                value={form.newPassword}
                onChange={setField('newPassword')}
                autoComplete="new-password"
              />
              <button
                type="button"
                className="field-eye"
                aria-label={showNew ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                onClick={() => setShowNew((prev) => !prev)}
              >
                <span className="icon">{showNew ? 'visibility_off' : 'visibility'}</span>
              </button>
            </div>
            {errors.newPassword && <span className="field-error">{errors.newPassword}</span>}
          </div>

          <div className="field">
            <label className="field-label" htmlFor="cp-confirm">Nhập lại mật khẩu mới</label>
            <div className="field-input">
              <span className="icon">lock_reset</span>
              <input
                id="cp-confirm"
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
          {message && <p className="form-success" role="status">{message}</p>}

          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <button type="submit" className="btn btn--red" disabled={submitting}>
              {submitting ? 'Đang xử lý...' : 'Đổi mật khẩu'}
            </button>
            <button
              type="button"
              className="btn btn--light"
              onClick={handleChangeAndLogout}
              disabled={submitting}
            >
              Đổi mật khẩu và đăng xuất
            </button>
          </div>

          <p style={{ marginTop: 16 }}>
            <button type="button" className="btn btn--light" onClick={() => navigate('/profile')}>
              ← Quay lại hồ sơ
            </button>
          </p>
        </form>
      </div>
    </div>
  );
}