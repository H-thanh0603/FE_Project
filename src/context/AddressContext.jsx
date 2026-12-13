import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from './AuthContext';
import {
  createAddress as createAddressRequest,
  deleteAddress as deleteAddressRequest,
  getAddresses,
  setDefaultAddress as setDefaultAddressRequest,
  updateAddress as updateAddressRequest,
} from '../services/addressService';

const AddressContext = createContext(null);
const EMPTY_ADDRESSES = [];

export function AddressProvider({ children }) {
  const { user } = useAuth();
  const ownerId = user ? user.id ?? user.email.toLowerCase() : null;
  const [addresses, setAddresses] = useState(EMPTY_ADDRESSES);
  const [loadedOwnerId, setLoadedOwnerId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const currentAddresses = loadedOwnerId === ownerId ? addresses : EMPTY_ADDRESSES;
  const currentLoading = Boolean(ownerId) && (loadedOwnerId !== ownerId || loading);
  const currentError = loadedOwnerId === ownerId ? error : '';

  const reloadAddresses = useCallback(async () => {
    if (!ownerId) {
      setAddresses(EMPTY_ADDRESSES);
      setLoadedOwnerId(null);
      setLoading(false);
      return EMPTY_ADDRESSES;
    }

    setLoading(true);
    setError('');
    try {
      const currentAddresses = await getAddresses();
      setAddresses(currentAddresses);
      setLoadedOwnerId(ownerId);
      return currentAddresses;
    } catch (requestError) {
      setLoadedOwnerId(ownerId);
      setError(requestError.message);
      return EMPTY_ADDRESSES;
    } finally {
      setLoading(false);
    }
  }, [ownerId]);

  useEffect(() => {
    let active = true;

    if (!ownerId) {
      setAddresses(EMPTY_ADDRESSES);
      setLoadedOwnerId(null);
      setError('');
      setLoading(false);
      return undefined;
    }

    setAddresses(EMPTY_ADDRESSES);
    setLoading(true);
    setError('');
    getAddresses()
      .then((currentAddresses) => {
        if (active) {
          setAddresses(currentAddresses);
          setLoadedOwnerId(ownerId);
        }
      })
      .catch((requestError) => {
        if (active) {
          setLoadedOwnerId(ownerId);
          setError(requestError.message);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [ownerId]);

  const addAddress = useCallback(async (address) => {
    const updatedAddresses = await createAddressRequest(address);
    setAddresses(updatedAddresses);
    setLoadedOwnerId(ownerId);
    return updatedAddresses;
  }, [ownerId]);

  const updateAddress = useCallback(async (addressId, changes) => {
    const updatedAddresses = await updateAddressRequest(addressId, changes);
    setAddresses(updatedAddresses);
    setLoadedOwnerId(ownerId);
    return updatedAddresses;
  }, [ownerId]);

  const deleteAddress = useCallback(async (addressId) => {
    const updatedAddresses = await deleteAddressRequest(addressId);
    setAddresses(updatedAddresses);
    setLoadedOwnerId(ownerId);
    return updatedAddresses;
  }, [ownerId]);

  const setDefaultAddress = useCallback(async (addressId) => {
    const updatedAddresses = await setDefaultAddressRequest(addressId);
    setAddresses(updatedAddresses);
    setLoadedOwnerId(ownerId);
    return updatedAddresses;
  }, [ownerId]);

  const value = useMemo(
    () => ({
      addresses: currentAddresses,
      loading: currentLoading,
      error: currentError,
      reloadAddresses,
      addAddress,
      updateAddress,
      deleteAddress,
      setDefaultAddress,
    }),
    [
      currentAddresses,
      currentLoading,
      currentError,
      reloadAddresses,
      addAddress,
      updateAddress,
      deleteAddress,
      setDefaultAddress,
    ],
  );

  return <AddressContext.Provider value={value}>{children}</AddressContext.Provider>;
}

export function useAddresses() {
  const context = useContext(AddressContext);
  if (!context) {
    throw new Error('useAddresses phải được dùng bên trong <AddressProvider>');
  }
  return context;
}
