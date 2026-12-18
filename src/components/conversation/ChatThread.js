'use client';

import { useEffect, useRef } from 'react';
import MessageBubble from './MessageBubble';
import { SparklesIcon, ChevronRightIcon } from '../common/Icons';

export default function ChatThread({
  messages = [],
  loading = false,
  loadingMessage = 'Thinking...',
  emptyTitle = 'Welcome to Dossier',
  emptySubtitle = 'Open Dossier, type one sentence about anyone you met, and get useful relationship intelligence.',
  suggestedPills = [],
  hasMoreMessages = false,
  loadingMore = false,
  loadingThread = false,
  onLoadMore = null,
  onPillClick = null,
  onReply,
  onRemindMe,
  onStar,
  onEdit,
  onDelete,
  onRetryMessage = null,
  onConfirmAction = null,
  onViewTask = null,
  onReviewConfirmed,
  onReminderConfirmed,
  onIdentityCandidateSelected,
  onIdentityCreateNewPerson,
  onOpenPerson,
  onClarificationSelect,
  className = ''
}) {
  const bottomRef = useRef(null);
  const lastTailIdRef = useRef(null);
  const prevLoadingRef = useRef(false);

  useEffect(() => {
    const tailId = messages.length > 0 ? messages[messages.length - 1]?.id : null;
    const isTailAppendOrReset = tailId !== lastTailIdRef.current || (!prevLoadingRef.current && loading);
    lastTailIdRef.current = tailId;
    prevLoadingRef.current = loading;

    if (isTailAppendOrReset && bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, loading]);

  return (
    <div className={`flex-1 min-h-0 overflow-y-auto px-3 py-5 sm:px-6 sm:py-7 scrollbar-thin ${className}`}>
      {loadingThread ? (
        <div className="max-w-3xl mx-auto w-full space-y-4 py-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className={`flex ${i % 2 === 1 ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`animate-pulse rounded-2xl h-14 border border-[#E2E8F0] ${
                  i % 2 === 1 ? 'w-48 sm:w-64 bg-[#F1F5F9]' : 'w-60 sm:w-80 bg-white'
                }`}
              />
            </div>
          ))}
        </div>
      ) : messages.length === 0 && !loading ? (
        <div className="min-h-full flex flex-col items-center justify-center p-2 sm:p-6 max-w-xl mx-auto">
          <div className="w-11 h-11 rounded-xl bg-white border border-[#E2E8F0] flex items-center justify-center text-[#0F2A4A] mb-4 shadow-2xs">
            <SparklesIcon className="w-5 h-5" />
          </div>

          <h3 className="text-[20px] sm:text-[22px] font-semibold text-[#0F172A] tracking-[-0.02em] text-center mb-1.5">
            {emptyTitle}
          </h3>
          <p className="text-[13px] sm:text-[13.5px] text-[#475569] text-center mb-6 leading-relaxed max-w-md">
            {emptySubtitle}
          </p>

          {suggestedPills && suggestedPills.length > 0 && (
            <div className="w-full">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8] block text-center mb-2.5">
                Example interactions
              </span>
              <div className="bg-white rounded-2xl border border-[#E2E8F0] divide-y divide-[#F1F5F9] overflow-hidden shadow-2xs">
                {suggestedPills.map((pill, idx) => (
                  <button
                    key={pill.id || idx}
                    type="button"
                    onClick={() => onPillClick && onPillClick(typeof pill === 'string' ? pill : pill.text)}
                    className="w-full px-4 py-3 text-left hover:bg-[#F8FAFC] transition-colors duration-150 group flex items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <span className="w-5 h-5 rounded-md bg-[#F1F5F9] group-hover:bg-[#F1F5F9] text-[#475569] group-hover:text-[#0F2A4A] flex items-center justify-center text-[11px] font-semibold shrink-0 mt-0.5 transition-colors">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <span className="text-[13px] font-medium block text-[#0F172A] truncate">
                          {typeof pill === 'string' ? pill : pill.label}
                        </span>
                        <span className="text-[12px] text-[#475569] line-clamp-2 mt-0.5">
                          &ldquo;{typeof pill === 'string' ? pill : pill.text}&rdquo;
                        </span>
                      </div>
                    </div>
                    <ChevronRightIcon className="w-4 h-4 text-[#94A3B8] group-hover:text-[#0F2A4A] shrink-0 transition-colors" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="max-w-3xl mx-auto w-full">
          {hasMoreMessages && onLoadMore && (
            <div className="flex justify-center mb-5">
              <button
                type="button"
                onClick={onLoadMore}
                disabled={loadingMore}
                className="px-3.5 py-1.5 text-[12px] font-medium rounded-full bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#475569] hover:text-[#0F2A4A] shadow-2xs transition-colors disabled:opacity-50"
              >
                {loadingMore ? 'Loading earlier messages...' : 'Load earlier messages'}
              </button>
            </div>
          )}

          {messages.map((msg) => (
            <MessageBubble
              key={msg.id}
              message={msg}
              onReply={onReply}
              onRemindMe={onRemindMe}
              onStar={onStar}
              onEdit={onEdit}
              onDelete={onDelete}
              onRetry={onRetryMessage}
              onConfirmAction={onConfirmAction}
              onViewTask={onViewTask}
              onFollowUpClick={onPillClick}
              onReviewConfirmed={onReviewConfirmed}
              onReminderConfirmed={onReminderConfirmed}
              onIdentityCandidateSelected={onIdentityCandidateSelected}
              onIdentityCreateNewPerson={onIdentityCreateNewPerson}
              onOpenPerson={onOpenPerson}
              onClarificationSelect={onClarificationSelect}
            />
          ))}

          {loading && (
            <div className="flex items-start gap-2.5 mb-4">
              <div className="w-7 h-7 rounded-lg bg-[#0F2A4A] text-white flex items-center justify-center shrink-0 text-[11px] font-bold">
                D
              </div>
              <div className="bg-white border border-[#E2E8F0] px-4 py-2.5 rounded-2xl rounded-bl-sm shadow-2xs text-[12.5px] text-[#475569] flex items-center gap-2">
                <div className="flex gap-1">
                  <div className="w-1.5 h-1.5 bg-[#0F2A4A] rounded-full animate-bounce [animation-delay:-0.3s]" />
                  <div className="w-1.5 h-1.5 bg-[#0F2A4A] rounded-full animate-bounce [animation-delay:-0.15s]" />
                  <div className="w-1.5 h-1.5 bg-[#0F2A4A] rounded-full animate-bounce" />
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
