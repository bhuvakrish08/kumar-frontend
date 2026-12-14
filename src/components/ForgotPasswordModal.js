'use client';

import { useState } from 'react';
import { apiFetch } from '@/lib/api';

export default function ForgotPasswordModal({ isOpen, onClose, onPasswordResetSuccess }) {
  const [step, setStep] = useState('email'); // 'email' | 'otp' | 'password' | 'success'
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');

  if (!isOpen) return null;

  function handleClose() {
    setStep('email');
    setEmail('');
    setOtp('');
    setNewPassword('');
    setConfirmPassword('');
    setError('');
    setInfoMessage('');
    onClose();
  }

  async function handleSendOtp(e) {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError('Please enter your registered email address.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const res = await apiFetch('/auth/forgot-password', {
        method: 'POST',
        skipAuthRedirect: true,
        body: JSON.stringify({ email: cleanEmail })
      });
      setInfoMessage(res?.message || 'If an active account matches this email, a verification code has been sent.');
      setStep('otp');
    } catch (err) {
      setError(err.message || 'Failed to request password reset.');
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e) {
    e.preventDefault();
    const cleanOtp = otp.trim();
    if (!cleanOtp) {
      setError('Please enter the 6-digit verification code.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      await apiFetch('/auth/verify-otp', {
        method: 'POST',
        skipAuthRedirect: true,
        body: JSON.stringify({ email: email.trim(), otp: cleanOtp })
      });
      setStep('password');
    } catch (err) {
      setError(err.message || 'Invalid or expired verification code.');
    } finally {
      setLoading(false);
    }
  }

  async function handleResetPassword(e) {
    e.preventDefault();
    const trimmedNew = newPassword.trim();
    if (!trimmedNew || trimmedNew.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (trimmedNew !== confirmPassword.trim()) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      await apiFetch('/auth/reset-password', {
        method: 'POST',
        skipAuthRedirect: true,
        body: JSON.stringify({
          email: email.trim(),
          otp: otp.trim(),
          newPassword: trimmedNew
        })
      });
      setStep('success');
    } catch (err) {
      setError(err.message || 'Failed to reset password.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.5)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 9999,
        padding: '16px',
      }}
      onClick={handleClose}
    >
      <div
        className="card"
        style={{ maxWidth: '420px', width: '100%', padding: '24px' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
          <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 700 }}>Reset Password</h3>
          <button
            type="button"
            onClick={handleClose}
            style={{ background: 'none', border: 'none', fontSize: '1.2rem', cursor: 'pointer', color: '#64748b' }}
          >
            ✕
          </button>
        </div>

        {error && (
          <div className="error" style={{ marginBottom: '12px' }}>
            {error}
          </div>
        )}

        {step === 'email' && (
          <form onSubmit={handleSendOtp} className="grid" style={{ gap: '14px' }}>
            <p className="subtle" style={{ margin: 0, fontSize: '0.88rem' }}>
              Enter your registered email address to receive a single-use 6-digit verification code.
            </p>
            <div className="field">
              <label>Email Address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError('');
                }}
                placeholder="you@example.com"
                required
                autoFocus
                disabled={loading}
              />
            </div>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
              <button type="button" className="btn" onClick={handleClose} disabled={loading}>
                Cancel
              </button>
              <button type="submit" className="btn primary" disabled={loading}>
                {loading ? 'Sending...' : 'Send Reset OTP'}
              </button>
            </div>
          </form>
        )}

        {step === 'otp' && (
          <form onSubmit={handleVerifyOtp} className="grid" style={{ gap: '14px' }}>
            <p className="subtle" style={{ margin: 0, fontSize: '0.88rem' }}>
              {infoMessage || 'Enter the 6-digit verification code sent to your email.'}
            </p>
            <div className="field">
              <label>6-Digit Verification Code</label>
              <input
                type="text"
                inputMode="numeric"
                value={otp}
                onChange={(e) => {
                  setOtp(e.target.value);
                  if (error) setError('');
                }}
                placeholder="123456"
                required
                autoFocus
                disabled={loading}
              />
            </div>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'space-between' }}>
              <button type="button" className="btn" onClick={() => setStep('email')} disabled={loading}>
                Back
              </button>
              <button type="submit" className="btn primary" disabled={loading}>
                {loading ? 'Verifying...' : 'Verify OTP'}
              </button>
            </div>
          </form>
        )}

        {step === 'password' && (
          <form onSubmit={handleResetPassword} className="grid" style={{ gap: '14px' }}>
            <div className="field">
              <label>New Password</label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Minimum 8 characters"
                required
                autoFocus
                disabled={loading}
              />
            </div>
            <div className="field">
              <label>Confirm New Password</label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Re-enter new password"
                required
                disabled={loading}
              />
            </div>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
              <button type="button" className="btn" onClick={handleClose} disabled={loading}>
                Cancel
              </button>
              <button type="submit" className="btn primary" disabled={loading}>
                {loading ? 'Updating...' : 'Reset Password'}
              </button>
            </div>
          </form>
        )}

        {step === 'success' && (
          <div className="grid" style={{ gap: '14px' }}>
            <p style={{ margin: 0, fontSize: '0.92rem', color: '#15803d', fontWeight: 600 }}>
              Your password has been reset successfully. You may now sign in with your new password.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn primary"
                onClick={() => {
                  if (onPasswordResetSuccess) onPasswordResetSuccess();
                  handleClose();
                }}
              >
                Back to Sign In
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
