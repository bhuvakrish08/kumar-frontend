'use client';

import { useState, memo } from 'react';
import { m } from 'framer-motion';
import { formatTimeShort } from '@/lib/formatters';
import ReviewCard from './ReviewCard';
import IdentitySelectionCard from './IdentitySelectionCard';
import AnswerCard from './AnswerCard';
import ReminderCard from './ReminderCard';
import ActionStrip from './ActionStrip';
import {
  MoreVerticalIcon,
  StarIcon,
  EditIcon,
  TrashIcon,
  ClockIcon,
  MessageSquareIcon,
  CheckCircleIcon,
  RotateCcwIcon,
  UserIcon,
  ArrowUpRightIcon
} from '../common/Icons';

function renderInlineFormatted(text) {
  const parts = String(text || '').split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="px-1 py-0.5 rounded bg-black/5 text-[12px] font-mono"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

const FormattedMessageText = memo(function FormattedMessageText({ text, isUser }) {
  const lines = String(text || '').split('\n');
  return (
    <div className="space-y-1.5 text-[13.5px] leading-relaxed break-words">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={i} className="h-1" />;
        const bulletMatch = trimmed.match(/^(?:[-•*]|\d+\.)\s+(.+)$/);
        if (bulletMatch) {
          return (
            <div key={i} className="flex items-start gap-2">
              <span className={`mt-2 w-1 h-1 rounded-full shrink-0 ${isUser ? 'bg-white/75' : 'bg-[#94A3B8]'}`} />
              <span className="flex-1">{renderInlineFormatted(bulletMatch[1])}</span>
            </div>
          );
        }
        return (
          <p key={i} className="whitespace-pre-wrap">
            {renderInlineFormatted(line)}
          </p>
        );
      })}
    </div>
  );
});

function MessageBubble({
  message,
  onReply,
  onRemindMe,
  onStar,
  onEdit,
  onDelete,
  onRetry = null,
  onConfirmAction = null,
  onViewTask = null,
  onFollowUpClick = null,
  onReviewConfirmed,
  onReminderConfirmed,
  onIdentityCandidateSelected,
  onIdentityCreateNewPerson,
  onOpenPerson,
  onClarificationSelect
}) {
  const [showMenu, setShowMenu] = useState(false);

  const isUser = message.sender === 'user' || message.role === 'user';
  const bodyText = message.text ?? message.content ?? '';
  const tsVal = message.timestamp || message.createdAt;
  const timestamp = formatTimeShort(tsVal);
  const meta = message.actionMetadata || null;
  const isFailed = message.status === 'failed' || Boolean(meta?.retryable);

  const createdTask = meta?.createdTask || null;
  const createdContact = meta?.createdContact || null;
  const updatedContact = meta?.updatedContact || null;
  const confirmationRequired = !meta?.confirmed ? meta?.confirmationRequired : null;
  const commAction = meta?.communicationAction || null;
  const followUps = Array.isArray(meta?.suggestedFollowUps) ? meta.suggestedFollowUps : [];

  return (
    <m.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.17 }}
      className={`group relative flex flex-col mb-4 ${isUser ? 'items-end' : 'items-start'}`}
      onMouseLeave={() => setShowMenu(false)}
    >
      <div className={`flex items-start gap-2.5 max-w-full sm:max-w-2xl ${isUser ? 'flex-row-reverse' : 'flex-row'}`}>
        {!isUser && (
          <div className="w-7 h-7 rounded-lg bg-[#0F2A4A] text-white flex items-center justify-center shrink-0 text-[11px] font-bold mt-0.5">
            D
          </div>
        )}

        <div
          className={`relative rounded-2xl px-4 py-3 transition-colors ${
            isUser
              ? 'bg-[#0F2A4A] text-white rounded-br-sm shadow-2xs'
              : isFailed
              ? 'bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA] rounded-bl-sm'
              : 'bg-white text-[#0F172A] border border-[#E2E8F0] rounded-bl-sm shadow-2xs'
          }`}
        >
          {bodyText && <FormattedMessageText text={bodyText} isUser={isUser} />}

          {/* Failed Retry */}
          {!isUser && isFailed && onRetry && (
            <div className="mt-2.5 flex items-center">
              <button
                type="button"
                onClick={() => onRetry(message)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium rounded-lg bg-[#DC2626] hover:bg-[#C94141] text-white transition-colors"
              >
                <RotateCcwIcon className="w-3.5 h-3.5" />
                <span>Retry</span>
              </button>
            </div>
          )}

          {/* Task Created Card */}
          {createdTask && (
            <div className="mt-3 p-3 rounded-xl bg-[#ECFDF5] border border-[#BBF7D0] text-[12px] text-[#0F172A] space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#15803D]">
                  <CheckCircleIcon className="w-4 h-4 text-[#16A36A] shrink-0" />
                  <span>Task created</span>
                </span>
                {onViewTask && (
                  <button
                    type="button"
                    onClick={() => onViewTask(createdTask)}
                    className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#0F2A4A] hover:underline"
                  >
                    <span>View task</span>
                    <ArrowUpRightIcon className="w-3 h-3" />
                  </button>
                )}
              </div>
              <p className="font-semibold text-[#0F172A]">{createdTask.title}</p>
              <div className="text-[11.5px] text-[#475569] flex flex-wrap gap-3">
                {createdTask.due_date && <span>Due: {createdTask.due_date}</span>}
                {(createdTask.first_name || createdTask.contact_snapshot?.first_name) && (
                  <span>
                    Contact: {createdTask.first_name || createdTask.contact_snapshot?.first_name}{' '}
                    {createdTask.last_name || createdTask.contact_snapshot?.last_name || ''}
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Contact Created / Updated Card */}
          {(createdContact || updatedContact) && (() => {
            const c = createdContact || updatedContact;
            return (
              <div className="mt-3 p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[12px] text-[#0F172A] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-7 h-7 rounded-lg bg-[#EAF0F6] text-[#0F2A4A] flex items-center justify-center shrink-0">
                    <UserIcon className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <span className="font-semibold text-[#0F172A] block truncate">
                      {c.first_name} {c.last_name || ''}
                    </span>
                    <span className="text-[11.5px] text-[#475569] truncate block">
                      {c.job_title ? `${c.job_title}` : ''}
                      {c.job_title && c.company_name ? ' · ' : ''}
                      {c.company_name || ''}
                    </span>
                  </div>
                </div>
                {onOpenPerson && (
                  <button
                    type="button"
                    onClick={() => onOpenPerson(c)}
                    className="px-2.5 py-1 rounded-lg bg-white hover:bg-[#F1F5F9] text-[#0F172A] border border-[#E2E8F0] font-medium text-[11.5px] shrink-0 transition-colors"
                  >
                    Open Profile
                  </button>
                )}
              </div>
            );
          })()}

          {/* Inline Confirmation / Duplicate Guard / Disambiguation */}
          {confirmationRequired && onConfirmAction && (
            <div className="mt-3 p-3 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-[12px] space-y-2">
              {Array.isArray(confirmationRequired.candidates) && confirmationRequired.candidates.length > 0 && (
                <div className="space-y-1.5">
                  {confirmationRequired.candidates.map((cand) => (
                    <button
                      key={cand.id || cand.contactId}
                      type="button"
                      onClick={() =>
                        onConfirmAction(message, {
                          actionType: confirmationRequired.type,
                          targetContactId: cand.id || cand.contactId,
                          createNew: false,
                          proposed: confirmationRequired.proposed || {}
                        })
                      }
                      className="w-full p-2.5 rounded-lg bg-white hover:bg-[#F8FAFC] border border-[#E2E8F0] hover:border-[#0F2A4A] text-left flex items-center justify-between transition-colors"
                    >
                      <span className="font-medium text-[#0F172A] truncate">
                        {cand.first_name || cand.contactName} {cand.last_name || ''}
                        {(cand.company_name || cand.company) ? ` · ${cand.company_name || cand.company}` : ''}
                      </span>
                      <span className="text-[11.5px] font-medium text-[#0F172A] shrink-0 ml-2">
                        {confirmationRequired.type === 'CONFIRM_CONTACT_UPDATE' ? 'Confirm Update' : 'Select'}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {confirmationRequired.type === 'DUPLICATE_GUARD' && confirmationRequired.matchedContact && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onConfirmAction(message, {
                        actionType: 'DUPLICATE_GUARD',
                        targetContactId: confirmationRequired.matchedContact.id,
                        createNew: false,
                        proposed: confirmationRequired.proposed || {}
                      })
                    }
                    className="px-3 py-1.5 rounded-lg bg-[#0F2A4A] hover:bg-[#0A1E36] text-white font-medium transition-colors"
                  >
                    Update &amp; Attach to {confirmationRequired.matchedContact.first_name}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onConfirmAction(message, {
                        actionType: 'DUPLICATE_GUARD',
                        targetContactId: null,
                        createNew: true,
                        proposed: confirmationRequired.proposed || {}
                      })
                    }
                    className="px-3 py-1.5 rounded-lg bg-white hover:bg-[#F1F5F9] text-[#0F172A] border border-[#E2E8F0] font-medium transition-colors"
                  >
                    Create Separate Person
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Communication Action Strip */}
          {commAction?.contact && (
            <div className="mt-3 p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between gap-2 flex-wrap">
              <span className="text-[12.5px] font-medium text-[#0F172A]">
                {commAction.contact.first_name} {commAction.contact.last_name || ''}
              </span>
              <ActionStrip contact={commAction.contact} compact />
            </div>
          )}

          {/* Structured Legacy Compatibility Cards */}
          {message.reviewData && (
            <div className="mt-3 w-full">
              <ReviewCard
                analysisData={message.reviewData}
                onConfirmed={(commitResult) => onReviewConfirmed && onReviewConfirmed(message.id, commitResult)}
              />
            </div>
          )}

          {message.identityDisambiguation && (
            <div className="mt-3 w-full">
              <IdentitySelectionCard
                targetName={message.identityDisambiguation.targetName}
                candidates={message.identityDisambiguation.candidates}
                onSelectCandidate={(cand) =>
                  onIdentityCandidateSelected && onIdentityCandidateSelected(message.id, cand)
                }
                onCreateNewPerson={() =>
                  onIdentityCreateNewPerson && onIdentityCreateNewPerson(message.id)
                }
              />
            </div>
          )}

          {(message.answerData || meta?.answerData) && (
            <div className="mt-3 w-full">
              <AnswerCard
                queryResult={message.answerData || meta.answerData}
                onOpenPerson={onOpenPerson}
                onClarificationSelect={onClarificationSelect}
              />
            </div>
          )}

          {message.reminderData && (
            <div className="mt-3 w-full">
              <ReminderCard
                reminderData={message.reminderData}
                onConfirmed={(cmResult) => onReminderConfirmed && onReminderConfirmed(cmResult)}
              />
            </div>
          )}

          {/* Suggested Follow-up Chips */}
          {!isUser && followUps.length > 0 && onFollowUpClick && (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {followUps.slice(0, 3).map((sug, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onFollowUpClick(sug)}
                  className="px-2.5 py-1 rounded-full bg-[#F1F5F9] hover:bg-[#F1F5F9] text-[11.5px] font-medium text-[#475569] hover:text-[#0F2A4A] transition-colors"
                >
                  {sug}
                </button>
              ))}
            </div>
          )}

          <div
            className={`flex items-center gap-1.5 mt-1.5 text-[10.5px] ${
              isUser ? 'text-white/75 justify-end' : 'text-[#94A3B8] justify-start'
            }`}
          >
            {message.isStarred && <StarIcon className="w-3 h-3 text-[#475569] fill-[#475569]" />}
            {timestamp && <span>{timestamp}</span>}
          </div>
        </div>

        {/* Message Actions Menu */}
        <div className="relative shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            type="button"
            onClick={() => setShowMenu(!showMenu)}
            aria-label="Message options"
            className="p-1 rounded-lg text-[#94A3B8] hover:text-[#0F2A4A] hover:bg-[#F1F5F9] transition-colors"
          >
            <MoreVerticalIcon className="w-4 h-4" />
          </button>

          {showMenu && (
            <div
              className={`absolute bottom-full mb-1 z-30 w-36 bg-white rounded-xl shadow-panel border border-[#E2E8F0] py-1 text-[12px] ${
                isUser ? 'right-0' : 'left-0'
              }`}
            >
              {onReply && (
                <button
                  type="button"
                  onClick={() => {
                    onReply(message);
                    setShowMenu(false);
                  }}
                  className="w-full px-3 py-1.5 flex items-center gap-2 text-[#0F172A] hover:bg-[#F8FAFC] text-left"
                >
                  <MessageSquareIcon className="w-3.5 h-3.5 text-[#475569]" />
                  <span>Reply</span>
                </button>
              )}
              {onRemindMe && bodyText && (
                <button
                  type="button"
                  onClick={() => {
                    onRemindMe(message);
                    setShowMenu(false);
                  }}
                  className="w-full px-3 py-1.5 flex items-center gap-2 text-[#0F172A] hover:bg-[#F8FAFC] text-left"
                >
                  <ClockIcon className="w-3.5 h-3.5 text-[#0F172A]" />
                  <span>Remind me</span>
                </button>
              )}
              {onStar && (
                <button
                  type="button"
                  onClick={() => {
                    onStar(message.id);
                    setShowMenu(false);
                  }}
                  className="w-full px-3 py-1.5 flex items-center gap-2 text-[#0F172A] hover:bg-[#F8FAFC] text-left"
                >
                  <StarIcon className={`w-3.5 h-3.5 ${message.isStarred ? 'text-[#475569] fill-[#475569]' : 'text-[#94A3B8]'}`} />
                  <span>{message.isStarred ? 'Unstar' : 'Star memory'}</span>
                </button>
              )}
              {onEdit && isUser && (
                <button
                  type="button"
                  onClick={() => {
                    onEdit(message);
                    setShowMenu(false);
                  }}
                  className="w-full px-3 py-1.5 flex items-center gap-2 text-[#0F172A] hover:bg-[#F8FAFC] text-left"
                >
                  <EditIcon className="w-3.5 h-3.5 text-[#475569]" />
                  <span>Edit</span>
                </button>
              )}
              {onDelete && (
                <button
                  type="button"
                  onClick={() => {
                    onDelete(message.id);
                    setShowMenu(false);
                  }}
                  className="w-full px-3 py-1.5 flex items-center gap-2 text-[#DC2626] hover:bg-[#FEF2F2] text-left"
                >
                  <TrashIcon className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </m.div>
  );
}

export default memo(MessageBubble);
