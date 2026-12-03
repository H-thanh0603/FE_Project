import { Suspense } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Navbar from './Navbar/Navbar';
import Footer from './Footer/Footer';
import ErrorBoundary from '../common/ErrorBoundary/ErrorBoundary';
import Loading from '../common/Loading/Loading';
import ToastStack from '../common/Toast/ToastStack';
import ScrollToTop from '../common/ScrollToTop';
import BackToTop from '../common/BackToTop/BackToTop';
import MiniCartDrawer from '../cart/MiniCartDrawer/MiniCartDrawer';
import { useCart } from '../../context/CartContext';

/** Bố cục chung: Navbar phía trên, nội dung trang ở giữa, Footer phía dưới. */
export default function MainLayout() {
  const location = useLocation();
  const { isDrawerOpen } = useCart();

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        Chuyển đến nội dung chính
      </a>
      <ScrollToTop />
      <Navbar />
      <main id="main-content" className="container main-content" tabIndex={-1}>
        <ErrorBoundary resetKey={location.pathname}>
          <Suspense fallback={<Loading message="Đang tải trang..." fullPage />}>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </main>
      <Footer />
      {!isDrawerOpen && <ToastStack />}
      <MiniCartDrawer />
      <BackToTop />
    </div>
  );
}
