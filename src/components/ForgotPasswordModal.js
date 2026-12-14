'use client';

import { useState } from 'react';
import { useAuth } from '@/context/AuthContext';

export default function ForgotPasswordModal({ isOpen, onClose, onPasswordResetSuccess }) {
  const { sendPasswordReset } = useAuth();
  const [step, setStep] = useState('email'); // 'email' | 'sent'
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  function handleClose() {
    setStep('email');
    setEmail('');
    setError('');
    onClose();
  }

  async function handleSendResetEmail(e) {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError('Please enter your registered email address.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      await sendPasswordReset(cleanEmail);
      setStep('sent');
    } catch (err) {
      console.error('Password reset error:', err);
      setError(err.message || 'Failed to send password reset email.');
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

        {step === 'email' ? (
          <form onSubmit={handleSendResetEmail} className="grid" style={{ gap: '14px' }}>
            <p className="subtle" style={{ margin: 0, fontSize: '0.88rem' }}>
              Enter your registered email address and Firebase Authentication will send a password reset link.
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
                {loading ? 'Sending...' : 'Send Reset Link'}
              </button>
            </div>
          </form>
        ) : (
          <div className="grid" style={{ gap: '14px' }}>
            <p style={{ margin: 0, fontSize: '0.92rem', color: '#15803d', fontWeight: 600 }}>
              If an account exists for {email.trim()}, a password reset link has been sent. Please check your inbox.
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
