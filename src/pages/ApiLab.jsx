import { useState, useCallback } from 'react';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { request, ENDPOINTS, resetDb } from '../services/mockApi';
import EndpointList from '../components/api-lab/EndpointList';
import RequestPanel from '../components/api-lab/RequestPanel';
import ResponsePanel from '../components/api-lab/ResponsePanel';
import HistoryPanel, { addHistory } from '../components/api-lab/HistoryPanel';
import '../styles/ApiLab.css';

export default function ApiLab() {
  useDocumentTitle('API Lab');

  const [selectedEndpoint, setSelectedEndpoint] = useState(ENDPOINTS[0]);
  const [response, setResponse] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  const handleSend = useCallback(async (opts) => {
    setLoading(true);
    setError(null);
    setResponse(null);

    try {
      const result = await request(opts);
      setResponse(result);

      addHistory({
        method: opts.method,
        url: opts.url,
        status: result.status,
        timestamp: Date.now(),
      });
    } catch (err) {
      setError(err?.message || 'Lỗi không xác định');
    } finally {
      setLoading(false);
    }
  }, []);

  const handleReset = () => {
    resetDb();
    setShowResetConfirm(false);
    setResponse(null);
    setError(null);
  };

  return (
    <div className="api-lab-page">
      <div className="api-lab-topbar">
        <h1>API Lab</h1>
        <p className="api-lab-subtitle">
          Mock API chạy hoàn toàn trong browser — dữ liệu lưu LocalStorage, reload không mất.
        </p>
        <button className="api-lab-reset-btn" onClick={() => setShowResetConfirm(true)}>
          ↺ Reset dữ liệu demo
        </button>
      </div>

      {showResetConfirm && (
        <div className="api-lab-overlay" onClick={() => setShowResetConfirm(false)}>
          <div className="api-lab-confirm" onClick={(e) => e.stopPropagation()}>
            <h3>Xác nhận reset</h3>
            <p>Toàn bộ dữ liệu (sản phẩm, giỏ hàng, đơn hàng, ...) sẽ được khôi phục về mặc định.</p>
            <div className="api-lab-confirm-actions">
              <button className="api-lab-confirm-cancel" onClick={() => setShowResetConfirm(false)}>Huỷ</button>
              <button className="api-lab-confirm-ok" onClick={handleReset}>Reset</button>
            </div>
          </div>
        </div>
      )}

      <div className="api-lab-layout">
        <aside className="api-lab-sidebar-left">
          <EndpointList
            endpoints={ENDPOINTS}
            selected={selectedEndpoint}
            onSelect={setSelectedEndpoint}
          />
        </aside>

        <main className="api-lab-main">
          <RequestPanel
            endpoint={selectedEndpoint}
            onSend={handleSend}
            loading={loading}
          />

          {error && (
            <div className="api-lab-error-box">
              <span className="api-lab-error-icon">⚠</span>
              {error}
            </div>
          )}

          <ResponsePanel response={response} />
        </main>

        <aside className="api-lab-sidebar-right">
          <HistoryPanel
            onSelect={(ep) => setSelectedEndpoint(ep)}
          />
        </aside>
      </div>

      {/* Loading overlay */}
      {loading && (
        <div className="api-lab-loading-overlay">
          <div className="api-lab-spinner"></div>
          <span>Đang gửi request...</span>
        </div>
      )}
    </div>
  );
}