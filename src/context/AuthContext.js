'use client';

import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  apiFetch,
  setCsrfToken,
  clearCsrfToken,
  resetUnauthorizedRedirectFlag
} from '@/lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [userProfile, setUserProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState('');

  const hydrateSession = useCallback(async () => {
    try {
      const data = await apiFetch('/auth/me', { skipAuthRedirect: true });
      if (data?.csrfToken) {
        setCsrfToken(data.csrfToken);
      }
      if (!data?.user) {
        setUserProfile(null);
        return null;
      }
      setUserProfile(data.user);
      setAuthError('');
      resetUnauthorizedRedirectFlag();
      return data.user;
    } catch (err) {
      setUserProfile(null);
      clearCsrfToken();
      if (err?.status === 403) {
        setAuthError(err.message || 'Account is disabled or inactive.');
      } else {
        setAuthError('');
      }
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      await hydrateSession();
      if (active) setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [hydrateSession]);

  const login = useCallback(async (identifier, password) => {
    setAuthError('');
    const loginRes = await apiFetch('/auth/login', {
      method: 'POST',
      skipAuthRedirect: true,
      skipRefresh: true,
      body: JSON.stringify({
        username: String(identifier || '').trim(),
        password: String(password || '')
      })
    });

    if (loginRes?.csrfToken) {
      setCsrfToken(loginRes.csrfToken);
    }

    // Confirm profile via /auth/me to verify HttpOnly cookie session end-to-end
    const meData = await apiFetch('/auth/me', {
      skipAuthRedirect: true,
      skipRefresh: true
    });
    const verifiedUser = meData?.user || loginRes?.user;
    if (!verifiedUser) {
      throw new Error('Authentication succeeded, but session verification failed.');
    }
    if (meData?.csrfToken) {
      setCsrfToken(meData.csrfToken);
    }
    setUserProfile(verifiedUser);
    resetUnauthorizedRedirectFlag();
    return verifiedUser;
  }, []);

  const register = useCallback(async ({ username, email, mobile_no, password, name }) => {
    setAuthError('');
    const data = await apiFetch('/auth/register', {
      method: 'POST',
      skipAuthRedirect: true,
      skipRefresh: true,
      body: JSON.stringify({
        username: String(username || '').trim(),
        email: String(email || '').trim(),
        mobile_no: String(mobile_no || '').trim(),
        password: String(password || ''),
        name: String(name || username || '').trim()
      })
    });

    if (data?.csrfToken) {
      setCsrfToken(data.csrfToken);
    }
    if (!data?.user) {
      throw new Error('Registration failed. Invalid response from server.');
    }
    setUserProfile(data.user);
    resetUnauthorizedRedirectFlag();
    return data.user;
  }, []);

  const logout = useCallback(async ({ revokeAll = false } = {}) => {
    try {
      await apiFetch('/auth/logout', {
        method: 'POST',
        skipAuthRedirect: true,
        skipRefresh: true,
        body: JSON.stringify({ revokeAll })
      }).catch(() => {});
    } finally {
      clearCsrfToken();
      setUserProfile(null);
      setAuthError('');
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    return hydrateSession();
  }, [hydrateSession]);

  const updateUserPassword = useCallback(async (currentPassword, newPassword) => {
    const data = await apiFetch('/auth/change-credentials', {
      method: 'PUT',
      skipAuthRedirect: true,
      body: JSON.stringify({ currentPassword, newPassword })
    });
    if (data?.csrfToken) {
      setCsrfToken(data.csrfToken);
    }
    if (data?.user) {
      setUserProfile(data.user);
    }
    return data;
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user: userProfile,
        userProfile,
        loading,
        authError,
        login,
        register,
        logout,
        refreshProfile,
        updateUserPassword
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside <AuthProvider>');
  }
  return ctx;
}
