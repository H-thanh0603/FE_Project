import { useEffect, useState } from 'react';
import './PwaBanner.css';

const DISMISS_KEY = 'kinetic_pwa_install_dismissed';

function isAlreadyInstalled() {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.navigator?.standalone === true
  );
}

/**
 * Hiển thị thanh báo ngoại tuyến và nút cài đặt ứng dụng PWA
 * khi trình duyệt kích hoạt sự kiện `beforeinstallprompt`.
 */
export default function PwaBanner() {
  const [isOffline, setIsOffline] = useState(
    () => typeof navigator !== 'undefined' && navigator.onLine === false,
  );
  const [installEvent, setInstallEvent] = useState(null);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);

    const handleBeforeInstall = (event) => {
      event.preventDefault();
      if (!isAlreadyInstalled()) {
        setInstallEvent(event);
      }
    };

    const handleInstalled = () => {
      setInstallEvent(null);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  const handleInstall = async () => {
    if (!installEvent) return;
    installEvent.prompt();
    const { outcome } = await installEvent.userChoice;
    if (outcome === 'accepted') {
      setInstallEvent(null);
    }
  };

  const handleDismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // Bỏ qua khi storage bị chặn
    }
  };

  const showInstallPrompt = Boolean(installEvent) && !dismissed;

  if (!isOffline && !showInstallPrompt) return null;

  return (
    <>
      {isOffline && (
        <div className="pwa-offline-bar" role="status" aria-live="polite">
          <span className="icon" aria-hidden="true">cloud_off</span>
          <span>Đang ngoại tuyến — dữ liệu vẫn lưu và hoạt động trên máy.</span>
        </div>
      )}

      {showInstallPrompt && (
        <aside className="pwa-install-banner" aria-label="Cài đặt ứng dụng KINETIC">
          <img
            src="/icons/pwa-192x192.png"
            alt=""
            width="40"
            height="40"
            className="pwa-install-banner__icon"
          />
          <div className="pwa-install-banner__body">
            <strong className="pwa-install-banner__title">Cài ứng dụng KINETIC</strong>
            <span className="pwa-install-banner__desc">Mở nhanh toàn màn hình, hỗ trợ ngoại tuyến</span>
          </div>
          <div className="pwa-install-banner__actions">
            <button
              type="button"
              className="pwa-install-banner__cta"
              onClick={handleInstall}
            >
              Cài đặt
            </button>
            <button
              type="button"
              className="pwa-install-banner__close"
              onClick={handleDismiss}
              aria-label="Đóng gợi ý cài ứng dụng"
            >
              <span className="icon" aria-hidden="true">close</span>
            </button>
          </div>
        </aside>
      )}
    </>
  );
}
