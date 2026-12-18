'use client';

import { useState, useMemo, memo } from 'react';
import { PlusIcon, EditIcon, ArchiveIcon, MessageSquareIcon } from '../common/Icons';
import { SearchInput } from '../ui/FormControls';
import { EmptyState } from '../ui/Surface';
import { formatRelativeTime } from '@/lib/formatters';

const ConversationRow = memo(function ConversationRow({
  conv,
  isActive,
  isEditing,
  editTitle,
  onEditTitleChange,
  onStartEdit,
  onSubmitRename,
  onCancelEdit,
  onSelectConversation,
  onArchiveConversation
}) {
  const timeLabel = formatRelativeTime(conv.updatedAt || conv.createdAt);

  return (
    <div
      onClick={() => onSelectConversation && onSelectConversation(conv.id)}
      className={`group px-2.5 py-2.5 my-0.5 rounded-[10px] flex items-start justify-between cursor-pointer transition-colors duration-150 ${
        isActive
          ? 'bg-[#F1F5F9]/70 text-[#0F172A]'
          : 'hover:bg-[#F8FAFC] text-[#0F172A]'
      }`}
    >
      <div className="flex items-start gap-2.5 min-w-0 flex-1">
        <div
          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
            isActive ? 'bg-[#0F2A4A] text-white' : 'bg-[#F1F5F9] text-[#475569]'
          }`}
        >
          <MessageSquareIcon className="w-3.5 h-3.5" />
        </div>

        {isEditing ? (
          <input
            type="text"
            value={editTitle}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => onEditTitleChange(e.target.value)}
            onBlur={() => onSubmitRename(conv.id)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') onSubmitRename(conv.id);
              if (e.key === 'Escape') onCancelEdit();
            }}
            autoFocus
            className="w-full text-[13px] bg-white border border-[#0F2A4A] rounded-lg px-2 py-1 focus:outline-none"
          />
        ) : (
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span
                className={`text-[13px] truncate ${
                  isActive ? 'font-semibold text-[#0F172A]' : 'font-medium text-[#0F172A]'
                }`}
              >
                {conv.title || 'Global Dossier'}
              </span>
              {timeLabel && (
                <span className="text-[11px] text-[#94A3B8] shrink-0 tabular-nums">
                  {timeLabel}
                </span>
              )}
            </div>

            <p className="text-[12px] text-[#475569] truncate mt-0.5">
              {conv.lastMessage || 'Open conversation history'}
            </p>
          </div>
        )}
      </div>

      {!isEditing && (
        <div className="flex items-center gap-0.5 opacity-80 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity shrink-0 ml-1.5 mt-0.5">
          {onStartEdit && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onStartEdit(conv);
              }}
              className="p-1 rounded-md hover:bg-[#E2E8F0] text-[#94A3B8] hover:text-[#0F2A4A]"
              title="Rename conversation"
            >
              <EditIcon className="w-3.5 h-3.5" />
            </button>
          )}
          {onArchiveConversation && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onArchiveConversation(conv.id);
              }}
              className="p-1 rounded-md hover:bg-[#FEF2F2] text-[#94A3B8] hover:text-[#DC2626]"
              title="Archive conversation"
            >
              <ArchiveIcon className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}
    </div>
  );
});

function ConversationList({
  conversations = [],
  activeConversationId = 'new',
  activeContactId = null,
  onSelectConversation,
  onNewConversation = null,
  onRenameConversation = null,
  onArchiveConversation = null,
  className = ''
}) {
  const [filterQuery, setFilterQuery] = useState('');
  const [editingConvId, setEditingConvId] = useState(null);
  const [editTitle, setEditTitle] = useState('');

  const filteredConversations = useMemo(() => {
    if (!filterQuery.trim()) return conversations;
    const q = filterQuery.toLowerCase().trim();
    return conversations.filter((c) =>
      String(c.title || '').toLowerCase().includes(q) ||
      String(c.lastMessage || '').toLowerCase().includes(q)
    );
  }, [conversations, filterQuery]);

  const submitRename = (convId) => {
    const clean = editTitle.trim();
    setEditingConvId(null);
    if (clean && onRenameConversation) {
      onRenameConversation(convId, clean);
    }
  };

  return (
    <div className={`flex flex-col h-full bg-white select-none ${className}`}>
      {/* Header */}
      <div className="h-16 px-4 border-b border-[#E2E8F0] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="md:hidden w-7 h-7 rounded-lg bg-[#0F2A4A] text-white flex items-center justify-center font-bold text-xs shrink-0">
            D
          </div>
          <h3 className="text-[15px] font-semibold text-[#0F172A] tracking-[-0.01em] truncate">
            Recent Chats
          </h3>
          <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#F1F5F9] text-[#475569] shrink-0">
            {conversations.length}
          </span>
        </div>

        {onNewConversation && (
          <button
            type="button"
            onClick={onNewConversation}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[12px] font-medium rounded-lg bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#0F172A] transition-colors shrink-0"
            title="Start a new chat"
          >
            <PlusIcon className="w-3.5 h-3.5" />
            <span>New chat</span>
          </button>
        )}
      </div>

      {/* Search */}
      <div className="p-3 border-b border-[#F1F5F9] bg-white shrink-0">
        <SearchInput
          value={filterQuery}
          onChange={(e) => setFilterQuery(e.target.value)}
          onClear={() => setFilterQuery('')}
          placeholder="Search recent chats..."
        />
      </div>

      {/* Recent Chats List */}
      <div className="flex-1 overflow-y-auto px-2 py-2 scrollbar-thin pb-24 md:pb-3">
        {filteredConversations.length === 0 ? (
          <EmptyState
            icon={<MessageSquareIcon className="w-5 h-5" />}
            title={filterQuery ? 'No matching chats' : 'No recent chats yet'}
            description={
              filterQuery
                ? `No conversations matched "${filterQuery}".`
                : 'Start a conversation with Dossier to capture notes, tasks, and contacts.'
            }
            action={
              !filterQuery && onNewConversation ? (
                <button
                  type="button"
                  onClick={onNewConversation}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] bg-[#0F2A4A] hover:bg-[#0A1E36] text-white text-[12.5px] font-medium transition-colors"
                >
                  <PlusIcon className="w-3.5 h-3.5" />
                  <span>Start New Chat</span>
                </button>
              ) : null
            }
          />
        ) : (
          <div className="divide-y divide-[#F1F5F9]">
            {filteredConversations.map((conv) => (
              <ConversationRow
                key={conv.id}
                conv={conv}
                isActive={!activeContactId && String(activeConversationId || '') === String(conv.id)}
                isEditing={editingConvId === conv.id}
                editTitle={editingConvId === conv.id ? editTitle : ''}
                onEditTitleChange={setEditTitle}
                onStartEdit={
                  onRenameConversation
                    ? (target) => {
                        setEditingConvId(target.id);
                        setEditTitle(target.title || '');
                      }
                    : null
                }
                onSubmitRename={submitRename}
                onCancelEdit={() => setEditingConvId(null)}
                onSelectConversation={onSelectConversation}
                onArchiveConversation={onArchiveConversation}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default memo(ConversationList);
