'use client';

import PersonAvatar from '../people/PersonAvatar';
import ActionStrip from './ActionStrip';
import { ArrowLeftIcon, InfoIcon, SparklesIcon } from '../common/Icons';

export default function ConversationHeader({
  activePerson = null,
  onBackToGlobal = null,
  onBackToList = null,
  onOpenInfoSheet = null,
  className = ''
}) {
  const isPersonView = Boolean(activePerson);
  const fullName = isPersonView
    ? `${activePerson.first_name || ''} ${activePerson.last_name || ''}`.trim() || activePerson.nickname || activePerson.company_name || 'Contact'
    : 'Global Dossier Assistant';

  return (
    <header className={`h-16 px-3 sm:px-6 bg-white border-b border-slate-200/80 flex items-center justify-between shrink-0 transition-all ${className}`}>
      {/* Left: Contact Info or Global Branding */}
      <div className="flex items-center space-x-2 sm:space-x-3 min-w-0">
        {/* Mobile Back Button (returns to conversation stream / directory on mobile) */}
        {onBackToList && (
          <button
            type="button"
            onClick={onBackToList}
            className="md:hidden p-1.5 -ml-1 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition shrink-0"
            title="Back to list"
            aria-label="Back to list"
          >
            <ArrowLeftIcon className="w-5 h-5" />
          </button>
        )}

        {/* Desktop Back Button (when in person view, goes back to global assistant) */}
        {isPersonView && onBackToGlobal && (
          <button
            type="button"
            onClick={onBackToGlobal}
            className="hidden md:flex p-1.5 -ml-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition shrink-0 items-center justify-center"
            title="Back to Global Assistant"
            aria-label="Back to Global Assistant"
          >
            <ArrowLeftIcon className="w-4 h-4" />
          </button>
        )}

        {isPersonView ? (
          <PersonAvatar name={fullName} photoUrl={activePerson.photo_url} size="md" />
        ) : (
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-indigo-600 to-indigo-700 text-white flex items-center justify-center font-extrabold text-sm shadow-2xs shrink-0">
            D
          </div>
        )}

        <div className="min-w-0">
          <div className="flex items-center space-x-2">
            <h2 className="text-xs sm:text-sm font-bold text-slate-900 truncate tracking-tight">{fullName}</h2>
            {!isPersonView && (
              <span className="hidden sm:inline-flex items-center space-x-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span>Ready</span>
              </span>
            )}
          </div>

          <p className="text-[11px] sm:text-xs text-slate-500 truncate">
            {isPersonView ? (
              <span>
                {activePerson.job_title ? `${activePerson.job_title} at ` : ''}
                <strong className="text-slate-700 font-semibold">{activePerson.company_name || 'Independent'}</strong>
              </span>
            ) : (
              'Executive Relationship Memory & Natural Language PRM'
            )}
          </p>
        </div>
      </div>

      {/* Right: Quick Actions */}
      <div className="flex items-center space-x-1 sm:space-x-2 shrink-0">
        {isPersonView && (
          <>
            <ActionStrip contact={activePerson} compact />
            {onOpenInfoSheet && (
              <button
                type="button"
                onClick={onOpenInfoSheet}
                className="inline-flex items-center space-x-1 sm:space-x-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200/90 transition shadow-2xs"
                title="View full contact dossier"
              >
                <InfoIcon className="w-3.5 h-3.5 text-slate-500" />
                <span className="hidden sm:inline">Dossier</span>
              </button>
            )}
          </>
        )}
      </div>
    </header>
  );
}
