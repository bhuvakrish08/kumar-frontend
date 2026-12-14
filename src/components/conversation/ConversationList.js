'use client';

import { useState, useMemo } from 'react';
import PersonAvatar from '../people/PersonAvatar';
import { SearchIcon, ChevronRightIcon, PlusIcon, SendIcon } from '../common/Icons';

export default function ConversationList({
  contacts = [],
  recentInteractions = [],
  activeConversationId = 'global', // 'global' or contactId
  onSelectConversation,
  onNewEntry = null,
  onQuickMessage = null,
  className = ''
}) {
  const [filterQuery, setFilterQuery] = useState('');
  const [quickInput, setQuickInput] = useState('');

  const filteredContacts = useMemo(() => {
    if (!filterQuery.trim()) return contacts.slice(0, 25);
    const q = filterQuery.toLowerCase().trim();
    return contacts.filter((c) => {
      const name = `${c.first_name || ''} ${c.last_name || ''} ${c.nickname || ''}`.toLowerCase();
      const org = `${c.company_name || ''} ${c.job_title || ''}`.toLowerCase();
      const notes = `${c.met_context || ''} ${c.personal_notes || ''}`.toLowerCase();
      return name.includes(q) || org.includes(q) || notes.includes(q);
    });
  }, [contacts, filterQuery]);

  return (
    <div className={`flex flex-col h-full bg-white select-none ${className}`}>
      {/* Top Header (Aligned at h-16) */}
      <div className="h-16 px-4 border-b border-slate-200/80 flex items-center justify-between shrink-0">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Conversations</span>
        {onNewEntry && (
          <button
            type="button"
            onClick={onNewEntry}
            className="inline-flex items-center space-x-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200/60 transition shadow-2xs"
            title="Start a new relationship note"
          >
            <PlusIcon className="w-3.5 h-3.5" />
            <span>New</span>
          </button>
        )}
      </div>

      {/* Search Input Bar */}
      <div className="p-3 border-b border-slate-100 bg-slate-50/40">
        <div className="relative">
          <SearchIcon className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={filterQuery}
            onChange={(e) => setFilterQuery(e.target.value)}
            placeholder="Search people, memories, notes..."
            className="w-full text-xs bg-white border border-slate-200/90 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-100 rounded-xl pl-9 pr-8 py-2 text-slate-900 placeholder-slate-400 focus:outline-none transition shadow-2xs"
          />
          {filterQuery && (
            <button
              type="button"
              onClick={() => setFilterQuery('')}
              className="absolute right-2.5 top-2.5 text-xs text-slate-400 hover:text-slate-600"
            >
              ×
            </button>
          )}
        </div>
      </div>

      {/* Stream List */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1 scrollbar-thin pb-16 md:pb-2">
        {/* 1. Global Assistant Pinned at Top */}
        <div
          onClick={() => onSelectConversation && onSelectConversation('global', null)}
          className={`p-2.5 rounded-xl flex items-center justify-between cursor-pointer transition ${
            activeConversationId === 'global'
              ? 'bg-indigo-50/90 text-indigo-950 ring-1 ring-indigo-200/80 shadow-2xs font-semibold'
              : 'hover:bg-slate-50 text-slate-700'
          }`}
        >
          <div className="flex items-center space-x-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-indigo-700 text-white flex items-center justify-center font-extrabold text-sm shadow-2xs shrink-0">
              D
            </div>
            <div className="min-w-0">
              <div className="flex items-center space-x-1.5">
                <span className={`text-xs truncate ${activeConversationId === 'global' ? 'font-bold text-indigo-950' : 'font-semibold text-slate-900'}`}>
                  Global Dossier
                </span>
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              </div>
              <p className="text-[11px] text-slate-500 truncate">
                Universal Relationship Assistant
              </p>
            </div>
          </div>
          <ChevronRightIcon className="w-4 h-4 text-slate-300 shrink-0" />
        </div>

        {/* Section Header: People */}
        <div className="px-2 pt-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
          People ({filteredContacts.length})
        </div>

        {/* Contacts Threads */}
        {filteredContacts.length === 0 ? (
          <div className="p-4 text-center text-xs text-slate-400">
            No contacts found.
          </div>
        ) : (
          filteredContacts.map((c) => {
            const fullName = `${c.first_name || ''} ${c.last_name || ''}`.trim() || c.nickname || c.company_name || 'Contact';
            const isActive = activeConversationId === c.id;

            return (
              <div
                key={c.id}
                onClick={() => onSelectConversation && onSelectConversation(c.id, c)}
                className={`p-2.5 rounded-xl flex items-center justify-between cursor-pointer transition ${
                  isActive
                    ? 'bg-indigo-50/90 text-indigo-950 ring-1 ring-indigo-200/80 shadow-2xs font-semibold'
                    : 'hover:bg-slate-50 text-slate-700'
                }`}
              >
                <div className="flex items-center space-x-3 min-w-0">
                  <PersonAvatar name={fullName} photoUrl={c.photo_url} size="md" />
                  <div className="min-w-0">
                    <span className={`block text-xs truncate ${isActive ? 'font-bold text-indigo-950' : 'font-semibold text-slate-900'}`}>
                      {fullName}
                    </span>
                    <span className="block text-[11px] text-slate-500 truncate">
                      {c.company_name ? `${c.company_name}` : 'Independent'}
                      {c.job_title ? ` · ${c.job_title}` : ''}
                    </span>
                  </div>
                </div>

                <div className="shrink-0 text-[10px] text-slate-400 ml-1">
                  <ChevronRightIcon className="w-4 h-4 text-slate-300" />
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Mobile Landing Quick Universal Composer (Docked above bottom nav on mobile) */}
      {onQuickMessage && (
        <div className="md:hidden border-t border-slate-200/80 bg-white/95 backdrop-blur-md p-2.5 mb-14 shrink-0 shadow-xs">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!quickInput.trim()) return;
              onQuickMessage(quickInput.trim());
              setQuickInput('');
            }}
            className="relative flex items-center bg-slate-50 border border-slate-300 focus-within:border-indigo-500 focus-within:ring-1 focus-within:ring-indigo-100 rounded-xl"
          >
            <input
              type="text"
              value={quickInput}
              onChange={(e) => setQuickInput(e.target.value)}
              placeholder="Ask or tell Dossier anything..."
              className="w-full text-xs bg-transparent px-3 py-2 pr-9 text-slate-900 placeholder-slate-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!quickInput.trim()}
              aria-label="Send message"
              className="absolute right-1 w-6 h-6 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 text-white disabled:text-slate-400 flex items-center justify-center transition"
            >
              <SendIcon className="w-3 h-3 ml-0.5" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
