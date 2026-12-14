'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';

export default function ProtectedRoute({ children, allowedRoles = [] }) {
  const router = useRouter();
  const { firebaseUser, userProfile, loading, authError } = useAuth();

  useEffect(() => {
    if (!loading && (!firebaseUser || !userProfile) && !authError) {
      router.replace('/');
    }
  }, [loading, firebaseUser, userProfile, authError, router]);

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center space-y-2">
          <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs font-medium text-slate-500">Verifying Dossier session...</p>
        </div>
      </main>
    );
  }

  if (authError) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <div className="card max-w-md w-full p-6 text-center space-y-4">
          <h2 className="text-lg font-bold text-slate-900">Access Restricted</h2>
          <p className="text-sm text-rose-600">{authError}</p>
          <button
            type="button"
            onClick={() => router.replace('/')}
            className="btn primary w-full"
          >
            Return to Sign In
          </button>
        </div>
      </main>
    );
  }

  if (!firebaseUser || !userProfile) {
    return null;
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(userProfile.role)) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <div className="card max-w-md w-full p-6 text-center space-y-4">
          <h2 className="text-lg font-bold text-slate-900">Forbidden</h2>
          <p className="text-sm text-slate-600">You do not have permission to view this page.</p>
          <button
            type="button"
            onClick={() => router.replace('/dashboard')}
            className="btn primary w-full"
          >
            Back to Dashboard
          </button>
        </div>
      </main>
    );
  }

  return children;
}
