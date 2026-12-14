'use client';

import { useState } from 'react';
import PersonAvatar from '../people/PersonAvatar';
import ReviewCard from './ReviewCard';
import IdentitySelectionCard from './IdentitySelectionCard';
import AnswerCard from './AnswerCard';
import ReminderCard from './ReminderCard';
import { SparklesIcon, MoreVerticalIcon, StarIcon, EditIcon, TrashIcon, ClockIcon, MessageSquareIcon } from '../common/Icons';

export default function MessageBubble({
  message,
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
  onClarificationSelect
}) {
  const [showMenu, setShowMenu] = useState(false);

  const isUser = message.sender === 'user';
  const timestamp = message.timestamp ? new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';

  return (
    <div
      className={`group relative flex flex-col mb-4 ${isUser ? 'items-end' : 'items-start'}`}
      onMouseLeave={() => setShowMenu(false)}
    >
      <div className={`flex items-start space-x-2.5 max-w-full sm:max-w-2xl ${isUser ? 'flex-row-reverse space-x-reverse' : 'flex-row'}`}>
        {/* Assistant Avatar Badge */}
        {!isUser && (
          <div className="w-7 h-7 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-2xs text-xs font-black mt-0.5">
            D
          </div>
        )}

        {/* Bubble Box */}
        <div
          className={`relative rounded-2xl px-4 py-3 text-sm leading-relaxed transition-all shadow-2xs ${
            isUser
              ? 'bg-indigo-600 text-white rounded-br-xs'
              : 'bg-white text-slate-900 border border-slate-200/90 rounded-bl-xs'
          }`}
        >
          {/* Text Content */}
          {message.text && (
            <p className="whitespace-pre-wrap break-words">{message.text}</p>
          )}

          {/* Embedded Inline Interactive Cards */}
          {message.reviewData && (
            <div className="mt-2.5 w-full">
              <ReviewCard
                analysisData={message.reviewData}
                onConfirmed={(commitResult) => onReviewConfirmed && onReviewConfirmed(message.id, commitResult)}
              />
            </div>
          )}

          {message.identityDisambiguation && (
            <div className="mt-2.5 w-full">
              <IdentitySelectionCard
                targetName={message.identityDisambiguation.targetName}
                candidates={message.identityDisambiguation.candidates}
                onSelectCandidate={(cand) => onIdentityCandidateSelected && onIdentityCandidateSelected(message.id, cand)}
                onCreateNewPerson={() => onIdentityCreateNewPerson && onIdentityCreateNewPerson(message.id)}
              />
            </div>
          )}

          {message.answerData && (
            <div className="mt-2.5 w-full">
              <AnswerCard
                queryResult={message.answerData}
                onOpenPerson={onOpenPerson}
                onClarificationSelect={onClarificationSelect}
              />
            </div>
          )}

          {message.reminderData && (
            <div className="mt-2.5 w-full">
              <ReminderCard
                reminderData={message.reminderData}
                onConfirmed={(cmResult) => onReminderConfirmed && onReminderConfirmed(cmResult)}
              />
            </div>
          )}

          {/* Timestamp & Star status */}
          <div className={`flex items-center space-x-1.5 mt-1 text-[10px] ${isUser ? 'text-indigo-200 justify-end' : 'text-slate-400 justify-start'}`}>
            {message.isStarred && (
              <StarIcon className="w-3 h-3 text-amber-500 fill-amber-500" />
            )}
            {timestamp && <span>{timestamp}</span>}
          </div>
        </div>

        {/* Message Action Trigger Button (Visible on hover or active) */}
        <div className="relative shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            type="button"
            onClick={() => setShowMenu(!showMenu)}
            aria-label="Message options"
            className="p-1 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition"
          >
            <MoreVerticalIcon className="w-4 h-4" />
          </button>

          {/* Message Context Menu */}
          {showMenu && (
            <div
              className={`absolute bottom-full mb-1 z-30 w-36 bg-white rounded-xl shadow-lg border border-slate-200 py-1 text-xs animate-in fade-in zoom-in-95 duration-150 ${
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
                  className="w-full px-3 py-1.5 flex items-center space-x-2 text-slate-700 hover:bg-slate-100 text-left"
                >
                  <MessageSquareIcon className="w-3.5 h-3.5 text-slate-500" />
                  <span>Reply</span>
                </button>
              )}

              {onRemindMe && message.text && (
                <button
                  type="button"
                  onClick={() => {
                    onRemindMe(message);
                    setShowMenu(false);
                  }}
                  className="w-full px-3 py-1.5 flex items-center space-x-2 text-slate-700 hover:bg-slate-100 text-left"
                >
                  <ClockIcon className="w-3.5 h-3.5 text-indigo-500" />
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
                  className="w-full px-3 py-1.5 flex items-center space-x-2 text-slate-700 hover:bg-slate-100 text-left"
                >
                  <StarIcon className={`w-3.5 h-3.5 ${message.isStarred ? 'text-amber-500 fill-amber-500' : 'text-slate-400'}`} />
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
                  className="w-full px-3 py-1.5 flex items-center space-x-2 text-slate-700 hover:bg-slate-100 text-left"
                >
                  <EditIcon className="w-3.5 h-3.5 text-slate-500" />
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
                  className="w-full px-3 py-1.5 flex items-center space-x-2 text-rose-600 hover:bg-rose-50 text-left"
                >
                  <TrashIcon className="w-3.5 h-3.5 text-rose-500" />
                  <span>Delete</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
