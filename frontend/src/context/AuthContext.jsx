import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  TOKEN_STORAGE_KEY,
  fetchCurrentUser,
  loginApi,
  switchRoleDevApi,
} from '../services/api';
import { getHomeRouteForRole } from '../constants/roles';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_STORAGE_KEY));
  const [user, setUser] = useState(null);
  const [initializing, setInitializing] = useState(true);

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setUser(null);
  }, []);

  const persistSession = useCallback((nextToken, nextUser) => {
    localStorage.setItem(TOKEN_STORAGE_KEY, nextToken);
    setToken(nextToken);
    setUser(nextUser);
  }, []);

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      const savedToken = localStorage.getItem(TOKEN_STORAGE_KEY);
      if (!savedToken) {
        if (active) setInitializing(false);
        return;
      }

      try {
        const res = await fetchCurrentUser();
        if (active) {
          setUser(res.data.user);
          setToken(savedToken);
        }
      } catch {
        if (active) clearSession();
      } finally {
        if (active) setInitializing(false);
      }
    }

    bootstrap();

    const handleUnauthorized = () => {
      clearSession();
    };
    window.addEventListener('auth:unauthorized', handleUnauthorized);

    return () => {
      active = false;
      window.removeEventListener('auth:unauthorized', handleUnauthorized);
    };
  }, [clearSession]);

  const login = useCallback(
    async (identifier, password) => {
      const res = await loginApi({ identifier, password });
      persistSession(res.data.token, res.data.user);
      return res.data.user;
    },
    [persistSession]
  );

  const switchRoleDev = useCallback(
    async ({ username, role }) => {
      const res = await switchRoleDevApi({ username, role });
      persistSession(res.data.token, res.data.user);
      return res.data.user;
    },
    [persistSession]
  );

  const logout = useCallback(() => {
    clearSession();
  }, [clearSession]);

  const value = {
    token,
    user,
    initializing,
    isAuthenticated: Boolean(user && token),
    login,
    switchRoleDev,
    logout,
    getHomeRouteForRole,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
