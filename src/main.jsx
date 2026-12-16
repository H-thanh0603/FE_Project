import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import { Provider } from 'react-redux';
import { store } from './store';
import CatalogGate from './components/common/CatalogGate';
import { isMockApiEnabled } from './services/apiConfig';
import { installMockFetch, unregisterLegacyMockWorker } from './mocks/fetchInterceptor';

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
  if (isMockApiEnabled()) {
    // Chặn fetch nội bộ /api/* trực tiếp sang mockApi, nhường Service Worker cho PWA cache offline.
    installMockFetch({ baseUrl: import.meta.env.BASE_URL });
    void unregisterLegacyMockWorker();
  }

  registerSW({ immediate: true });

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
}

startApp();
