'use client';

import { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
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
import { auth, isFirebaseClientConfigured, getFirebaseAuthInstance } from '@/lib/firebase';
import { apiFetch, resetUnauthorizedRedirectFlag } from '@/lib/api';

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

  const loadBackendProfile = useCallback(async () => {
    const data = await apiFetch('/auth/me', { skipAuthRedirect: true });
    if (!data?.user) {
      throw new Error('User profile is missing from Dossier database.');
    }
    return data.user;
  }, []);

  useEffect(() => {
    if (!isFirebaseClientConfigured() || !auth) {
      setLoading(false);
      return undefined;
    }

    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setFirebaseUser(null);
        setUserProfile(null);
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
        const profile = await loadBackendProfile();
        setUserProfile(profile);
        resetUnauthorizedRedirectFlag();
      } catch (err) {
        setUserProfile(null);
        setAuthError(err?.message || 'Failed to load user profile.');
        if (err?.status === 401 || err?.status === 403) {
          await signOut(auth).catch(() => {});
          setFirebaseUser(null);
        }
      } finally {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, [loadBackendProfile]);

  const loginWithEmail = useCallback(async (email, password) => {
    const fbAuth = getFirebaseAuthInstance();
    isAuthFlowInProgressRef.current = true;
    setAuthError('');
    try {
      const cred = await signInWithEmailAndPassword(fbAuth, email.trim(), password);
      const profile = await loadBackendProfile();
      setFirebaseUser(cred.user);
      setUserProfile(profile);
      resetUnauthorizedRedirectFlag();
      return profile;
    } catch (err) {
      if (fbAuth.currentUser && err?.status) {
        // Backend rejected profile/disabled account after Firebase login: sign out cleanly
        await signOut(fbAuth).catch(() => {});
        setFirebaseUser(null);
        setUserProfile(null);
      }
      const friendly = new Error(mapFirebaseAuthError(err));
      friendly.status = err?.status;
      throw friendly;
    } finally {
      isAuthFlowInProgressRef.current = false;
      setLoading(false);
    }
  }, [loadBackendProfile]);

  const registerWithEmail = useCallback(async ({ email, password, username, mobile_no, name }) => {
    const fbAuth = getFirebaseAuthInstance();
    isAuthFlowInProgressRef.current = true;
    setAuthError('');
    let createdCred = null;
    try {
      createdCred = await createUserWithEmailAndPassword(fbAuth, email.trim(), password);
      const data = await apiFetch('/auth/register', {
        method: 'POST',
        skipAuthRedirect: true,
        body: JSON.stringify({
          username: username.trim(),
          mobile_no: mobile_no.trim(),
          name: (name || username).trim(),
        }),
      });
      if (!data?.user) {
        throw new Error('Registration succeeded in auth, but profile creation failed.');
      }
      setFirebaseUser(createdCred.user);
      setUserProfile(data.user);
      resetUnauthorizedRedirectFlag();
      return data.user;
    } catch (err) {
      // Roll back client session if Firestore onboarding failed
      if (createdCred?.user) {
        await signOut(fbAuth).catch(() => {});
        setFirebaseUser(null);
        setUserProfile(null);
      }
      throw new Error(mapFirebaseAuthError(err));
    } finally {
      isAuthFlowInProgressRef.current = false;
      setLoading(false);
    }
  }, []);

  const logout = useCallback(async ({ revokeSessions = false } = {}) => {
    try {
      if (auth?.currentUser) {
        await apiFetch('/auth/logout', {
          method: 'POST',
          skipAuthRedirect: true,
          body: JSON.stringify({ revokeSessions }),
        }).catch(() => {});
        await signOut(auth);
      }
    } finally {
      setFirebaseUser(null);
      setUserProfile(null);
      setAuthError('');
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!auth?.currentUser) return null;
    const profile = await loadBackendProfile();
    setUserProfile(profile);
    return profile;
  }, [loadBackendProfile]);

  const sendPasswordReset = useCallback(async (email) => {
    const fbAuth = getFirebaseAuthInstance();
    try {
      await sendPasswordResetEmail(fbAuth, email.trim());
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  }, []);

  const updateUserPassword = useCallback(async (currentPassword, newPassword) => {
    const fbAuth = getFirebaseAuthInstance();
    const user = fbAuth.currentUser;
    if (!user || !user.email) {
      throw new Error('No authenticated user session found.');
    }
    try {
      if (currentPassword) {
        const credential = EmailAuthProvider.credential(user.email, currentPassword);
        await reauthenticateWithCredential(user, credential);
      }
      await updatePassword(user, newPassword);
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        userProfile,
        loading,
        authError,
        isConfigured: isFirebaseClientConfigured(),
        loginWithEmail,
        registerWithEmail,
        logout,
        refreshProfile,
        sendPasswordReset,
        updateUserPassword,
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
