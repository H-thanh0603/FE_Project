import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  login as authLogin,
  register as authRegister,
  changePassword as authChangePassword,
  validateToken,
  clearSession,
  updateProfileInfo,
} from '../services/authService';

const AuthContext = createContext(null);

function getInitialStatus() {
  const payload = validateToken();
  return payload ? { status: 'authenticated' } : { status: 'guest' };
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const payload = validateToken();
    // Đọc user từ token — không có thông tin đầy đủ, load lại từ accounts
    return null;
  });
  const [status, setStatus] = useState(() => getInitialStatus().status);
  const [loading, setLoading] = useState(true);

  // Khởi tạo: load user info từ token
  useEffect(() => {
    const init = async () => {
      const payload = validateToken();
      if (payload) {
        const { default: accounts } = await import('../data/accounts.json').catch(() => null);
        // accounts không có sẵn, đọc từ localStorage
        try {
          const stored = JSON.parse(localStorage.getItem('shoe_store_accounts')) || [];
          const found = stored.find((a) => a.email === payload.email);
          if (found) {
            setUser({ id: found.id, name: found.name, email: found.email, phone: found.phone });
            setStatus('authenticated');
          } else {
            // Token hợp lệ nhưng account không còn — pretend guest
            clearSession();
            setStatus('guest');
          }
        } catch {
          clearSession();
          setStatus('guest');
        }
      } else {
        setStatus('guest');
      }
      setLoading(false);
    };
    init();
  }, []);

  // Cross-tab logout sync
  useEffect(() => {
    const handleStorage = (e) => {
      if (e.key === 'shoe_store_session' && !e.newValue) {
        setUser(null);
        setStatus('guest');
      }
      if (e.key === 'shoe_store_session' && e.newValue) {
        // Có token mới từ tab khác — reload user
        try {
          const stored = JSON.parse(e.newValue);
          if (stored?.token) {
            const payload = JSON.parse(atob(stored.token));
            const accounts = JSON.parse(localStorage.getItem('shoe_store_accounts')) || [];
            const found = accounts.find((a) => a.email === payload.email);
            if (found) {
              setUser({ id: found.id, name: found.name, email: found.email, phone: found.phone });
              setStatus('authenticated');
            }
          }
        } catch { /* ignore */ }
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const login = useCallback(async ({ email, password, remember }) => {
    const result = await authLogin({ email, password, remember });
    if (result.ok) {
      setUser(result.user);
      setStatus('authenticated');
    }
    return result;
  }, []);

  const register = useCallback(async ({ name, email, phone, password }) => {
    const result = await authRegister({ name, email, phone, password });
    if (result.ok) {
      setUser(result.user);
      setStatus('authenticated');
    }
    return result;
  }, []);

  const changePassword = useCallback(async ({ email, currentPassword, newPassword }) => {
    return authChangePassword({ email, currentPassword, newPassword });
  }, []);

  const updateProfile = useCallback(async ({ name, email, phone }) => {
    if (!user) return { ok: false, error: 'Chưa đăng nhập.' };
    const result = updateProfileInfo({ currentEmail: user.email, name, email, phone });
    if (result.ok) {
      setUser(result.user);
    }
    return result;
  }, [user]);

  const logout = useCallback(() => {
    clearSession();
    setUser(null);
    setStatus('guest');
  }, []);

  const value = {
    user,
    status, // 'loading' | 'authenticated' | 'guest'
    loading,
    login,
    register,
    logout,
    changePassword,
    updateProfile,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth phải được dùng bên trong <AuthProvider>');
  }
  return context;
}