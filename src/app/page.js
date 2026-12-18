'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import ForgotPasswordModal from '@/components/ForgotPasswordModal';
import { EyeIcon, EyeOffIcon, CheckIcon } from '@/components/common/Icons';

const INPUT_CLASS =
  'w-full h-11 rounded-[10px] border border-[#E2E8F0] bg-white px-3.5 text-[14px] text-[#0F172A] placeholder-[#94A3B8] focus:border-[#0F2A4A] focus:ring-2 focus:ring-[#0F2A4A]/15 focus:outline-none transition disabled:bg-[#F8FAFC] disabled:text-[#94A3B8]';

export default function LoginPage() {
  const router = useRouter();
  const { userProfile, loading: authLoading, login, register } = useAuth();

  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');

  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isForgotPasswordOpen, setIsForgotPasswordOpen] = useState(false);

  useEffect(() => {
    router.prefetch('/dashboard');
    if (!authLoading && userProfile) {
      router.replace('/dashboard');
    }
  }, [authLoading, userProfile, router]);

  function switchMode(newMode) {
    setMode(newMode);
    setError('');
  }

  async function handleLogin(e) {
    e.preventDefault();
    if (loading) return;

    const cleanEmail = username.trim();
    if (!cleanEmail || !password) {
      setError('Please enter your email address and password.');
      return;
    }

    setLoading(true);
    setError('');
    let isNavigating = false;

    try {
      const profile = await login(cleanEmail, password);
      if (!profile) {
        throw new Error('Unable to load user profile from server.');
      }

      isNavigating = true;
      router.replace('/dashboard');
    } catch (err) {
      setError(err?.message || 'Invalid email or password. Please try again.');
    } finally {
      if (!isNavigating) {
        setLoading(false);
      }
    }
  }

  async function handleRegister(e) {
    e.preventDefault();
    if (loading) return;

    if (!fullName.trim()) {
      setError('Please enter your full name.');
      return;
    }
    if (!email.trim()) {
      setError('Please enter your email address.');
      return;
    }
    if (!password || password.length < 10) {
      setError('Password must be at least 10 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    setError('');
    let isNavigating = false;

    try {
      const profile = await register({
        email: email.trim(),
        password,
        full_name: fullName.trim(),
        name: fullName.trim()
      });

      if (!profile) {
        throw new Error('Registration failed. Invalid response from server.');
      }

      isNavigating = true;
      router.replace('/dashboard');
    } catch (err) {
      console.error('Registration error:', err);
      setError(err?.message || 'Registration failed. Please check your details and try again.');
    } finally {
      if (!isNavigating) {
        setLoading(false);
      }
    }
  }

  return (
    <main className="min-h-[100dvh] w-full bg-[#F8FAFC] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-[400px] bg-white rounded-2xl border border-[#E2E8F0] p-6 sm:p-8 shadow-xs">
        {/* Minimal Brand Header */}
        <div className="text-center mb-6">
          <div className="w-10 h-10 rounded-xl bg-[#0F2A4A] text-white flex items-center justify-center font-bold text-[16px] mx-auto mb-3">
            D
          </div>
          <h1 className="text-[20px] font-semibold text-[#0F172A] tracking-[-0.02em]">
            Dossier
          </h1>
          <p className="text-[13px] text-[#64748B] mt-1">
            {mode === 'login' ? 'Sign in to your account' : 'Create a new account'}
          </p>
        </div>

        {/* Simple Tab Bar */}
        <div className="grid grid-cols-2 border-b border-[#E2E8F0] mb-5">
          <button
            type="button"
            onClick={() => switchMode('login')}
            className={`pb-2.5 text-[13.5px] font-medium border-b-2 transition-colors ${
              mode === 'login'
                ? 'border-[#0F2A4A] text-[#0F2A4A] font-semibold'
                : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => switchMode('register')}
            className={`pb-2.5 text-[13.5px] font-medium border-b-2 transition-colors ${
              mode === 'register'
                ? 'border-[#0F2A4A] text-[#0F2A4A] font-semibold'
                : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            Register
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-[10px] bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] text-[12.5px] font-medium">
            {error}
          </div>
        )}

        {successMsg && (
          <div className="mb-4 p-3 rounded-[10px] bg-[#F3F4F6] border border-[#D1D5DB] text-[#111111] text-[12.5px] font-medium flex items-center gap-2">
            <CheckIcon className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {mode === 'login' ? (
          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-[12px] font-medium text-[#52525B]">
                Email Address
              </label>
              <input
                type="email"
                name="email"
                autoComplete="email"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  if (error) setError('');
                }}
                placeholder="you@example.com"
                required
                autoFocus
                disabled={loading}
                className={INPUT_CLASS}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-[12px] font-medium text-[#52525B]">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => setIsForgotPasswordOpen(true)}
                  className="text-[12px] font-medium text-[#0F2A4A] hover:underline"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative flex items-center">
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="Enter your password"
                  required
                  disabled={loading}
                  className={`${INPUT_CLASS} pr-10`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  disabled={loading}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 p-1.5 rounded-lg text-[#9CA3AF] hover:text-[#111111] transition-colors"
                >
                  {showPassword ? <EyeOffIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-11 rounded-[10px] bg-[#0F2A4A] hover:bg-[#0A1E36] disabled:bg-[#E2E8F0] text-white disabled:text-[#94A3B8] font-medium text-[14px] flex items-center justify-center gap-2 transition-colors"
            >
              {loading && (
                <span className="w-4 h-4 rounded-full border-2 border-white/40 border-t-white animate-spin" />
              )}
              <span>{loading ? 'Signing in...' : 'Sign In'}</span>
            </button>

            <div className="pt-4 border-t border-[#F1F5F9] text-center">
              <span className="text-[12.5px] text-[#64748B]">Don&apos;t have an account? </span>
              <button
                type="button"
                onClick={() => switchMode('register')}
                className="text-[12.5px] font-semibold text-[#0F2A4A] hover:underline"
              >
                Create account
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleRegister} className="space-y-3.5">
            <div className="space-y-1.5">
              <label className="block text-[12px] font-medium text-[#52525B]">
                Full Name <span className="text-[#DC2626]">*</span>
              </label>
              <input
                type="text"
                name="full_name"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  if (error) setError('');
                }}
                placeholder="John Adams"
                required
                autoFocus
                disabled={loading}
                className={INPUT_CLASS}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-[12px] font-medium text-[#52525B]">
                Email Address <span className="text-[#DC2626]">*</span>
              </label>
              <input
                type="email"
                name="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError('');
                }}
                placeholder="you@example.com"
                required
                disabled={loading}
                className={INPUT_CLASS}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-[12px] font-medium text-[#52525B]">
                Password <span className="text-[#DC2626]">*</span>
              </label>
              <div className="relative flex items-center">
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="Minimum 10 characters"
                  required
                  disabled={loading}
                  className={`${INPUT_CLASS} pr-10`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  disabled={loading}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 p-1.5 rounded-lg text-[#9CA3AF] hover:text-[#111111] transition-colors"
                >
                  {showPassword ? <EyeOffIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
                </button>
              </div>
              {password && password.length < 10 && (
                <p className="text-[11.5px] text-[#6B7280]">
                  At least 10 characters required ({password.length}/10).
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="block text-[12px] font-medium text-[#52525B]">
                Confirm Password <span className="text-[#DC2626]">*</span>
              </label>
              <div className="relative flex items-center">
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  name="confirm_password"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="Re-enter your password"
                  required
                  disabled={loading}
                  className={`${INPUT_CLASS} pr-10`}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  disabled={loading}
                  aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                  className="absolute right-2.5 p-1.5 rounded-lg text-[#9CA3AF] hover:text-[#111111] transition-colors"
                >
                  {showConfirmPassword ? <EyeOffIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
                </button>
              </div>
              {confirmPassword && password !== confirmPassword && (
                <p className="text-[11.5px] text-[#DC2626]">Passwords do not match.</p>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-11 rounded-[10px] bg-[#0F2A4A] hover:bg-[#0A1E36] disabled:bg-[#E2E8F0] text-white disabled:text-[#94A3B8] font-medium text-[14px] flex items-center justify-center gap-2 transition-colors mt-1"
            >
              {loading && (
                <span className="w-4 h-4 rounded-full border-2 border-white/40 border-t-white animate-spin" />
              )}
              <span>{loading ? 'Creating account...' : 'Create Account'}</span>
            </button>

            <div className="pt-4 border-t border-[#F1F5F9] text-center">
              <span className="text-[12.5px] text-[#64748B]">Already have an account? </span>
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="text-[12.5px] font-semibold text-[#0F2A4A] hover:underline"
              >
                Sign In
              </button>
            </div>
          </form>
        )}
      </div>

      <ForgotPasswordModal
        isOpen={isForgotPasswordOpen}
        onClose={() => setIsForgotPasswordOpen(false)}
        onPasswordResetSuccess={() => {
          setSuccessMsg('Password reset email sent. Check your inbox and sign in with your new password.');
        }}
      />
    </main>
  );
}
