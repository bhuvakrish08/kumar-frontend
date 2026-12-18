'use client';

import { createContext, useContext, useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
  signOut
} from 'firebase/auth';
import {
  auth,
  isFirebaseClientConfigured,
  getFirebaseAuthInstance,
  getFirebaseConfigErrorMessage,
  ensureAuthPersistenceReady
} from '@/lib/firebase';
import { apiFetch, resetUnauthorizedRedirectFlag, resetSignedUrlCache } from '@/lib/api';
import { getBrowserTimeZone } from '@/lib/formatters';

const AuthContext = createContext(null);

export function mapFirebaseAuthError(err) {
  const code = String(err?.code || '');
  switch (code) {
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/user-disabled':
      return 'Your account has been disabled. Please contact your administrator.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Incorrect email or password. Please try again.';
    case 'auth/too-many-requests':
      return 'Too many failed attempts. Please wait a few minutes and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email address already exists.';
    case 'auth/weak-password':
      return 'Password is too weak. Please use at least 10 characters.';
    case 'auth/requires-recent-login':
      return 'For your security, please enter your current password to confirm this change.';
    case 'auth/network-request-failed':
      return 'Network error communicating with authentication service. Please try again.';
    default:
      return err?.message || 'Authentication failed. Please try again.';
  }
}

export function AuthProvider({ children }) {
  const [firebaseUser, setFirebaseUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState('');

  const isAuthFlowInProgressRef = useRef(false);

  const loadBackendProfile = useCallback(async (explicitIdToken = null) => {
    const headers = explicitIdToken ? { Authorization: `Bearer ${explicitIdToken}` } : {};
    const data = await apiFetch('/auth/me', {
      skipAuthRedirect: true,
      headers
    });
    if (!data?.user) {
      const missingErr = new Error('User profile is missing from Dossier database.');
      missingErr.status = 404;
      throw missingErr;
    }
    if (data.user.isActive === false) {
      const disabledErr = new Error('Account is disabled or inactive.');
      disabledErr.status = 403;
      throw disabledErr;
    }
    return data.user;
  }, []);

  useEffect(() => {
    if (!isFirebaseClientConfigured() || !auth) {
      setAuthError(getFirebaseConfigErrorMessage());
      setLoading(false);
      return undefined;
    }

    let isMounted = true;
    let unsubscribe = () => {};

    ensureAuthPersistenceReady().then(() => {
      if (!isMounted) return;
      unsubscribe = onAuthStateChanged(
        auth,
        async (fbUser) => {
          if (!isMounted) return;
          if (!fbUser) {
            setFirebaseUser(null);
            setUserProfile(null);
            resetSignedUrlCache();
            setLoading(false);
            return;
          }

          setFirebaseUser(fbUser);
          if (isAuthFlowInProgressRef.current) {
            return;
          }

          setLoading(true);
          setAuthError('');
          try {
            const idToken = await fbUser.getIdToken();
            const profile = await loadBackendProfile(idToken);
            if (!isMounted) return;
            setUserProfile(profile);
            resetUnauthorizedRedirectFlag();
          } catch (err) {
            if (!isMounted) return;
            setUserProfile(null);
            setAuthError(err?.message || 'Failed to load user profile.');
            if (err?.status === 401 || err?.status === 403 || err?.status === 404) {
              await signOut(auth).catch(() => {});
              if (isMounted) setFirebaseUser(null);
            }
          } finally {
            if (isMounted) setLoading(false);
          }
        },
        (fbErr) => {
          if (!isMounted) return;
          setAuthError(mapFirebaseAuthError(fbErr));
          setLoading(false);
        }
      );
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [loadBackendProfile]);

  const login = useCallback(async (email, password) => {
    const fbAuth = getFirebaseAuthInstance();
    isAuthFlowInProgressRef.current = true;
    setAuthError('');
    try {
      await ensureAuthPersistenceReady();
      const cred = await signInWithEmailAndPassword(fbAuth, String(email || '').trim(), String(password || ''));
      const idToken = await cred.user.getIdToken();
      const profile = await loadBackendProfile(idToken);
      setFirebaseUser(cred.user);
      setUserProfile(profile);
      resetUnauthorizedRedirectFlag();
      return profile;
    } catch (err) {
      if (fbAuth.currentUser && err?.status) {
        await signOut(fbAuth).catch(() => {});
        setFirebaseUser(null);
        setUserProfile(null);
      }
      const friendly = new Error(mapFirebaseAuthError(err));
      friendly.status = err?.status || null;
      throw friendly;
    } finally {
      setLoading(false);
      isAuthFlowInProgressRef.current = false;
    }
  }, [loadBackendProfile]);

  const register = useCallback(async ({ username, email, mobile_no, password, name, full_name, phone_region, timezone }) => {
    const fbAuth = getFirebaseAuthInstance();
    isAuthFlowInProgressRef.current = true;
    setAuthError('');
    let createdFirebaseUser = null;
    try {
      await ensureAuthPersistenceReady();
      const cred = await createUserWithEmailAndPassword(fbAuth, String(email || '').trim(), String(password || ''));
      createdFirebaseUser = cred.user;
      const idToken = await cred.user.getIdToken();
      const resolvedTimezone = timezone || getBrowserTimeZone();
      const displayName = String(full_name || name || username || '').trim();

      const regData = await apiFetch('/auth/register', {
        method: 'POST',
        skipAuthRedirect: true,
        headers: { Authorization: `Bearer ${idToken}` },
        body: JSON.stringify({
          username: String(username || '').trim(),
          name: displayName,
          full_name: displayName,
          mobile_no: String(mobile_no || '').trim(),
          phone_region: phone_region || null,
          timezone: resolvedTimezone
        })
      });

      const profile = regData?.user || (await loadBackendProfile(idToken));
      setFirebaseUser(cred.user);
      setUserProfile(profile);
      resetUnauthorizedRedirectFlag();
      return profile;
    } catch (err) {
      if (createdFirebaseUser && err?.status) {
        await createdFirebaseUser.delete().catch(() => signOut(fbAuth).catch(() => {}));
        setFirebaseUser(null);
        setUserProfile(null);
      }
      const friendly = new Error(mapFirebaseAuthError(err));
      friendly.status = err?.status || null;
      throw friendly;
    } finally {
      setLoading(false);
      isAuthFlowInProgressRef.current = false;
    }
  }, [loadBackendProfile]);

  const logout = useCallback(async () => {
    isAuthFlowInProgressRef.current = true;
    try {
      if (isFirebaseClientConfigured()) {
        const fbAuth = auth || getFirebaseAuthInstance();
        if (fbAuth) {
          await signOut(fbAuth);
        }
      }
    } catch (err) {
      console.warn('Sign out warning:', err?.message || err);
    } finally {
      resetSignedUrlCache();
      resetUnauthorizedRedirectFlag();
      setFirebaseUser(null);
      setUserProfile(null);
      setAuthError('');
      setLoading(false);
      isAuthFlowInProgressRef.current = false;
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!auth?.currentUser) return null;
    const idToken = await auth.currentUser.getIdToken(true);
    const profile = await loadBackendProfile(idToken);
    setUserProfile(profile);
    return profile;
  }, [loadBackendProfile]);

  const sendPasswordReset = useCallback(async (email) => {
    const fbAuth = getFirebaseAuthInstance();
    try {
      await sendPasswordResetEmail(fbAuth, String(email || '').trim());
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  }, []);

  const updateUserPassword = useCallback(async (currentPassword, newPassword) => {
    const fbAuth = getFirebaseAuthInstance();
    const currentUser = fbAuth.currentUser;
    if (!currentUser || !currentUser.email) {
      throw new Error('Active authenticated session is required to update password.');
    }
    try {
      const credential = EmailAuthProvider.credential(currentUser.email, String(currentPassword || ''));
      await reauthenticateWithCredential(currentUser, credential);
      await updatePassword(currentUser, String(newPassword || '').trim());

      const freshToken = await currentUser.getIdToken(true);
      await apiFetch('/auth/change-credentials', {
        method: 'PUT',
        skipAuthRedirect: true,
        headers: { Authorization: `Bearer ${freshToken}` },
        body: JSON.stringify({})
      }).catch(() => {});
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  }, []);

  const contextValue = useMemo(
    () => ({
      firebaseUser,
      user: userProfile,
      userProfile,
      isAuthenticated: Boolean(firebaseUser && userProfile),
      loading,
      authError,
      login,
      loginWithEmail: login,
      register,
      logout,
      refreshProfile,
      sendPasswordReset,
      updateUserPassword
    }),
    [firebaseUser, userProfile, loading, authError, login, register, logout, refreshProfile, sendPasswordReset, updateUserPassword]
  );

  return (
    <AuthContext.Provider value={contextValue}>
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
