'use client';

import PersonAvatar from '../people/PersonAvatar';
import ActionStrip from './ActionStrip';
import { SparklesIcon, ChevronRightIcon, ArrowUpRightIcon, AlertCircleIcon } from '../common/Icons';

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
    alternatives = [],
    requires_clarification,
    clarification_choices = []
  } = queryResult;

  const fullName = primary_contact
    ? `${primary_contact.first_name || ''} ${primary_contact.last_name || ''}`.trim()
    : null;

  return (
    <div className={`p-4 sm:p-5 rounded-2xl bg-white border border-slate-200/90 shadow-sm transition-all ${className}`}>
      {/* Top Tag */}
      <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100 flex-wrap gap-2">
        <div className="flex items-center space-x-2">
          <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-purple-100 text-purple-800 border border-purple-200">
            Dossier Answer
          </span>
          <span className="text-[11px] font-medium text-slate-500 truncate max-w-xs">
            Query: &ldquo;{query}&rdquo;
          </span>
        </div>
      </div>

      {/* Answer Paragraph */}
      <div className="mb-4">
        <p className="text-sm font-medium text-slate-900 leading-relaxed">
          {answer}
        </p>
      </div>

      {/* Primary Contact Card (if matched) */}
      {primary_contact && (
        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 mb-3.5">
          <div className="flex items-start justify-between flex-wrap gap-2 mb-3">
            <div className="flex items-center space-x-3 min-w-0">
              <PersonAvatar name={fullName || 'Contact'} photoUrl={primary_contact.photo_url} size="md" />
              <div className="min-w-0">
                <h4 className="text-sm font-bold text-slate-900 truncate">{fullName}</h4>
                <p className="text-xs text-slate-600 truncate">
                  {primary_contact.job_title ? `${primary_contact.job_title} at ` : ''}
                  <strong className="font-semibold text-slate-800">
                    {primary_contact.company_name || 'Independent / Unknown'}
                  </strong>
                </p>
              </div>
            </div>

            {onOpenPerson && (
              <button
                type="button"
                onClick={() => onOpenPerson(primary_contact)}
                className="inline-flex items-center space-x-1 px-2.5 py-1 text-xs font-semibold rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 shadow-2xs transition"
              >
                <span>View Dossier</span>
                <ArrowUpRightIcon className="w-3.5 h-3.5 text-slate-500" />
              </button>
            )}
          </div>

          {/* Reachability Action Buttons */}
          <ActionStrip contact={primary_contact} />
        </div>
      )}

      {/* Reasoning ("Why this match?") */}
      {reason && (
        <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs text-slate-600 mb-2">
          <div className="flex items-center space-x-1.5 text-slate-800 font-semibold mb-0.5">
            <SparklesIcon className="w-3.5 h-3.5 text-indigo-500" />
            <span>Why this answer?</span>
          </div>
          <p className="text-[11.5px] leading-relaxed text-slate-600">
            {reason}
          </p>
        </div>
      )}

      {/* Clarification Choices (if inquiry was ambiguous) */}
      {requires_clarification && clarification_choices && clarification_choices.length > 0 && (
        <div className="mt-3 p-3 rounded-xl bg-amber-50/80 border border-amber-200 text-xs">
          <div className="flex items-center space-x-1.5 text-amber-900 font-bold mb-2">
            <AlertCircleIcon className="w-4 h-4 text-amber-600" />
            <span>Did you mean one of these people?</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {clarification_choices.map((choice, i) => (
              <button
                key={i}
                type="button"
                onClick={() => onClarificationSelect && onClarificationSelect(choice)}
                className="px-2.5 py-1 rounded-lg bg-white hover:bg-amber-100 text-amber-900 border border-amber-300 font-medium transition text-xs flex items-center space-x-1"
              >
                <span>{choice.name || choice.contactName}</span>
                {choice.company && <span className="text-[10px] text-amber-700">({choice.company})</span>}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
