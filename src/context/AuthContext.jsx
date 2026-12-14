import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { switchCartOwner } from '../store';
import {
  login as authLogin,
  register as authRegister,
  changePassword as authChangePassword,
  removeLegacyDemoAccount,
  getCurrentUser as authGetCurrentUser,
  clearSession,
  updateProfileInfo,
} from '../services/authService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState('loading');
  const [loading, setLoading] = useState(true);

  // Khởi tạo: dọn tài khoản demo cũ & xác thực phiên bằng fake API
  useEffect(() => {
    const init = async () => {
      removeLegacyDemoAccount();
      try {
        const currentUser = await authGetCurrentUser();
        if (currentUser) {
          switchCartOwner(currentUser.id);
          setUser(currentUser);
          setStatus('authenticated');
        } else {
          switchCartOwner(null);
          setStatus('guest');
        }
      } catch {
        clearSession();
        switchCartOwner(null);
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
        switchCartOwner(null);
        setUser(null);
        setStatus('guest');
      }
      if (e.key === 'shoe_store_session' && e.newValue) {
        // Phiên đăng nhập được lưu kèm hồ sơ tối thiểu để đồng bộ tab.
        try {
          const stored = JSON.parse(e.newValue);
          if (stored?.token && stored?.user?.id) {
            switchCartOwner(stored.user.id);
            setUser(stored.user);
            setStatus('authenticated');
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
      switchCartOwner(result.user.id);
      setUser(result.user);
      setStatus('authenticated');
    }
    return result;
  }, []);

  const register = useCallback(async ({ name, email, phone, password }) => {
    return authRegister({ name, email, phone, password });
  }, []);

  const changePassword = useCallback(async ({ currentPassword, newPassword, logoutAfterChange }) => {
    return authChangePassword({ currentPassword, newPassword, logoutAfterChange });
  }, []);

  const updateProfile = useCallback(async ({ name, email, phone }) => {
    if (!user) return { ok: false, error: 'Chưa đăng nhập.' };
    const result = await updateProfileInfo({ name, email, phone });
    if (result.ok) {
      setUser(result.user);
    }
    return result;
  }, [user]);

  const logout = useCallback(() => {
    clearSession();
    switchCartOwner(null);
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