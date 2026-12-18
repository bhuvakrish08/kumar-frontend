'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';

export default function ProtectedRoute({ children, allowedRoles = [] }) {
  const router = useRouter();
  const { userProfile, loading, authError } = useAuth();

  useEffect(() => {
    if (!loading && !userProfile && !authError) {
      router.replace('/');
    }
  }, [loading, userProfile, authError, router]);

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-[#F8FAFC]">
        <div className="text-center space-y-2.5">
          <div className="w-8 h-8 border-2 border-[#0F2A4A] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs font-medium text-[#475569]">Verifying Dossier session...</p>
        </div>
      </main>
    );
  }

  if (authError) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-[#F8FAFC] p-4">
        <div className="card max-w-md w-full p-6 text-center space-y-4">
          <h2 className="text-lg font-semibold text-[#0F172A]">Access Restricted</h2>
          <p className="text-sm text-[#DC2626]">{authError}</p>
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

  if (!userProfile) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-[#F8FAFC]">
        <div className="text-center space-y-2">
          <div className="w-7 h-7 border-2 border-[#0F2A4A] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs font-medium text-[#64748B]">Redirecting to Sign In...</p>
        </div>
      </main>
    );
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(userProfile.role)) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-[#F8FAFC] p-4">
        <div className="card max-w-md w-full p-6 text-center space-y-4">
          <h2 className="text-lg font-semibold text-[#0F172A]">Forbidden</h2>
          <p className="text-sm text-[#475569]">You do not have permission to view this page.</p>
          <button
            type="button"
            onClick={() => router.replace('/dashboard')}
            className="btn primary w-full"
          >
            Go to Dashboard
          </button>
        </div>
      </main>
    );
  }

  return children;
}
