'use client';

import { useState } from 'react';
import PersonAvatar from '../people/PersonAvatar';
import { CalendarIcon, ClockIcon, CheckIcon, CheckCircleIcon, EditIcon, AlertCircleIcon } from '../common/Icons';

export default function ReminderCard({
  reminderData,
  onConfirmed,
  onDismiss,
  className = ''
}) {
  const [committing, setCommitting] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [committed, setCommitted] = useState(reminderData?.isSaved || false);
  const [errorMsg, setErrorMsg] = useState('');

  const [title, setTitle] = useState(reminderData?.title || 'Follow up');
  const [contactName, setContactName] = useState(reminderData?.contactName || '');
  const [dueDateText, setDueDateText] = useState(reminderData?.dueDateText || 'Tomorrow');
  const [dueTime, setDueTime] = useState(reminderData?.dueTime || '');

  const handleConfirm = async () => {
    if (committing || committed) return;

    try {
      setCommitting(true);
      setErrorMsg('');

      const { apiFetch } = await import('@/lib/api');
      const payload = {
        title: title.trim(),
        details: contactName ? `Regarding ${contactName}` : null,
        due_time: dueTime || null,
        contact_id: reminderData?.contactId || null,
        type: 'follow_up'
      };

      const result = await apiFetch('/commitments', {
        method: 'POST',
        body: JSON.stringify(payload)
      });

      setCommitted(true);
      if (onConfirmed) {
        onConfirmed(result);
      }
    } catch (err) {
      console.error('Error creating reminder:', err);
      setErrorMsg(err.message || 'Failed to save reminder');
    } finally {
      setCommitting(false);
    }
  };

  if (committed) {
    return (
      <div className="p-3.5 rounded-2xl bg-indigo-50/90 border border-indigo-200 text-indigo-900 shadow-2xs animate-in fade-in duration-200">
        <div className="flex items-center space-x-2 text-xs font-bold mb-0.5">
          <CheckCircleIcon className="w-4 h-4 text-indigo-600 shrink-0" />
          <span>Reminder Scheduled in To-dos</span>
        </div>
        <p className="text-xs text-indigo-800 ml-6">
          &ldquo;{title}&rdquo; {dueDateText ? `(${dueDateText})` : ''} was saved to your active commitments.
        </p>
      </div>
    );
  }

  return (
    <div className={`p-4 rounded-2xl bg-white border border-slate-200/90 shadow-sm transition-all ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-slate-100">
        <div className="flex items-center space-x-2">
          <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-900 border border-amber-200">
            Reminder Preview
          </span>
          <span className="text-[11px] text-slate-500 font-medium">To-do Follow-up</span>
        </div>

        <button
          type="button"
          onClick={() => setIsEditing(!isEditing)}
          className="text-xs text-slate-500 hover:text-indigo-600 inline-flex items-center space-x-1"
        >
          <EditIcon className="w-3.5 h-3.5" />
          <span>{isEditing ? 'Done' : 'Edit'}</span>
        </button>
      </div>

      {/* Task & Contact Info */}
      <div className="flex items-start space-x-3 mb-3">
        {contactName ? (
          <PersonAvatar name={contactName} size="md" />
        ) : (
          <div className="w-10 h-10 rounded-full bg-amber-50 text-amber-700 flex items-center justify-center shrink-0 border border-amber-200">
            <ClockIcon className="w-5 h-5" />
          </div>
        )}

        <div className="flex-1 min-w-0">
          {isEditing ? (
            <div className="space-y-1.5">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Task description"
                className="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-1 focus:ring-1 focus:ring-indigo-500 font-bold"
              />
              <input
                type="text"
                value={dueDateText}
                onChange={(e) => setDueDateText(e.target.value)}
                placeholder="e.g. Next Tuesday, Tomorrow at 3pm"
                className="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-1"
              />
            </div>
          ) : (
            <div>
              <h4 className="text-sm font-bold text-slate-900 truncate">{title}</h4>
              <p className="text-xs text-slate-500 truncate">
                {contactName ? `For ${contactName}` : 'Personal follow-up'}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Due Time Display & Quick Adjust */}
      <div className="flex items-center space-x-2 text-xs text-slate-700 bg-slate-50 p-2 rounded-xl border border-slate-100 mb-3">
        <CalendarIcon className="w-4 h-4 text-slate-400 shrink-0" />
        <span className="font-medium text-slate-800 truncate">Due: {dueDateText || 'Scheduled soon'}</span>
      </div>

      {/* Error */}
      {errorMsg && (
        <div className="mb-2 p-2 rounded-lg bg-rose-50 text-rose-700 text-xs flex items-center space-x-1.5">
          <AlertCircleIcon className="w-3.5 h-3.5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-100">
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            disabled={committing}
            className="px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-800 transition"
          >
            Cancel
          </button>
        )}

        <button
          type="button"
          onClick={handleConfirm}
          disabled={committing || !title.trim()}
          className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition shadow-2xs disabled:opacity-50"
        >
          {committing ? (
            <span>Saving...</span>
          ) : (
            <>
              <CheckIcon className="w-3.5 h-3.5" />
              <span>Confirm Reminder</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
