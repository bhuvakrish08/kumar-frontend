'use client';

import { useState, useEffect, useRef } from 'react';
import { apiFetch } from '@/lib/api';
import { getBrowserTimeZone } from '@/lib/formatters';
import PersonAvatar from '../people/PersonAvatar';
import { PageHeader, StatusBadge } from '../ui/Surface';
import { FormField } from '../ui/FormControls';
import { PrimaryButton } from '../ui/Button';
import { MailIcon, PhoneIcon, GlobeIcon, LogOutIcon, CheckIcon, UserIcon } from '../common/Icons';

const COMMON_TIMEZONES = [
  'UTC',
  'Asia/Kolkata',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Berlin',
  'Asia/Dubai',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Australia/Sydney'
];

const FIELD_INPUT_CLASS =
  'w-full h-11 px-3.5 bg-white border border-[#E2E8F0] rounded-[10px] text-[13.5px] text-[#0F172A] placeholder-[#94A3B8] focus:border-[#0F2A4A] focus:ring-2 focus:ring-[#0F2A4A]/15 focus:outline-none transition';

export default function ProfileModule({
  user = null,
  onUserUpdated = null,
  onBackToChats = null,
  onLogout,
  className = ''
}) {
  const browserTz = getBrowserTimeZone();
  const saveTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, []);

  const [fullName, setFullName] = useState(user?.full_name || user?.name || '');
  const [username, setUsername] = useState(user?.username || '');
  const [timezone, setTimezone] = useState(user?.timezone || browserTz || 'UTC');
  const [phoneRegion, setPhoneRegion] = useState(user?.phone_region || 'US');
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (user) {
      setFullName(user.full_name || user.name || '');
      setUsername(user.username || '');
      setTimezone(user.timezone || browserTz || 'UTC');
      setPhoneRegion(user.phone_region || 'US');
    }
  }, [user, browserTz]);

  const timezoneOptions = COMMON_TIMEZONES.includes(timezone)
    ? COMMON_TIMEZONES
    : [timezone, ...COMMON_TIMEZONES];

  const displayName = fullName || user?.full_name || user?.username || 'User';

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSaveMessage('');
    setErrorMessage('');

    try {
      const cleanRegion = String(phoneRegion || 'US').trim().toUpperCase().slice(0, 2);
      const res = await apiFetch('/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          full_name: fullName.trim(),
          username: username.trim(),
          timezone: timezone || 'UTC',
          phone_region: cleanRegion
        })
      });

      const updatedUser = res?.user || {
        ...user,
        full_name: fullName.trim(),
        username: username.trim(),
        timezone: timezone || 'UTC',
        phone_region: cleanRegion
      };

      setSaveMessage('Preferences updated.');
      if (onUserUpdated) {
        await onUserUpdated(updatedUser);
      }
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        saveTimerRef.current = null;
        setSaveMessage('');
      }, 2500);
    } catch (err) {
      setErrorMessage(err.message || 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={`flex flex-col h-full bg-[#F8FAFC] w-full ${className}`}>
      <PageHeader
        title="Account & Profile"
        subtitle="Manage your identity and Dossier assistant preferences"
        leading={
          onBackToChats ? (
            <button
              type="button"
              onClick={onBackToChats}
              className="md:hidden w-7 h-7 rounded-lg bg-[#0F2A4A] text-white flex items-center justify-center font-bold text-xs shrink-0"
              title="Back to Recent Chats"
            >
              D
            </button>
          ) : null
        }
        actions={
          <StatusBadge tone="accent">
            {user?.role ? String(user.role).toUpperCase() : 'USER'}
          </StatusBadge>
        }
      />

      <div className="flex-1 w-full overflow-y-auto scrollbar-thin">
        <div className="w-full max-w-[1140px] mx-auto p-4 sm:p-6 lg:px-8 pb-20 md:pb-10 space-y-6">
          {/* Account Profile Card */}
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 sm:p-6 shadow-2xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <PersonAvatar name={displayName} size="xl" />
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-[18px] font-semibold text-[#0F172A] tracking-[-0.01em] truncate">
                    {displayName}
                  </h3>
                  <StatusBadge tone="neutral">
                    {user?.role ? String(user.role).toUpperCase() : 'MEMBER'}
                  </StatusBadge>
                </div>
                <p className="text-[13px] text-[#475569] truncate mt-0.5">
                  @{username || user?.username || 'user'} · {user?.email || 'No email'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onLogout}
              className="sm:w-auto w-full h-10 px-4 rounded-[10px] border border-[#FECACA] bg-white hover:bg-[#FEF2F2] text-[#DC2626] font-medium text-[13px] flex items-center justify-center gap-2 transition-colors shrink-0"
            >
              <LogOutIcon className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>

          {/* Profile & Timezone Preferences */}
          <form
            onSubmit={handleSaveProfile}
            className="bg-white rounded-2xl border border-[#E2E8F0] p-5 sm:p-6 shadow-2xs space-y-5"
          >
            <div className="flex items-center justify-between gap-3 flex-wrap border-b border-[#F1F5F9] pb-4">
              <div>
                <h4 className="text-[15px] font-semibold text-[#0F172A]">
                  Profile &amp; Timezone Preferences
                </h4>
                <p className="text-[12.5px] text-[#475569] mt-0.5">
                  Used by Global Dossier when resolving dates and scheduling reminders.
                </p>
              </div>

              {saveMessage && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#ECFDF5] border border-[#BBF7D0] text-[12px] font-medium text-[#15803D]">
                  <CheckIcon className="w-3.5 h-3.5 text-[#16A36A]" />
                  <span>{saveMessage}</span>
                </span>
              )}
            </div>

            {errorMessage && (
              <div className="p-3 rounded-[10px] bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] text-[12.5px] font-medium">
                {errorMessage}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField label="Full Name">
                <div className="relative flex items-center">
                  <UserIcon className="w-4 h-4 text-[#94A3B8] absolute left-3.5 pointer-events-none" />
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className={`${FIELD_INPUT_CLASS} pl-10`}
                  />
                </div>
              </FormField>

              <FormField label="Username">
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className={FIELD_INPUT_CLASS}
                />
              </FormField>

              <FormField label="Email Address">
                <div className="h-11 px-3.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-[10px] flex items-center gap-2.5 text-[13.5px] text-[#475569]">
                  <MailIcon className="w-4 h-4 text-[#94A3B8] shrink-0" />
                  <span className="truncate">{user?.email || 'None configured'}</span>
                </div>
              </FormField>

              <FormField label="Phone Region" hint="2-letter ISO code (e.g. US, IN, GB)">
                <div className="relative flex items-center">
                  <PhoneIcon className="w-4 h-4 text-[#94A3B8] absolute left-3.5 pointer-events-none" />
                  <input
                    type="text"
                    maxLength={2}
                    value={phoneRegion}
                    onChange={(e) => setPhoneRegion(e.target.value.toUpperCase())}
                    className={`${FIELD_INPUT_CLASS} pl-10 uppercase font-medium`}
                  />
                </div>
              </FormField>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <label className="flex items-center gap-1.5 text-[12px] font-medium text-[#475569]">
                  <GlobeIcon className="w-3.5 h-3.5 text-[#94A3B8]" />
                  <span>Assistant &amp; Task Timezone</span>
                </label>
                <button
                  type="button"
                  onClick={() => setTimezone(browserTz)}
                  className="text-[12px] font-medium text-[#0F2A4A] hover:text-[#0A1E36] transition-colors"
                >
                  Use Browser ({browserTz})
                </button>
              </div>
              <select
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className={FIELD_INPUT_CLASS}
              >
                {timezoneOptions.map((tz) => (
                  <option key={tz} value={tz}>{tz}</option>
                ))}
              </select>
            </div>

            <div className="flex justify-end pt-3 border-t border-[#F1F5F9]">
              <PrimaryButton type="submit" loading={saving} className="h-10 px-5">
                Save Preferences
              </PrimaryButton>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
