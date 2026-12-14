'use client';

import { useState, useMemo } from 'react';
import PersonAvatar from './PersonAvatar';
import ActionStrip from '../conversation/ActionStrip';
import { SearchIcon, PlusIcon, UsersIcon, ChevronRightIcon } from '../common/Icons';

export default function PeopleDirectory({
  contacts = [],
  loading = false,
  selectedContactId = null,
  onSelectPerson,
  onAddNewContact = null,
  className = ''
}) {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredContacts = useMemo(() => {
    if (!searchQuery.trim()) return contacts;
    const q = searchQuery.toLowerCase().trim();
    return contacts.filter((c) => {
      const name = `${c.first_name || ''} ${c.last_name || ''} ${c.nickname || ''}`.toLowerCase();
      const org = `${c.company_name || ''} ${c.job_title || ''}`.toLowerCase();
      const notes = `${c.met_context || ''} ${c.interests || ''} ${c.personal_notes || ''}`.toLowerCase();
      const phone = `${c.mobile_phone || ''} ${c.primary_phone || ''}`;
      const email = `${c.primary_email || ''}`;
      return name.includes(q) || org.includes(q) || notes.includes(q) || phone.includes(q) || email.includes(q);
    });
  }, [contacts, searchQuery]);

  return (
    <div className={`flex flex-col h-full bg-white ${className}`}>
      {/* Header (Aligned at h-16) */}
      <div className="h-16 px-4 border-b border-slate-200/80 flex items-center justify-between shrink-0">
        <div className="flex items-center space-x-2">
          <UsersIcon className="w-4 h-4 text-indigo-600" />
          <h3 className="text-sm font-bold text-slate-900">People & Relationships</h3>
          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
            {contacts.length}
          </span>
        </div>

        {onAddNewContact && (
          <button
            type="button"
            onClick={onAddNewContact}
            className="inline-flex items-center space-x-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200/60 transition shadow-2xs"
            title="Add a new contact"
          >
            <PlusIcon className="w-3.5 h-3.5" />
            <span>New</span>
          </button>
        )}
      </div>

      {/* Search Bar */}
      <div className="p-3 border-b border-slate-100 bg-slate-50/40">
        <div className="relative">
          <SearchIcon className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name, company, or note..."
            className="w-full text-xs bg-white border border-slate-200/90 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-100 rounded-xl pl-9 pr-8 py-2 text-slate-900 placeholder-slate-400 focus:outline-none transition shadow-2xs"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-2.5 text-xs text-slate-400 hover:text-slate-600"
            >
              ×
            </button>
          )}
        </div>
      </div>

      {/* Contacts List */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1 scrollbar-thin pb-20 md:pb-2">
        {loading ? (
          <div className="p-4 space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="animate-pulse flex items-center space-x-3 p-2.5">
                <div className="w-10 h-10 rounded-full bg-slate-200" />
                <div className="flex-1 space-y-1.5">
                  <div className="w-24 h-3 bg-slate-200 rounded" />
                  <div className="w-36 h-2.5 bg-slate-100 rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredContacts.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-400">
            {searchQuery ? `No contacts matching "${searchQuery}"` : 'No relationships saved yet.'}
          </div>
        ) : (
          filteredContacts.map((c) => {
            const fullName = `${c.first_name || ''} ${c.last_name || ''}`.trim() || c.nickname || c.company_name || 'Contact';
            const isSelected = selectedContactId === c.id;

            return (
              <div
                key={c.id}
                onClick={() => onSelectPerson && onSelectPerson(c)}
                className={`p-2.5 rounded-xl flex items-center justify-between cursor-pointer transition select-none ${
                  isSelected
                    ? 'bg-indigo-50/90 text-indigo-950 ring-1 ring-indigo-200/80 shadow-2xs font-semibold'
                    : 'hover:bg-slate-50 text-slate-700'
                }`}
              >
                <div className="flex items-center space-x-3 min-w-0">
                  <PersonAvatar name={fullName} photoUrl={c.photo_url} size="md" />
                  <div className="min-w-0">
                    <span className="block text-xs font-bold text-slate-900 truncate">{fullName}</span>
                    <span className="block text-[11px] text-slate-500 truncate">
                      {c.job_title ? `${c.job_title} · ` : ''}
                      <span className="text-slate-700 font-medium">{c.company_name || 'Independent'}</span>
                    </span>
                    {c.met_context && (
                      <span className="block text-[10px] text-slate-400 truncate mt-0.5">
                        Met: {c.met_context}
                      </span>
                    )}
                  </div>
                </div>

                <div className="shrink-0 flex items-center space-x-1 ml-2">
                  <ActionStrip contact={c} compact />
                  <ChevronRightIcon className="w-4 h-4 text-slate-300 ml-1" />
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
