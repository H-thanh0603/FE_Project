import { useState, useEffect } from 'react';
import { METHOD_COLORS } from '../../services/mockApi';

const HISTORY_KEY = 'shoe_store_api_history';
const FAV_KEY = 'shoe_store_api_favorites';

function loadHistory() {
  try { return JSON.parse(localStorage.getItem(HISTORY_KEY)) || []; } catch { return []; }
}

function loadFavs() {
  try { return JSON.parse(localStorage.getItem(FAV_KEY)) || []; } catch { return []; }
}

function saveHistory(list) {
  localStorage.setItem(HISTORY_KEY, JSON.stringify(list.slice(0, 50)));
}

function saveFavs(list) {
  localStorage.setItem(FAV_KEY, JSON.stringify(list));
}

export default function HistoryPanel({ onSelect }) {
  const [tab, setTab] = useState('history');
  const [history, setHistory] = useState(loadHistory);
  const [favs, setFavs] = useState(loadFavs);

  useEffect(() => {
    const handler = () => {
      setHistory(loadHistory());
      setFavs(loadFavs());
    };
    window.addEventListener('storage', handler);
    window.addEventListener('api-history-changed', handler);
    return () => {
      window.removeEventListener('storage', handler);
      window.removeEventListener('api-history-changed', handler);
    };
  }, []);

  const toggleFav = (entry) => {
    const exists = favs.find((f) => f.url === entry.url && f.method === entry.method);
    if (exists) {
      saveFavs(favs.filter((f) => f.id !== exists.id));
    } else {
      saveFavs([{ ...entry, id: Date.now() }, ...favs]);
    }
    setFavs(loadFavs());
  };

  const clearHistory = () => {
    saveHistory([]);
    setHistory([]);
    window.dispatchEvent(new Event('api-history-changed'));
  };

  const isFav = (entry) => favs.some((f) => f.url === entry.url && f.method === entry.method);
  const list = tab === 'history' ? history : favs;

  return (
    <div className="api-lab-history">
      <div className="api-lab-history-header">
        <div className="api-lab-history-tabs">
          <button
            className={`api-lab-history-tab ${tab === 'history' ? 'active' : ''}`}
            onClick={() => setTab('history')}
          >
            Lịch sử ({history.length})
          </button>
          <button
            className={`api-lab-history-tab ${tab === 'favs' ? 'active' : ''}`}
            onClick={() => setTab('favs')}
          >
            Yêu thích ({favs.length})
          </button>
        </div>
        {tab === 'history' && history.length > 0 && (
          <button className="api-lab-clear-btn" onClick={clearHistory}>Xoá hết</button>
        )}
      </div>

      <div className="api-lab-history-list">
        {list.map((entry) => (
          <div key={entry.id || entry.url + entry.method} className="api-lab-history-item">
            <button
              className="api-lab-history-action"
              onClick={() => onSelect({ method: entry.method, path: entry.url })}
            >
              <span
                className="api-lab-method-badge api-lab-method-badge-sm"
                style={{ backgroundColor: METHOD_COLORS[entry.method] }}
              >
                {entry.method}
              </span>
              <span className="api-lab-history-url">{entry.url}</span>
              <span className="api-lab-history-status">{entry.status}</span>
            </button>
            <button
              className={`api-lab-fav-btn ${isFav(entry) ? 'active' : ''}`}
              onClick={() => toggleFav(entry)}
              title={isFav(entry) ? 'Bỏ yêu thích' : 'Yêu thích'}
            >
              ♥
            </button>
          </div>
        ))}
        {list.length === 0 && (
          <div className="api-lab-empty">
            {tab === 'history' ? 'Chưa có request nào.' : 'Chưa có request yêu thích nào.'}
          </div>
        )}
      </div>
    </div>
  );
}

export function addHistory(entry) {
  const list = loadHistory();
  list.unshift({ ...entry, id: Date.now() });
  saveHistory(list);
  window.dispatchEvent(new Event('api-history-changed'));
}