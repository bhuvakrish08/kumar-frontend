'use client';

import { useState, useMemo, useCallback, memo } from 'react';
import { m } from 'framer-motion';
import { apiFetch } from '@/lib/api';
import PersonAvatar from '../people/PersonAvatar';
import { PageHeader, TabNavigation, StatusBadge, EmptyState, LoadingSkeleton } from '../ui/Surface';
import { Modal } from '../ui/Overlay';
import { FormField } from '../ui/FormControls';
import { PrimaryButton, SecondaryButton } from '../ui/Button';
import { FIELD_INPUT_CLASS as INPUT_CLASS } from '@/lib/constants';
import { formatContactName } from '@/lib/formatters';
import {
  CalendarIcon,
  CheckIcon,
  PlusIcon,
  ArrowUpRightIcon,
  TrashIcon,
  EditIcon,
  CheckCircleIcon,
  FlagIcon
} from '../common/Icons';

const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];
const STATUSES = ['PENDING', 'OPEN', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'];

function priorityTone(priority) {
  switch (String(priority || 'MEDIUM').toUpperCase()) {
    case 'URGENT':
      return 'danger';
    case 'HIGH':
      return 'warning';
    case 'LOW':
      return 'neutral';
    default:
      return 'info';
  }
}

function isOverdue(cm) {
  if (cm.status === 'COMPLETED' || cm.status === 'CANCELLED') return false;
  const dStr = cm.due_date || cm.due_time;
  if (!dStr) return false;
  const due = new Date(dStr);
  if (isNaN(due.getTime())) return false;
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  return due < todayStart;
}

function formatDueDate(dStr) {
  if (!dStr) return 'No due date';
  const d = new Date(dStr);
  if (isNaN(d.getTime())) return dStr;
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

const TodoRow = memo(function TodoRow({ cm, isUpdating, onToggleStatus, onEditModal, onDelete, onOpenPerson }) {
  const isCompleted = cm.status === 'COMPLETED' || cm.status === 'CANCELLED';
  const overdue = isOverdue(cm);
  const personName = formatContactName(cm) || null;

  return (
    <div
      className={`px-4 py-3.5 flex items-start justify-between gap-3 hover:bg-[#F8FAFC]/80 transition-colors ${
        isCompleted ? 'opacity-70' : ''
      }`}
    >
      <div className="flex items-start gap-3 min-w-0 flex-1">
        <m.button
          type="button"
          whileTap={{ scale: 0.9 }}
          onClick={() => onToggleStatus(cm)}
          disabled={isUpdating}
          aria-label="Toggle task completion"
          className={`mt-0.5 w-[18px] h-[18px] rounded-[5px] border flex items-center justify-center transition-colors shrink-0 ${
            isCompleted
              ? 'bg-[#16A36A] border-[#16A36A] text-white'
              : 'border-[#CBD5E1] hover:border-[#0F2A4A] bg-white text-transparent'
          }`}
        >
          <CheckIcon className="w-3 h-3 stroke-[2.5]" />
        </m.button>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={`text-[13.5px] font-medium leading-snug ${
                isCompleted ? 'line-through text-[#94A3B8]' : 'text-[#0F172A]'
              }`}
            >
              {cm.title}
            </span>

            {cm.priority && (
              <StatusBadge tone={priorityTone(cm.priority)}>
                <FlagIcon className="w-2.5 h-2.5" />
                <span>{cm.priority}</span>
              </StatusBadge>
            )}

            {cm.status === 'IN_PROGRESS' && (
              <StatusBadge tone="accent">In Progress</StatusBadge>
            )}
          </div>

          {(cm.description || cm.details) && (
            <p className="text-[12.5px] text-[#475569] mt-1 line-clamp-2">
              {cm.description || cm.details}
            </p>
          )}

          <div className="flex items-center gap-3 text-[12px] text-[#475569] mt-1.5 flex-wrap">
            {personName && (
              <button
                type="button"
                onClick={() =>
                  onOpenPerson &&
                  onOpenPerson({
                    id: cm.contact_id,
                    first_name: cm.first_name,
                    last_name: cm.last_name,
                    company_name: cm.company_name
                  })
                }
                className="inline-flex items-center gap-1.5 font-medium text-[#0F2A4A] hover:underline"
              >
                <PersonAvatar name={personName} size="xs" />
                <span>{personName}</span>
                {cm.company_name && (
                  <span className="text-[#94A3B8] font-normal">· {cm.company_name}</span>
                )}
                <ArrowUpRightIcon className="w-3 h-3" />
              </button>
            )}

            <span
              className={`inline-flex items-center gap-1 text-[11.5px] ${
                overdue ? 'text-[#DC2626] font-medium' : 'text-[#94A3B8]'
              }`}
            >
              <CalendarIcon className="w-3 h-3" />
              <span>
                {overdue ? 'Overdue · ' : ''}
                {formatDueDate(cm.due_date || cm.due_time)}
              </span>
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={() => onEditModal(cm)}
          className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#0F2A4A] hover:bg-[#F1F5F9] transition-colors"
          title="Edit task"
          aria-label="Edit task"
        >
          <EditIcon className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onDelete(cm.id)}
          className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#DC2626] hover:bg-[#FEF2F2] transition-colors"
          title="Delete task"
          aria-label="Delete task"
        >
          <TrashIcon className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
});

function TodoModule({
  commitments = [],
  contacts = [],
  loading = false,
  onCommitmentCreated = null,
  onCommitmentUpdated = null,
  onCommitmentDeleted = null,
  onOpenPerson = null,
  onBackToChats = null,
  className = ''
}) {
  const [tab, setTab] = useState('today');
  const [updatingId, setUpdatingId] = useState(null);

  // Unified Add / Edit Modal State
  const [modalMode, setModalMode] = useState(null); // null | 'create' | 'edit'
  const [editingTaskId, setEditingTaskId] = useState(null);
  const [formTitle, setFormTitle] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formPriority, setFormPriority] = useState('MEDIUM');
  const [formStatus, setFormStatus] = useState('PENDING');
  const [formDueDate, setFormDueDate] = useState('');
  const [formContactId, setFormContactId] = useState('');
  const [formSaving, setFormSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const categorized = useMemo(() => {
    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);

    const res = { today: [], upcoming: [], completed: [] };
    commitments.forEach((cm) => {
      if (cm.status === 'COMPLETED' || cm.status === 'CANCELLED') {
        res.completed.push(cm);
      } else {
        const dueStr = cm.due_date || cm.due_time;
        if (!dueStr) {
          res.today.push(cm);
        } else {
          const dueDate = new Date(dueStr);
          if (isNaN(dueDate.getTime()) || dueDate <= todayEnd) {
            res.today.push(cm);
          } else {
            res.upcoming.push(cm);
          }
        }
      }
    });
    return res;
  }, [commitments]);

  const openCreateModal = () => {
    setModalMode('create');
    setEditingTaskId(null);
    setFormTitle('');
    setFormDescription('');
    setFormPriority('MEDIUM');
    setFormStatus('PENDING');
    setFormDueDate('');
    setFormContactId('');
    setFormError('');
  };

  const openEditModal = useCallback((cm) => {
    setModalMode('edit');
    setEditingTaskId(cm.id);
    setFormTitle(cm.title || '');
    setFormDescription(cm.description || cm.details || '');
    setFormPriority(cm.priority || 'MEDIUM');
    setFormStatus(cm.status || 'PENDING');
    const dStr = cm.due_date || cm.due_time;
    setFormDueDate(dStr ? String(dStr).slice(0, 10) : '');
    setFormContactId(cm.contact_id ? String(cm.contact_id) : '');
    setFormError('');
  }, []);

  const closeModal = () => {
    setModalMode(null);
    setEditingTaskId(null);
    setFormError('');
  };

  const handleSaveModal = async (e) => {
    e.preventDefault();
    if (!formTitle.trim()) {
      setFormError('Task title is required.');
      return;
    }

    try {
      setFormSaving(true);
      setFormError('');
      const dueIso = formDueDate ? new Date(`${formDueDate}T09:00:00`).toISOString() : null;

      if (modalMode === 'create') {
        const created = await apiFetch('/tasks', {
          method: 'POST',
          body: JSON.stringify({
            title: formTitle.trim(),
            description: formDescription.trim() || null,
            priority: formPriority,
            due_date: dueIso,
            due_time: dueIso,
            contact_id: formContactId || null,
            status: 'PENDING'
          })
        });
        if (onCommitmentCreated && created) onCommitmentCreated(created);
      } else if (modalMode === 'edit' && editingTaskId) {
        const updated = await apiFetch(`/tasks/${editingTaskId}`, {
          method: 'PATCH',
          body: JSON.stringify({
            title: formTitle.trim(),
            description: formDescription.trim() || null,
            priority: formPriority,
            status: formStatus,
            due_date: dueIso,
            due_time: dueIso,
            contact_id: formContactId || null
          })
        });
        if (onCommitmentUpdated && updated) onCommitmentUpdated(updated);
      }
      closeModal();
    } catch (err) {
      setFormError(err.message || 'Failed to save task.');
    } finally {
      setFormSaving(false);
    }
  };

  const handleToggleStatus = useCallback(async (cm) => {
    if (updatingId) return;
    try {
      setUpdatingId(cm.id);
      const isDone = cm.status === 'COMPLETED';
      const updated = isDone
        ? await apiFetch(`/tasks/${cm.id}`, {
            method: 'PATCH',
            body: JSON.stringify({ status: 'PENDING' })
          })
        : await apiFetch(`/tasks/${cm.id}/complete`, { method: 'PATCH' });

      if (onCommitmentUpdated && updated) onCommitmentUpdated(updated);
    } catch (err) {
      console.error('Failed to update task:', err);
    } finally {
      setUpdatingId(null);
    }
  }, [updatingId, onCommitmentUpdated]);

  const handleDelete = useCallback(async (cmId) => {
    if (!confirm('Delete this task?')) return;
    try {
      await apiFetch(`/tasks/${cmId}`, { method: 'DELETE' });
      if (onCommitmentDeleted) onCommitmentDeleted(cmId);
    } catch (err) {
      console.error('Failed to delete task:', err);
    }
  }, [onCommitmentDeleted]);

  const activeList = categorized[tab] || [];

  return (
    <div className={`flex flex-col h-full bg-[#F8FAFC] w-full ${className}`}>
      <PageHeader
        title="To-do & Follow-ups"
        subtitle={`${categorized.today.length} due today · ${categorized.upcoming.length} upcoming`}
        leading={
          onBackToChats ? (
            <button
              type="button"
              onClick={onBackToChats}
              className="md:hidden w-7 h-7 rounded-lg bg-[#0F2A4A] text-white flex items-center justify-center font-bold text-xs shrink-0"
              title="Back to Recent Chats"
            >
              D
            </button>
          ) : null
        }
        actions={
          <PrimaryButton onClick={openCreateModal} className="px-3.5 py-1.5 text-[12.5px]">
            <PlusIcon className="w-3.5 h-3.5" />
            <span>Add Task</span>
          </PrimaryButton>
        }
      />

      <TabNavigation
        activeTab={tab}
        onChange={setTab}
        layoutId="todoTabUnderline"
        tabs={[
          { id: 'today', label: 'Today / Due', count: categorized.today.length },
          { id: 'upcoming', label: 'Upcoming', count: categorized.upcoming.length },
          { id: 'completed', label: 'Completed', count: categorized.completed.length }
        ]}
      />

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto scrollbar-thin">
        <div className="max-w-5xl mx-auto px-3 sm:px-6 py-5 pb-20 md:pb-8">
          {loading ? (
            <LoadingSkeleton rows={4} />
          ) : activeList.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-2xs">
              <EmptyState
                icon={<CheckCircleIcon className="w-5 h-5" />}
                title={
                  tab === 'today'
                    ? 'All caught up for today'
                    : tab === 'upcoming'
                    ? 'No upcoming tasks'
                    : 'No completed tasks yet'
                }
                description={
                  tab === 'today'
                    ? 'Create a follow-up task manually or ask Dossier to remind you about someone.'
                    : 'Tasks scheduled for future dates appear here.'
                }
                action={
                  tab !== 'completed' ? (
                    <PrimaryButton onClick={openCreateModal} className="text-[12.5px]">
                      <PlusIcon className="w-3.5 h-3.5" />
                      <span>Add Task</span>
                    </PrimaryButton>
                  ) : null
                }
              />
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-2xs divide-y divide-[#F1F5F9] overflow-hidden">
              {activeList.map((cm) => (
                <TodoRow
                  key={cm.id}
                  cm={cm}
                  isUpdating={updatingId === cm.id}
                  onToggleStatus={handleToggleStatus}
                  onEditModal={openEditModal}
                  onDelete={handleDelete}
                  onOpenPerson={onOpenPerson}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Add / Edit Task Modal */}
      <Modal
        isOpen={Boolean(modalMode)}
        onClose={closeModal}
        title={modalMode === 'edit' ? 'Edit Task' : 'New Follow-up Task'}
        subtitle={modalMode === 'edit' ? 'Update task schedule, priority, or status' : 'Schedule a follow-up or personal reminder'}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSaveModal} className="p-5 space-y-4">
          {formError && (
            <div className="p-3 rounded-[10px] bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] text-[12.5px] font-medium">
              {formError}
            </div>
          )}

          <FormField label="Task Title" required>
            <input
              type="text"
              required
              autoFocus
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder="e.g. Send Q3 partnership proposal to Priya"
              className={INPUT_CLASS}
            />
          </FormField>

          <FormField label="Description / Context">
            <textarea
              rows={2}
              value={formDescription}
              onChange={(e) => setFormDescription(e.target.value)}
              placeholder="Optional notes or meeting context..."
              className="w-full text-[13px] p-3 bg-white border border-[#E2E8F0] rounded-[10px] text-[#0F172A] placeholder-[#94A3B8] focus:border-[#0F2A4A] focus:outline-none resize-none"
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <FormField label="Linked Contact">
              <select
                value={formContactId}
                onChange={(e) => setFormContactId(e.target.value)}
                className={INPUT_CLASS}
              >
                <option value="">No linked contact</option>
                {contacts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {`${c.first_name || ''} ${c.last_name || ''}`.trim()}
                    {c.company_name ? ` (${c.company_name})` : ''}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label="Due Date">
              <input
                type="date"
                value={formDueDate}
                onChange={(e) => setFormDueDate(e.target.value)}
                className={INPUT_CLASS}
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <FormField label="Priority">
              <select
                value={formPriority}
                onChange={(e) => setFormPriority(e.target.value)}
                className={INPUT_CLASS}
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </FormField>

            {modalMode === 'edit' && (
              <FormField label="Status">
                <select
                  value={formStatus}
                  onChange={(e) => setFormStatus(e.target.value)}
                  className={INPUT_CLASS}
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </FormField>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#F1F5F9]">
            <SecondaryButton onClick={closeModal} disabled={formSaving}>
              Cancel
            </SecondaryButton>
            <PrimaryButton type="submit" loading={formSaving} disabled={!formTitle.trim()}>
              {modalMode === 'edit' ? 'Save Task' : 'Create Task'}
            </PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default memo(TodoModule);
