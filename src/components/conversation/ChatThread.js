'use client';

import { useEffect, useRef } from 'react';
import MessageBubble from './MessageBubble';
import { SparklesIcon } from '../common/Icons';

export default function ChatThread({
  messages = [],
  loading = false,
  loadingMessage = 'Thinking...',
  emptyTitle = 'Welcome to Dossier',
  emptySubtitle = 'Type one sentence about anyone you met, ask a question, or set a reminder.',
  suggestedPills = [],
  onPillClick = null,
  onReply,
  onRemindMe,
  onStar,
  onEdit,
  onDelete,
  onReviewConfirmed,
  onReminderConfirmed,
  onIdentityCandidateSelected,
  onIdentityCreateNewPerson,
  onOpenPerson,
  onClarificationSelect,
  className = ''
}) {
  const bottomRef = useRef(null);

  useEffect(() => {
    if (bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, loading]);

  return (
    <div className={`flex-1 overflow-y-auto px-3 py-4 sm:px-6 sm:py-6 scrollbar-thin scrollbar-thumb-slate-200 ${className}`}>
      {messages.length === 0 && !loading ? (
        <div className="h-full flex flex-col items-center justify-center text-center p-4 sm:p-6 max-w-lg mx-auto">
          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-600 mb-4 shadow-sm">
            <SparklesIcon className="w-6 h-6 sm:w-7 sm:h-7" />
          </div>

          <h3 className="text-base sm:text-lg font-bold text-slate-900 mb-1">{emptyTitle}</h3>
          <p className="text-xs sm:text-sm text-slate-500 mb-6 leading-relaxed">
            {emptySubtitle}
          </p>

          {suggestedPills && suggestedPills.length > 0 && (
            <div className="w-full space-y-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-2">
                Click any example to see Dossier in action
              </span>
              <div className="grid grid-cols-1 gap-2 text-left">
                {suggestedPills.map((pill, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => onPillClick && onPillClick(typeof pill === 'string' ? pill : pill.text)}
                    className="p-2.5 sm:p-3 rounded-xl bg-white hover:bg-indigo-50/60 border border-slate-200 hover:border-indigo-300 text-xs text-slate-700 hover:text-indigo-900 transition shadow-2xs group flex items-start space-x-2.5"
                  >
                    <span className="w-5 h-5 rounded-full bg-slate-100 group-hover:bg-indigo-100 text-slate-500 group-hover:text-indigo-600 flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <span className="font-semibold block text-slate-900 group-hover:text-indigo-950 truncate">
                        {typeof pill === 'string' ? pill : pill.label}
                      </span>
                      <span className="text-[11px] sm:text-[11.5px] text-slate-500 line-clamp-2">
                        &ldquo;{typeof pill === 'string' ? pill : pill.text}&rdquo;
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="max-w-3xl xl:max-w-4xl mx-auto w-full">
          {messages.map((msg) => (
            <MessageBubble
              key={msg.id}
              message={msg}
              onReply={onReply}
              onRemindMe={onRemindMe}
              onStar={onStar}
              onEdit={onEdit}
              onDelete={onDelete}
              onReviewConfirmed={onReviewConfirmed}
              onReminderConfirmed={onReminderConfirmed}
              onIdentityCandidateSelected={onIdentityCandidateSelected}
              onIdentityCreateNewPerson={onIdentityCreateNewPerson}
              onOpenPerson={onOpenPerson}
              onClarificationSelect={onClarificationSelect}
            />
          ))}

          {/* Typing Indicator */}
          {loading && (
            <div className="flex items-end space-x-2 mb-4 animate-in fade-in duration-150">
              <div className="w-8 h-8 rounded-full bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-2xs text-xs font-bold">
                D
              </div>
              <div className="bg-white border border-slate-200 px-4 py-3 rounded-2xl rounded-bl-xs shadow-2xs text-xs text-slate-500 flex items-center space-x-2">
                <div className="flex space-x-1">
                  <div className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-bounce [animation-delay:-0.3s]" />
                  <div className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-bounce [animation-delay:-0.15s]" />
                  <div className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-bounce" />
                </div>
                <span>{loadingMessage}</span>
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>
      )}
    </div>
  );
}
