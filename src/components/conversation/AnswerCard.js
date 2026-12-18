'use client';

import PersonAvatar from '../people/PersonAvatar';
import ActionStrip from './ActionStrip';
import { SparklesIcon, ArrowUpRightIcon, AlertCircleIcon, ChevronRightIcon } from '../common/Icons';
import { StatusBadge } from '../ui/Surface';

export default function AnswerCard({
  queryResult,
  onOpenPerson,
  onClarificationSelect,
  className = ''
}) {
  if (!queryResult) return null;

  const {
    query,
    answer,
    primary_contact,
    reason,
    requires_clarification,
    clarification_choices = []
  } = queryResult;

  const fullName = primary_contact
    ? `${primary_contact.first_name || ''} ${primary_contact.last_name || ''}`.trim()
    : null;

  return (
    <div className={`p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3 ${className}`}>
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <StatusBadge tone="info">Relationship Match</StatusBadge>
        {query && (
          <span className="text-[11px] text-[#475569] truncate max-w-xs">
            &ldquo;{query}&rdquo;
          </span>
        )}
      </div>

      {answer && (
        <p className="text-[13px] text-[#0F172A] leading-relaxed">{answer}</p>
      )}

      {primary_contact && (
        <div className="p-3 rounded-xl bg-white border border-[#E2E8F0] space-y-2.5">
          <div className="flex items-start justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2.5 min-w-0">
              <PersonAvatar name={fullName || 'Contact'} photoUrl={primary_contact.photo_url} size="md" />
              <div className="min-w-0">
                <h4 className="text-[13.5px] font-semibold text-[#0F172A] truncate">{fullName}</h4>
                <p className="text-[12px] text-[#475569] truncate">
                  {primary_contact.job_title ? `${primary_contact.job_title} at ` : ''}
                  <span className="font-medium text-[#0F172A]">
                    {primary_contact.company_name || 'Independent'}
                  </span>
                </p>
              </div>
            </div>

            {onOpenPerson && (
              <button
                type="button"
                onClick={() => onOpenPerson(primary_contact)}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[12px] font-medium rounded-lg bg-[#F8FAFC] hover:bg-[#F1F5F9] text-[#0F172A] border border-[#E2E8F0] transition-colors"
              >
                <span>View Profile</span>
                <ArrowUpRightIcon className="w-3.5 h-3.5 text-[#475569]" />
              </button>
            )}
          </div>

          <ActionStrip contact={primary_contact} />
        </div>
      )}

      {reason && (
        <div className="p-2.5 rounded-lg bg-white border border-[#F1F5F9] text-[12px] text-[#475569]">
          <div className="flex items-center gap-1.5 text-[#0F172A] font-medium mb-0.5">
            <SparklesIcon className="w-3.5 h-3.5 text-[#0F172A]" />
            <span>Context</span>
          </div>
          <p className="text-[11.5px] leading-relaxed">{reason}</p>
        </div>
      )}

      {requires_clarification && clarification_choices?.length > 0 && (
        <div className="p-3 rounded-xl bg-[#F9FAFB] border border-[#CBD7E6] space-y-2 text-[12px]">
          <div className="flex items-center gap-1.5 text-[#0F172A] font-semibold">
            <AlertCircleIcon className="w-3.5 h-3.5" />
            <span>Did you mean one of these contacts?</span>
          </div>
          <div className="space-y-1.5">
            {clarification_choices.map((choice, i) => (
              <button
                key={i}
                type="button"
                onClick={() => onClarificationSelect && onClarificationSelect(choice)}
                className="w-full p-2 rounded-lg bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between text-left"
              >
                <span className="font-medium text-[#0F172A] truncate">
                  {choice.name || choice.contactName}
                </span>
                <ChevronRightIcon className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
