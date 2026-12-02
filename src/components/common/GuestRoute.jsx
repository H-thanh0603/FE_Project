import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

/**
 * Chặn người dùng đã đăng nhập khỏi /login, /register, /forgot-password...
 * Nếu đã auth, chuyển về trang chủ (hoặc ?next= nếu có).
 */
export default function GuestRoute({ children }) {
  const { user, status } = useAuth();
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const next = params.get('next');

  if (status === 'loading') return null;
  if (user) {
    return <Navigate to={next || '/'} replace />;
  }

  return children;
}