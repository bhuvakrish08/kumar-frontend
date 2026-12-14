'use client';

import { useState } from 'react';
import PersonAvatar from '../people/PersonAvatar';
import ChangeCredentialsModal from '../ChangeCredentialsModal';
import { UserIcon, PhoneIcon, MailIcon, ClockIcon, LogOutIcon, EditIcon } from '../common/Icons';

export default function ProfileModule({
  user = null,
  onLogout,
  className = ''
}) {
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);

  const displayName = user?.full_name || user?.name || user?.username || 'Executive User';

  return (
    <div className={`flex flex-col h-full bg-white w-full ${className}`}>
      {/* Top Header (Aligned at h-16) */}
      <div className="h-16 px-4 sm:px-6 border-b border-slate-200/80 flex items-center justify-between shrink-0">
        <h3 className="text-sm font-bold text-slate-900">Account & Profile</h3>
        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200/70">
          Executive Tier
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-4 sm:p-6 pb-20 md:pb-6 max-w-xl mx-auto w-full">
        {/* User Header */}
        <div className="flex items-center space-x-4 pb-6 border-b border-slate-100">
          <PersonAvatar name={displayName} size="xl" />
          <div>
            <h3 className="text-lg font-bold text-slate-900">{displayName}</h3>
            <p className="text-xs text-slate-500">@{user?.username || 'user'}</p>
            <span className="inline-block mt-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
              Dossier Executive PRM
            </span>
          </div>
        </div>

        {/* Account Settings List */}
        <div className="py-6 space-y-4 flex-1">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Account & Device Preferences
          </h4>

          <div className="space-y-2.5 text-xs">
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 flex items-center justify-between">
              <div className="flex items-center space-x-2.5 text-slate-700">
                <MailIcon className="w-4 h-4 text-slate-400" />
                <span>Email Address</span>
              </div>
              <span className="font-semibold text-slate-900">{user?.email || 'None configured'}</span>
            </div>

            <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 flex items-center justify-between">
              <div className="flex items-center space-x-2.5 text-slate-700">
                <PhoneIcon className="w-4 h-4 text-slate-400" />
                <span>Default Phone Region</span>
              </div>
              <span className="font-semibold text-slate-900">{user?.phone_region || 'US (+1)'}</span>
            </div>

            <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 flex items-center justify-between">
              <div className="flex items-center space-x-2.5 text-slate-700">
                <ClockIcon className="w-4 h-4 text-slate-400" />
                <span>Local System Timezone</span>
              </div>
              <span className="font-semibold text-slate-900">
                {Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'}
              </span>
            </div>
          </div>

          {/* Security & Password */}
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 pt-4">
            Security & Access
          </h4>

          <div className="space-y-2">
            <button
              type="button"
              onClick={() => setIsPasswordModalOpen(true)}
              className="w-full p-3 rounded-xl border border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/50 flex items-center justify-between text-xs text-slate-800 transition"
            >
              <div className="flex items-center space-x-2.5">
                <EditIcon className="w-4 h-4 text-slate-500" />
                <span className="font-semibold">Change Password</span>
              </div>
              <span className="text-[11px] text-slate-400">JWT &amp; Bcrypt Protected</span>
            </button>
          </div>
        </div>

        {/* Sign Out Button */}
        <div className="pt-4 border-t border-slate-100">
          <button
            type="button"
            onClick={onLogout}
            className="w-full py-2.5 px-4 rounded-xl border border-rose-200 hover:bg-rose-50 text-rose-600 font-bold text-xs flex items-center justify-center space-x-2 transition"
          >
            <LogOutIcon className="w-4 h-4" />
            <span>Sign Out of Dossier</span>
          </button>
        </div>
      </div>

      {/* Change Password Modal */}
      {isPasswordModalOpen && (
        <ChangeCredentialsModal
          isOpen={isPasswordModalOpen}
          onClose={() => setIsPasswordModalOpen(false)}
        />
      )}
    </div>
  );
}
