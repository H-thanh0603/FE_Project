export function getAccountStorageKey(key, ownerId) {
  return `${key}:${encodeURIComponent(String(ownerId))}`;
}

export function readAccountStorage(storage, key, fallback) {
  try {
    const stored = storage?.getItem(key);
    return stored === null || stored === undefined ? fallback : JSON.parse(stored);
  } catch {
    return fallback;
  }
}

export function writeAccountStorage(storage, key, value) {
  try {
    storage?.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore unavailable or full local storage.
  }
}
