'use client';

import { useState, useMemo } from 'react';
import PersonAvatar from '../people/PersonAvatar';
import { CheckCircleIcon, ClockIcon, CalendarIcon, CheckIcon, PlusIcon, ChevronRightIcon, ArrowUpRightIcon, TrashIcon } from '../common/Icons';

export default function TodoModule({
  commitments = [],
  loading = false,
  onCommitmentUpdated = null,
  onCommitmentDeleted = null,
  onOpenPerson = null,
  className = ''
}) {
  const [tab, setTab] = useState('today'); // 'today' | 'upcoming' | 'completed'
  const [updatingId, setUpdatingId] = useState(null);

  const categorized = useMemo(() => {
    const today = new Date();
    today.setHours(23, 59, 59, 999);

    const res = {
      today: [],
      upcoming: [],
      completed: []
    };

    commitments.forEach((cm) => {
      if (cm.status === 'COMPLETED') {
        res.completed.push(cm);
      } else {
        if (!cm.due_time) {
          res.today.push(cm);
        } else {
          const dueDate = new Date(cm.due_time);
          if (isNaN(dueDate.getTime()) || dueDate <= today) {
            res.today.push(cm);
          } else {
            res.upcoming.push(cm);
          }
        }
      }
    });

    return res;
  }, [commitments]);

  const handleToggleStatus = async (cm) => {
    if (updatingId) return;

    try {
      setUpdatingId(cm.id);
      const newStatus = cm.status === 'COMPLETED' ? 'OPEN' : 'COMPLETED';

      const { apiFetch } = await import('@/lib/api');
      const updated = await apiFetch(`/commitments/${cm.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: newStatus })
      });

      if (onCommitmentUpdated) {
        onCommitmentUpdated(updated);
      }
    } catch (err) {
      console.error('Failed to update commitment:', err);
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDelete = async (cmId) => {
    if (!confirm('Delete this commitment?')) return;
    try {
      const { apiFetch } = await import('@/lib/api');
      await apiFetch(`/commitments/${cmId}`, { method: 'DELETE' });
      if (onCommitmentDeleted) {
        onCommitmentDeleted(cmId);
      }
    } catch (err) {
      console.error('Failed to delete commitment:', err);
    }
  };

  const activeList = categorized[tab] || [];

  const formatDueDate = (dStr) => {
    if (!dStr) return 'No due date';
    const d = new Date(dStr);
    if (isNaN(d.getTime())) return dStr;
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  };

  return (
    <div className={`flex flex-col h-full bg-white ${className}`}>
      {/* Header (Aligned at h-16) */}
      <div className="h-16 px-4 sm:px-6 border-b border-slate-200/80 flex items-center justify-between shrink-0">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-slate-900">Follow-ups & Commitments</h3>
          <p className="text-[11px] sm:text-xs text-slate-500">
            {categorized.today.length} due today · {categorized.upcoming.length} upcoming
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-100 px-3 sm:px-4 bg-slate-50/50 text-xs font-semibold space-x-2 sm:space-x-4 overflow-x-auto scrollbar-none">
        <button
          type="button"
          onClick={() => setTab('today')}
          className={`py-3 px-1 border-b-2 transition shrink-0 ${
            tab === 'today'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          Today / Due ({categorized.today.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('upcoming')}
          className={`py-3 px-1 border-b-2 transition shrink-0 ${
            tab === 'upcoming'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          Upcoming ({categorized.upcoming.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('completed')}
          className={`py-3 px-1 border-b-2 transition shrink-0 ${
            tab === 'completed'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          Completed ({categorized.completed.length})
        </button>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-2.5 scrollbar-thin pb-20 md:pb-4">
        {loading ? (
          <div className="p-4 space-y-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-16 bg-slate-100 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : activeList.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-400">
            {tab === 'today'
              ? 'All clear for today! No pending follow-ups.'
              : tab === 'upcoming'
              ? 'No upcoming scheduled tasks.'
              : 'No completed tasks yet.'}
          </div>
        ) : (
          activeList.map((cm) => {
            const isCompleted = cm.status === 'COMPLETED';
            const personName = cm.first_name || cm.last_name
              ? `${cm.first_name || ''} ${cm.last_name || ''}`.trim()
              : null;

            return (
              <div
                key={cm.id}
                className={`p-3.5 rounded-xl border transition shadow-2xs flex items-start justify-between gap-3 ${
                  isCompleted
                    ? 'bg-slate-50/70 border-slate-200 text-slate-500'
                    : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-start space-x-3 min-w-0 flex-1">
                  {/* Status Toggle Checkbox */}
                  <button
                    type="button"
                    onClick={() => handleToggleStatus(cm)}
                    disabled={updatingId === cm.id}
                    className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center transition shrink-0 ${
                      isCompleted
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'border-slate-300 hover:border-indigo-500 bg-white text-transparent'
                    }`}
                  >
                    <CheckIcon className="w-3.5 h-3.5 stroke-2" />
                  </button>

                  <div className="min-w-0 flex-1">
                    <span className={`block text-xs font-bold leading-snug truncate ${isCompleted ? 'line-through text-slate-400' : 'text-slate-900'}`}>
                      {cm.title}
                    </span>

                    {/* Metadata & Person link */}
                    <div className="flex items-center space-x-2 text-[11px] text-slate-500 mt-1 flex-wrap gap-y-1">
                      {personName && (
                        <button
                          type="button"
                          onClick={() => onOpenPerson && onOpenPerson({ id: cm.contact_id, first_name: cm.first_name, last_name: cm.last_name, company_name: cm.company_name })}
                          className="inline-flex items-center space-x-1 font-semibold text-indigo-600 hover:text-indigo-800 transition"
                        >
                          <PersonAvatar name={personName} size="xs" />
                          <span>{personName}</span>
                          <ArrowUpRightIcon className="w-3 h-3 text-indigo-400" />
                        </button>
                      )}

                      <span className="flex items-center space-x-1 text-slate-400">
                        <CalendarIcon className="w-3 h-3" />
                        <span>{formatDueDate(cm.due_time)}</span>
                      </span>
                    </div>

                    {cm.details && (
                      <p className="text-[11px] text-slate-500 mt-1 whitespace-pre-wrap">
                        {cm.details}
                      </p>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleDelete(cm.id)}
                  className="p-1 rounded-md text-slate-300 hover:text-rose-600 hover:bg-rose-50 transition shrink-0"
                  title="Delete commitment"
                >
                  <TrashIcon className="w-4 h-4" />
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
