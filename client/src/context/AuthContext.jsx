import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { authApi } from '../api/endpoints';
import { tokenStore } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState(tokenStore.get() ? 'loading' : 'anonymous');

  // On first load, turn a stored token back into a user (or discard it if it expired).
  useEffect(() => {
    if (!tokenStore.get()) return;
    authApi
      .me()
      .then(({ user: me }) => {
        setUser(me);
        setStatus('authenticated');
      })
      .catch(() => {
        tokenStore.clear();
        setStatus('anonymous');
      });
  }, []);

  const finishAuth = useCallback(({ user: authedUser, token }) => {
    tokenStore.set(token);
    setUser(authedUser);
    setStatus('authenticated');
  }, []);

  const logout = useCallback(() => {
    tokenStore.clear();
    setUser(null);
    setStatus('anonymous');
    queryClient.clear(); // never show the previous user's cached data
  }, [queryClient]);

  // The axios client fires this when the API answers 401 (e.g. expired token).
  useEffect(() => {
    window.addEventListener('splitnest:logout', logout);
    return () => window.removeEventListener('splitnest:logout', logout);
  }, [logout]);

  const value = useMemo(
    () => ({
      user,
      status,
      login: async (credentials) => finishAuth(await authApi.login(credentials)),
      register: async (details) => finishAuth(await authApi.register(details)),
      logout,
    }),
    [user, status, finishAuth, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}
