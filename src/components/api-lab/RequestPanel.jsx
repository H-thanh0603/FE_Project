import { useState, useEffect } from 'react';
import { METHOD_COLORS } from '../../services/mockApi';

const KEY_VALUE = { key: '', value: '' };

export default function RequestPanel({ endpoint, onSend, loading }) {
  const [method, setMethod] = useState('GET');
  const [url, setUrl] = useState('');
  const [queryParams, setQueryParams] = useState([{ ...KEY_VALUE }]);
  const [headers, setHeaders] = useState([{ ...KEY_VALUE }]);
  const [body, setBody] = useState('');

  useEffect(() => {
    if (endpoint) {
      setMethod(endpoint.method);
      let basePath = endpoint.path;
      // Replace :param with empty value
      basePath = basePath.replace(/:(\w+)/g, ':$1');
      setUrl(basePath);
      setQueryParams([{ ...KEY_VALUE }]);
      setHeaders([{ ...KEY_VALUE }]);
      setBody('');
    }
  }, [endpoint]);

  const handleSend = () => {
    let finalUrl = url;

    // Replace :params with actual values from queryParams
    queryParams.forEach((p) => {
      if (p.key) {
        finalUrl = finalUrl.replace(`:${p.key}`, p.value || ':' + p.key);
      }
    });

    // Add query string
    const queryParts = queryParams.filter((p) => p.key && !url.includes(`:${p.key}`));
    const qs = queryParts.map((p) => `${encodeURIComponent(p.key)}=${encodeURIComponent(p.value)}`).join('&');
    if (qs) finalUrl += (finalUrl.includes('?') ? '&' : '?') + qs;

    // Build headers object
    const headerObj = {};
    headers.filter((h) => h.key).forEach((h) => { headerObj[h.key] = h.value; });

    onSend({
      method,
      url: finalUrl,
      body: ['GET', 'DELETE'].includes(method) ? undefined : body,
      headers: headerObj,
    });
  };

  const addRow = (list, setter) => setter([...list, { ...KEY_VALUE }]);
  const updateRow = (list, setter, idx, field, value) => {
    const next = list.map((item, i) => (i === idx ? { ...item, [field]: value } : item));
    setter(next);
  };
  const removeRow = (list, setter, idx) => {
    if (list.length <= 1) return;
    setter(list.filter((_, i) => i !== idx));
  };

  const showBody = !['GET', 'DELETE'].includes(method);

  return (
    <div className="api-lab-request">
      <div className="api-lab-request-top">
        <div className="api-lab-method-select">
          <select
            value={method}
            onChange={(e) => setMethod(e.target.value)}
            style={{ borderColor: METHOD_COLORS[method] || '#ccc' }}
          >
            {['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </div>
        <input
          type="text"
          className="api-lab-input api-lab-url-input"
          placeholder="/api/products"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
        />
        <button
          className="api-lab-send-btn"
          onClick={handleSend}
          disabled={loading}
        >
          {loading ? 'Đang gửi...' : 'Send'}
        </button>
      </div>

      <div className="api-lab-tabs">
        <details className="api-lab-section" open>
          <summary className="api-lab-section-title">Query Params</summary>
          <div className="api-lab-kv-table">
            {queryParams.map((row, i) => (
              <div key={i} className="api-lab-kv-row">
                <input
                  type="text"
                  className="api-lab-input api-lab-kv-key"
                  placeholder={url.includes(`:`) ? `:param name` : `key`}
                  value={row.key}
                  onChange={(e) => updateRow(queryParams, setQueryParams, i, 'key', e.target.value)}
                />
                <input
                  type="text"
                  className="api-lab-input api-lab-kv-value"
                  placeholder="value"
                  value={row.value}
                  onChange={(e) => updateRow(queryParams, setQueryParams, i, 'value', e.target.value)}
                />
                <button className="api-lab-kv-remove" onClick={() => removeRow(queryParams, setQueryParams, i)}>×</button>
              </div>
            ))}
            <button className="api-lab-add-row" onClick={() => addRow(queryParams, setQueryParams)}>+ Thêm param</button>
          </div>
        </details>

        <details className="api-lab-section">
          <summary className="api-lab-section-title">Headers</summary>
          <div className="api-lab-kv-table">
            {headers.map((row, i) => (
              <div key={i} className="api-lab-kv-row">
                <input
                  type="text"
                  className="api-lab-input api-lab-kv-key"
                  placeholder="key"
                  value={row.key}
                  onChange={(e) => updateRow(headers, setHeaders, i, 'key', e.target.value)}
                />
                <input
                  type="text"
                  className="api-lab-input api-lab-kv-value"
                  placeholder="value"
                  value={row.value}
                  onChange={(e) => updateRow(headers, setHeaders, i, 'value', e.target.value)}
                />
                <button className="api-lab-kv-remove" onClick={() => removeRow(headers, setHeaders, i)}>×</button>
              </div>
            ))}
            <button className="api-lab-add-row" onClick={() => addRow(headers, setHeaders)}>+ Thêm header</button>
          </div>
        </details>

        {showBody && (
          <details className="api-lab-section" open>
            <summary className="api-lab-section-title">Body (JSON)</summary>
            <textarea
              className="api-lab-textarea"
              rows={8}
              placeholder='{\n  "key": "value"\n}'
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
          </details>
        )}
      </div>
    </div>
  );
}