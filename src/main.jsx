import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { Provider } from 'react-redux';
import { store } from './store';
import CatalogGate from './components/common/CatalogGate';
import { isMockApiEnabled } from './services/apiConfig';

import { WishlistProvider } from './context/WishlistContext';
import { AuthProvider } from './context/AuthContext';
import { AddressProvider } from './context/AddressContext';
import { RecentlyViewedProvider } from './context/RecentlyViewedContext';
import { ToastProvider } from './context/ToastContext';
import { NotificationProvider } from './context/NotificationContext';
import { CompareProvider } from './context/CompareContext';

import './styles/variables.css';
import './styles/global.css';
import './styles/responsive.css';

const root = ReactDOM.createRoot(document.getElementById('root'));

async function startApp() {
  try {
    if (isMockApiEnabled()) {
      // Bản demo frontend dùng mock cả khi preview bản build, không cần backend.
      const { worker } = await import('./mocks/browser');
      await worker.start({
        serviceWorker: { url: `${import.meta.env.BASE_URL}mockServiceWorker.js` },
        onUnhandledRequest: 'bypass',
        quiet: true,
      });
    }
    root.render(
      <React.StrictMode>
        <Provider store={store}>
          <CatalogGate>
            <BrowserRouter>
              <ToastProvider>
                <AuthProvider>
                  <NotificationProvider>
                    <AddressProvider>
                      <RecentlyViewedProvider>
                        <WishlistProvider>
                          <CompareProvider>
                            <App />
                          </CompareProvider>
                        </WishlistProvider>
                      </RecentlyViewedProvider>
                    </AddressProvider>
                  </NotificationProvider>
                </AuthProvider>
              </ToastProvider>
            </BrowserRouter>
          </CatalogGate>
        </Provider>
      </React.StrictMode>,
    );
  } catch {
    root.render(
      <main className="container page">
        <p role="alert">Không khởi động được API giả lập. Hãy mở trang bằng localhost hoặc HTTPS.</p>
        <button type="button" className="btn btn--dark" onClick={startApp}>Thử lại</button>
      </main>,
    );
  }
}

startApp();
