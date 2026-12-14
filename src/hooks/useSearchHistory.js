import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { STORAGE_KEYS } from '../utils/constants';

const MAX_HISTORY = 5;

function getHistoryStorageKey(user) {
  const ownerId = user?.id ?? user?.email?.trim().toLowerCase() ?? 'guest';
  return `${STORAGE_KEYS.SEARCH_HISTORY}:${encodeURIComponent(String(ownerId))}`;
}

function readHistory(key) {
  try {
    const stored = globalThis.localStorage?.getItem(key);
    const history = stored === null || stored === undefined ? [] : JSON.parse(stored);
    return Array.isArray(history) ? history.filter((term) => typeof term === 'string') : [];
  } catch {
    return [];
  }
}

/** Lịch sử từ khóa tìm kiếm gần nhất, mới nhất đứng đầu, không trùng lặp. */
export default function useSearchHistory() {
  const { user, loading } = useAuth();
  const storageKey = getHistoryStorageKey(user);
  const [historyState, setHistoryState] = useState(() => ({
    key: storageKey,
    value: readHistory(storageKey),
  }));
  const history =
    !loading && historyState.key === storageKey ? historyState.value : [];

  useEffect(() => {
    if (historyState.key !== storageKey) {
      setHistoryState({ key: storageKey, value: readHistory(storageKey) });
    }
  }, [historyState.key, storageKey]);

  useEffect(() => {
    if (loading || historyState.key !== storageKey) return;
    try {
      globalThis.localStorage?.setItem(storageKey, JSON.stringify(historyState.value));
    } catch {
      // Ignore unavailable or full local storage, matching useLocalStorage behavior.
    }
  }, [historyState, loading, storageKey]);

  const addTerm = (term) => {
    const value = term.trim();
    if (!value) return;

    setHistoryState((current) => {
      const currentHistory =
        current.key === storageKey ? current.value : readHistory(storageKey);
      return {
        key: storageKey,
        value: [
          value,
          ...currentHistory.filter((item) => item.toLowerCase() !== value.toLowerCase()),
        ].slice(0, MAX_HISTORY),
      };
    });
  };

  const clearHistory = () => setHistoryState({ key: storageKey, value: [] });

  return { history, addTerm, clearHistory };
}
