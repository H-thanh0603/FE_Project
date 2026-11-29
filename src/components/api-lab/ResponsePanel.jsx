import { useState, useMemo } from 'react';

function formatSize(bytes) {
  if (bytes < 1024) return bytes + ' B';
  return (bytes / 1024).toFixed(1) + ' KB';
}

export default function ResponsePanel({ response }) {
  const [view, setView] = useState('tree');
  const [copied, setCopied] = useState('');

  const formattedJson = useMemo(() => {
    if (!response) return '';
    try {
      return JSON.stringify(response.data, null, 2);
    } catch {
      return String(response.data ?? '');
    }
  }, [response]);

  if (!response) {
    return (
      <div className="api-lab-response api-lab-response-empty">
        <div className="api-lab-waiting">
          <span className="api-lab-waiting-icon">→</span>
          <p>Chọn endpoint và nhấn <strong>Send</strong> để xem kết quả</p>
        </div>
      </div>
    );
  }

  const handleCopy = (text, label) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(label);
      setTimeout(() => setCopied(''), 1500);
    });
  };

  const isError = response.status >= 400;

  return (
    <div className="api-lab-response">
      <div className="api-lab-response-meta">
        <div className="api-lab-response-status">
          <span className={`api-lab-status-badge ${isError ? 'error' : 'success'}`}>
            {response.status}
          </span>
          <span className="api-lab-meta-item">{response.time}ms</span>
          <span className="api-lab-meta-item">{formatSize(response.size)}</span>
        </div>
        <div className="api-lab-response-actions">
          <button
            className={`api-lab-response-btn ${view === 'tree' ? 'active' : ''}`}
            onClick={() => setView('tree')}
          >
            Tree
          </button>
          <button
            className={`api-lab-response-btn ${view === 'raw' ? 'active' : ''}`}
            onClick={() => setView('raw')}
          >
            Raw
          </button>
          <button
            className="api-lab-response-btn"
            onClick={() => handleCopy(formattedJson, 'json')}
          >
            {copied === 'json' ? 'Đã copy!' : 'Copy JSON'}
          </button>
          <button
            className="api-lab-response-btn"
            onClick={() => handleCopy(toCurl(response), 'curl')}
          >
            {copied === 'curl' ? 'Đã copy!' : 'Copy cURL'}
          </button>
        </div>
      </div>

      <div className="api-lab-response-body">
        {view === 'tree' ? (
          <JsonTree data={response.data} />
        ) : (
          <pre className="api-lab-raw-json">{formattedJson}</pre>
        )}
      </div>
    </div>
  );
}

function toCurl(response) {
  // Minimal cURL representation from response
  return `# HTTP ${response.status} (${response.time}ms)\n${JSON.stringify(response.data, null, 2)}`;
}

/* ─── Simple JSON Tree Viewer ──────────────────────────── */

function JsonTree({ data }) {
  if (data === null || data === undefined) return <span className="json-null">null</span>;
  if (typeof data === 'string') return <span className="json-string">"{data}"</span>;
  if (typeof data === 'number') return <span className="json-number">{data}</span>;
  if (typeof data === 'boolean') return <span className="json-boolean">{String(data)}</span>;

  if (Array.isArray(data)) {
    if (data.length === 0) return <span className="json-bracket">[]</span>;
    return (
      <div className="json-tree-list">
        <span className="json-bracket">[</span>
        {data.map((item, i) => (
          <div key={i} className="json-tree-item">
            <span className="json-index">{i}: </span>
            <JsonTree data={item} />
            {i < data.length - 1 && <span className="json-comma">,</span>}
          </div>
        ))}
        <span className="json-bracket">]</span>
      </div>
    );
  }

  if (typeof data === 'object') {
    const entries = Object.entries(data);
    if (entries.length === 0) return <span className="json-bracket">{'{}'}</span>;
    return (
      <div className="json-tree-object">
        <span className="json-bracket">{'{'}</span>
        {entries.map(([key, value], i) => (
          <div key={key} className="json-tree-item">
            <span className="json-key">"{key}"</span>
            <span className="json-colon">: </span>
            <JsonTree data={value} />
            {i < entries.length - 1 && <span className="json-comma">,</span>}
          </div>
        ))}
        <span className="json-bracket">{'}'}</span>
      </div>
    );
  }

  return <span>{String(data)}</span>;
}