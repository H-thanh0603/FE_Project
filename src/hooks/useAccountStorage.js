import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  getAccountStorageKey,
  readAccountStorage,
  writeAccountStorage,
} from '../utils/accountStorage.js';

export default function useAccountStorage(key, initialValue) {
  const { user, loading } = useAuth();
  const ownerId = user?.id ?? user?.email?.trim().toLowerCase() ?? 'guest';
  const storageKey = getAccountStorageKey(key, ownerId);
  const [storedValue, setStoredValue] = useState(() => ({
    key: storageKey,
    value: readAccountStorage(globalThis.localStorage, storageKey, initialValue),
  }));
  const value =
    !loading && storedValue.key === storageKey ? storedValue.value : initialValue;

  useEffect(() => {
    if (storedValue.key !== storageKey) {
      setStoredValue({
        key: storageKey,
        value: readAccountStorage(globalThis.localStorage, storageKey, initialValue),
      });
    }
  }, [initialValue, storageKey, storedValue.key]);

  useEffect(() => {
    if (loading || storedValue.key !== storageKey) return;
    writeAccountStorage(globalThis.localStorage, storageKey, storedValue.value);
  }, [loading, storageKey, storedValue]);

  const setValue = useCallback((nextValue) => {
    setStoredValue((current) => {
      const currentValue = current.key === storageKey
        ? current.value
        : readAccountStorage(globalThis.localStorage, storageKey, initialValue);
      return {
        key: storageKey,
        value: typeof nextValue === 'function' ? nextValue(currentValue) : nextValue,
      };
    });
  }, [initialValue, storageKey]);

  return [value, setValue];
}
