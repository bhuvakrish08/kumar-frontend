'use client';

import { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { Modal } from './ui/Overlay';
import { FormField } from './ui/FormControls';
import { PrimaryButton, SecondaryButton } from './ui/Button';
import { CheckIcon } from './common/Icons';

export default function ForgotPasswordModal({ isOpen, onClose, onPasswordResetSuccess }) {
  const { sendPasswordReset } = useAuth();
  const [step, setStep] = useState('email');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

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
      setError(err.message || 'Failed to send password reset email.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      maxWidth="max-w-[400px]"
      title="Reset password"
      subtitle="Enter your email to receive a reset link"
    >
      <div className="p-5 space-y-4">
        {error && (
          <div className="p-3 rounded-[10px] bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] text-[12.5px] font-medium">
            {error}
          </div>
        )}

        {step === 'email' ? (
          <form onSubmit={handleSendResetEmail} className="space-y-4">
            <FormField label="Email Address" required>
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
                className="w-full h-11 px-3.5 bg-white border border-[#E2E8F0] rounded-[10px] text-[13.5px] text-[#0F172A] placeholder-[#94A3B8] focus:border-[#0F2A4A] focus:ring-2 focus:ring-[#0F2A4A]/10 focus:outline-none transition"
              />
            </FormField>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#F1F5F9]">
              <SecondaryButton onClick={handleClose} disabled={loading}>
                Cancel
              </SecondaryButton>
              <PrimaryButton type="submit" loading={loading}>
                Send Reset Link
              </PrimaryButton>
            </div>
          </form>
        ) : (
          <div className="space-y-4">
            <div className="p-3.5 rounded-xl bg-[#F1F5F9] border border-[#E2E8F0] text-[#0F172A] text-[13px] flex items-start gap-2.5">
              <CheckIcon className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                If an account exists for <strong>{email.trim()}</strong>, Firebase Authentication has sent a password reset link.
              </span>
            </div>
            <div className="flex justify-end">
              <PrimaryButton
                onClick={() => {
                  if (onPasswordResetSuccess) onPasswordResetSuccess();
                  handleClose();
                }}
              >
                Back to Sign In
              </PrimaryButton>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
