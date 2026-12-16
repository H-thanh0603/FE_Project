import { Suspense, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Navbar from './Navbar/Navbar';
import Footer from './Footer/Footer';
import ErrorBoundary from '../common/ErrorBoundary/ErrorBoundary';
import Loading from '../common/Loading/Loading';
import ToastStack from '../common/Toast/ToastStack';
import ScrollToTop from '../common/ScrollToTop';
import BackToTop from '../common/BackToTop/BackToTop';
import PwaBanner from '../common/PwaBanner/PwaBanner';
import MobileBottomNav from './MobileBottomNav/MobileBottomNav';
import MiniCartDrawer from '../cart/MiniCartDrawer/MiniCartDrawer';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';

/** Bố cục chung: Navbar phía trên, nội dung trang ở giữa, Footer phía dưới. */
export default function MainLayout() {
  const location = useLocation();
  const isApiDocsPage = location.pathname === '/dev/api-docs';
  const { user } = useAuth();
  const { isDrawerOpen, closeDrawer } = useCart();

  useEffect(() => {
    if (!user && isDrawerOpen) closeDrawer();
  }, [user, isDrawerOpen, closeDrawer]);

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        Chuyển đến nội dung chính
      </a>
      <ScrollToTop />
      <PwaBanner />
      {!isApiDocsPage && <Navbar />}
      <main id="main-content" className="container main-content" tabIndex={-1}>
        <ErrorBoundary resetKey={location.pathname}>
          <Suspense fallback={<Loading message="Đang tải trang..." fullPage />}>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </main>
      {!isApiDocsPage && <Footer />}
      {(!user || !isDrawerOpen) && <ToastStack />}
      {user && <MiniCartDrawer />}
      <BackToTop />
      {!isApiDocsPage && <MobileBottomNav />}
    </div>
  );
}
