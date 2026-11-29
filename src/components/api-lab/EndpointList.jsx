import { useState } from 'react';
import { METHOD_COLORS } from '../../services/mockApi';

export default function EndpointList({ endpoints, selected, onSelect }) {
  const [filter, setFilter] = useState('');
  const [methodFilter, setMethodFilter] = useState('');

  const methods = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];

  const filtered = endpoints.filter((ep) => {
    if (methodFilter && ep.method !== methodFilter) return false;
    if (filter && !ep.path.toLowerCase().includes(filter.toLowerCase()) && !ep.desc.toLowerCase().includes(filter.toLowerCase())) return false;
    return true;
  });

  return (
    <div className="api-lab-endpoints">
      <div className="api-lab-endpoints-header">
        <h3>Endpoints</h3>
        <span className="api-lab-count">{endpoints.length}</span>
      </div>

      <div className="api-lab-endpoints-filters">
        <input
          type="text"
          placeholder="Tìm endpoint..."
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="api-lab-input"
        />
        <div className="api-lab-method-chips">
          {methods.map((m) => (
            <button
              key={m}
              className={`api-lab-method-chip ${methodFilter === m ? 'active' : ''}`}
              style={{ '--method-color': METHOD_COLORS[m] }}
              onClick={() => setMethodFilter(methodFilter === m ? '' : m)}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      <div className="api-lab-endpoints-list">
        {filtered.map((ep) => (
          <button
            key={ep.method + ep.path}
            className={`api-lab-endpoint-item ${selected?.method === ep.method && selected?.path === ep.path ? 'active' : ''}`}
            onClick={() => onSelect(ep)}
          >
            <span
              className="api-lab-method-badge"
              style={{ backgroundColor: METHOD_COLORS[ep.method] }}
            >
              {ep.method}
            </span>
            <div className="api-lab-endpoint-info">
              <span className="api-lab-endpoint-path">{ep.path}</span>
              <span className="api-lab-endpoint-desc">{ep.desc}</span>
            </div>
          </button>
        ))}
        {filtered.length === 0 && (
          <div className="api-lab-empty">Không tìm thấy endpoint nào.</div>
        )}
      </div>
    </div>
  );
}