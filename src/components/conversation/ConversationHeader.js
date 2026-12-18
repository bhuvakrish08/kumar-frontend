'use client';

import PersonAvatar from '../people/PersonAvatar';
import ActionStrip from './ActionStrip';
import { ArrowLeftIcon, InfoIcon } from '../common/Icons';

export default function ConversationHeader({
  activePerson = null,
  onBackToGlobal = null,
  onBackToList = null,
  onOpenInfoSheet = null,
  className = ''
}) {
  const isPersonView = Boolean(activePerson);
  const fullName = isPersonView
    ? `${activePerson.first_name || ''} ${activePerson.last_name || ''}`.trim() ||
      activePerson.nickname ||
      activePerson.company_name ||
      'Contact'
    : 'Global Dossier Assistant';

  return (
    <header className={`h-16 px-3 sm:px-6 bg-white border-b border-[#E2E8F0] flex items-center justify-between gap-2 shrink-0 ${className}`}>
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
        {onBackToList && (
          <button
            type="button"
            onClick={onBackToList}
            className="md:hidden p-1.5 -ml-1 rounded-lg text-[#475569] hover:text-[#0F2A4A] hover:bg-[#F1F5F9] transition-colors shrink-0"
            title="Back to Recent Chats"
            aria-label="Back to Recent Chats"
          >
            <ArrowLeftIcon className="w-[18px] h-[18px]" />
          </button>
        )}

        {isPersonView && onBackToGlobal && (
          <button
            type="button"
            onClick={onBackToGlobal}
            className="hidden md:flex p-1.5 -ml-1.5 rounded-lg text-[#475569] hover:text-[#0F2A4A] hover:bg-[#F1F5F9] transition-colors shrink-0 items-center justify-center"
            title="New Global Dossier Chat"
            aria-label="New Global Dossier Chat"
          >
            <ArrowLeftIcon className="w-4 h-4" />
          </button>
        )}

        {isPersonView ? (
          <PersonAvatar name={fullName} photoUrl={activePerson.photo_url} size="md" />
        ) : (
          <div className="w-9 h-9 rounded-[10px] bg-[#0F2A4A] text-white flex items-center justify-center font-bold text-[14px] shrink-0">
            D
          </div>
        )}

        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="text-[14px] sm:text-[15px] font-semibold text-[#0F172A] truncate tracking-[-0.01em]">
              {fullName}
            </h2>
            {!isPersonView && (
              <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#ECFDF5] text-[#15803D] border border-[#BBF7D0]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#16A36A] animate-pulse" />
                <span>Ready</span>
              </span>
            )}
          </div>

          <p className="text-[12px] text-[#475569] truncate">
            {isPersonView ? (
              <span>
                {activePerson.job_title ? `${activePerson.job_title} at ` : ''}
                <span className="font-medium text-[#0F172A]">
                  {activePerson.company_name || 'Independent'}
                </span>
              </span>
            ) : (
              'Executive Relationship Memory & Natural Language PRM'
            )}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {isPersonView && (
          <>
            <ActionStrip contact={activePerson} compact />
            {onOpenInfoSheet && (
              <button
                type="button"
                onClick={onOpenInfoSheet}
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-[12.5px] font-medium rounded-[10px] bg-white hover:bg-[#F1F5F9] text-[#0F172A] border border-[#E2E8F0] transition-colors shadow-2xs"
                title="View full contact dossier"
              >
                <InfoIcon className="w-3.5 h-3.5 text-[#475569]" />
                <span className="hidden sm:inline">Dossier</span>
              </button>
            )}
          </>
        )}
      </div>
    </header>
  );
}
