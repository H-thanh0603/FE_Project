import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { isEmail, isNotEmpty, isPhone } from '../utils/validators';

export default function Profile() {
  useDocumentTitle('Thông tin cá nhân');
  const { user, updateProfile } = useAuth();
  const [form, setForm] = useState({
    name: user?.name ?? '',
    email: user?.email ?? '',
    phone: user?.phone ?? '',
  });
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const setField = (field) => (event) => {
    setForm((previous) => ({ ...previous, [field]: event.target.value }));
    setError('');
    setMessage('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!isNotEmpty(form.name)) {
      setError('Vui lòng nhập họ tên.');
      return;
    }
    if (!isEmail(form.email)) {
      setError('Email chưa đúng định dạng.');
      return;
    }
    if (form.phone && !isPhone(form.phone)) {
      setError('Số điện thoại gồm 10 chữ số, bắt đầu bằng 0.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await updateProfile(form);
      if (!result.ok) {
        setError(result.error);
        return;
      }

      setMessage('Thông tin hồ sơ đã được cập nhật.');
    } catch {
      setError('Không thể kết nối fake API. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!user) {
    return (
      <div className="container">
        <div className="page page-narrow">
          <div className="eyebrow">Tài khoản</div>
          <h1 className="section-title">Đăng Nhập Để Xem Hồ Sơ</h1>
          <p className="page-note">Quản lý thông tin cá nhân và bảo mật tài khoản.</p>
          <Link to="/login" className="btn btn--dark">
            Đăng nhập
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container">
      <div className="page page-narrow profile-page">
        <div>
          <div className="eyebrow">Tài khoản của bạn</div>
          <h1 className="section-title">Thông Tin Cá Nhân</h1>
          <p className="page-note">
            Thông tin được cập nhật qua fake API; dữ liệu mẫu được lưu trên trình duyệt này.
          </p>
        </div>

        <div className="profile-links">
          <Link to="/orders" className="btn btn--outline">Đơn hàng</Link>
          <Link to="/wishlist" className="btn btn--outline">Sản phẩm yêu thích</Link>
          <Link to="/addresses" className="btn btn--outline">Sổ địa chỉ</Link>
        </div>

        <form className="form" onSubmit={handleSubmit} noValidate>
          <label htmlFor="profile-name">
            Họ và tên
            <input
              id="profile-name"
              className="input"
              autoComplete="name"
              value={form.name}
              onChange={setField('name')}
            />
          </label>

          <label htmlFor="profile-email">
            Email
            <input
              id="profile-email"
              type="email"
              className="input"
              autoComplete="email"
              value={form.email}
              onChange={setField('email')}
            />
          </label>

          <label htmlFor="profile-phone">
            Số điện thoại
            <input
              id="profile-phone"
              type="tel"
              className="input"
              autoComplete="tel"
              placeholder="Chưa cập nhật"
              value={form.phone}
              onChange={setField('phone')}
            />
          </label>

          {error && <p className="form-error" role="alert">{error}</p>}
          {message && <p className="profile-success" role="status">{message}</p>}

          <button type="submit" className="btn btn--red" disabled={submitting}>
            {submitting ? 'Đang lưu...' : 'Lưu thay đổi'}
          </button>
        </form>

        <div className="profile-actions" style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 24 }}>
          <Link to="/change-password" className="btn btn--light" style={{ width: '100%' }}>
            <span className="icon" style={{ fontSize: 16 }}>lock_reset</span>
            Đổi mật khẩu
          </Link>
        </div>
      </div>
    </div>
  );
}
