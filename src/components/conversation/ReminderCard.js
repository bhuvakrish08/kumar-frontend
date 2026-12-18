'use client';

import { useState } from 'react';
import { apiFetch } from '@/lib/api';
import PersonAvatar from '../people/PersonAvatar';
import { CalendarIcon, ClockIcon, CheckIcon, CheckCircleIcon, EditIcon, AlertCircleIcon } from '../common/Icons';
import { StatusBadge } from '../ui/Surface';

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
  const [contactName] = useState(reminderData?.contactName || '');
  const [dueDateText, setDueDateText] = useState(reminderData?.dueDateText || 'Tomorrow');
  const [dueTime] = useState(reminderData?.dueTime || '');

  const handleConfirm = async () => {
    if (committing || committed) return;

    try {
      setCommitting(true);
      setErrorMsg('');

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
      <div className="p-3.5 rounded-xl bg-[#ECFDF5] border border-[#BBF7D0] text-[#0F172A]">
        <div className="flex items-center gap-2 text-[12.5px] font-semibold text-[#15803D] mb-0.5">
          <CheckCircleIcon className="w-4 h-4 text-[#16A36A] shrink-0" />
          <span>Reminder scheduled in To-dos</span>
        </div>
        <p className="text-[12px] text-[#475569] ml-6">
          &ldquo;{title}&rdquo; {dueDateText ? `(${dueDateText})` : ''} saved.
        </p>
      </div>
    );
  }

  return (
    <div className={`p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3 ${className}`}>
      <div className="flex items-center justify-between pb-2.5 border-b border-[#E2E8F0]">
        <div className="flex items-center gap-2">
          <StatusBadge tone="warning">Reminder Preview</StatusBadge>
          <span className="text-[11.5px] text-[#475569]">Follow-up</span>
        </div>

        <button
          type="button"
          onClick={() => setIsEditing(!isEditing)}
          className="text-[12px] text-[#475569] hover:text-[#0F2A4A] inline-flex items-center gap-1"
        >
          <EditIcon className="w-3.5 h-3.5" />
          <span>{isEditing ? 'Done' : 'Edit'}</span>
        </button>
      </div>

      <div className="flex items-start gap-3">
        {contactName ? (
          <PersonAvatar name={contactName} size="md" />
        ) : (
          <div className="w-9 h-9 rounded-full bg-white text-[#0F172A] flex items-center justify-center shrink-0 border border-[#E2E8F0]">
            <ClockIcon className="w-4 h-4" />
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
                className="w-full text-[13px] border border-[#E2E8F0] bg-white rounded-lg px-2.5 py-1.5 focus:border-[#0F2A4A] focus:outline-none font-medium"
              />
              <input
                type="text"
                value={dueDateText}
                onChange={(e) => setDueDateText(e.target.value)}
                placeholder="e.g. Tomorrow at 3pm"
                className="w-full text-[12px] border border-[#E2E8F0] bg-white rounded-lg px-2.5 py-1.5 focus:border-[#0F2A4A] focus:outline-none"
              />
            </div>
          ) : (
            <div>
              <h4 className="text-[13.5px] font-semibold text-[#0F172A] truncate">{title}</h4>
              <p className="text-[12px] text-[#475569] truncate">
                {contactName ? `For ${contactName}` : 'Personal follow-up'}
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 text-[12px] text-[#475569] bg-white px-3 py-2 rounded-lg border border-[#E2E8F0]">
        <CalendarIcon className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
        <span className="truncate">Due: {dueDateText || 'Scheduled'}</span>
      </div>

      {errorMsg && (
        <div className="p-2 rounded-lg bg-[#FEF2F2] text-[#DC2626] text-[12px] flex items-center gap-1.5">
          <AlertCircleIcon className="w-3.5 h-3.5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="flex items-center justify-end gap-2 pt-1">
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            disabled={committing}
            className="px-3 py-1.5 rounded-lg text-[12px] font-medium text-[#475569] hover:text-[#0F2A4A] transition"
          >
            Cancel
          </button>
        )}

        <button
          type="button"
          onClick={handleConfirm}
          disabled={committing || !title.trim()}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0F2A4A] hover:bg-[#0A1E36] text-white text-[12px] font-medium transition disabled:opacity-50"
        >
          <CheckIcon className="w-3.5 h-3.5" />
          <span>{committing ? 'Saving...' : 'Confirm'}</span>
        </button>
      </div>
    </div>
  );
}
