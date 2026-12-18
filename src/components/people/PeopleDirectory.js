'use client';

import { useState, useMemo, memo } from 'react';
import PersonAvatar from './PersonAvatar';
import ActionStrip from '../conversation/ActionStrip';
import { SearchInput } from '../ui/FormControls';
import { EmptyState, LoadingSkeleton } from '../ui/Surface';
import { PlusIcon, UsersIcon, InfoIcon, MapPinIcon, BriefcaseIcon, ClockIcon } from '../common/Icons';
import { formatShortDate, formatContactName } from '@/lib/formatters';

const PersonRow = memo(function PersonRow({ c, isSelected, onSelectPerson, onViewDetails }) {
  const fullName = formatContactName(c) || c.nickname || c.company_name || 'Contact';
  const lastContactLabel = formatShortDate(c.last_contact || c.updated_at);

  return (
    <div
      onClick={() => onSelectPerson && onSelectPerson(c)}
      className={`group px-2.5 py-2.5 my-0.5 rounded-[10px] flex items-center justify-between gap-2 cursor-pointer transition-colors duration-150 select-none ${
        isSelected
          ? 'bg-[#F1F5F9]/70 text-[#0F172A]'
          : 'hover:bg-[#F8FAFC] text-[#0F172A]'
      }`}
    >
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <PersonAvatar name={fullName} photoUrl={c.photo_url} size="md" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-[13px] font-semibold text-[#0F172A] truncate">
              {fullName}
            </span>
            {c.category && (
              <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[#F1F5F9] text-[#475569] shrink-0">
                {c.category}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 text-[12px] text-[#475569] truncate mt-0.5">
            <BriefcaseIcon className="w-3 h-3 text-[#94A3B8] shrink-0" />
            <span className="truncate">
              {c.company_name || 'Independent'}
              {c.job_title ? ` · ${c.job_title}` : ''}
            </span>
          </div>

          <div className="flex items-center gap-2.5 text-[11px] text-[#94A3B8] mt-0.5 truncate">
            {lastContactLabel && (
              <span className="inline-flex items-center gap-1 shrink-0">
                <ClockIcon className="w-2.5 h-2.5" />
                <span>{lastContactLabel}</span>
              </span>
            )}
            {c.location && (
              <span className="inline-flex items-center gap-0.5 truncate text-[#64748B]">
                <MapPinIcon className="w-2.5 h-2.5 text-[#0284C7] shrink-0" />
                <span className="truncate">{c.location}</span>
              </span>
            )}
            {!c.location && c.met_context && (
              <span className="truncate">{c.met_context}</span>
            )}
          </div>
        </div>
      </div>

      <div className="shrink-0 flex items-center gap-1">
        <ActionStrip contact={c} compact />
        {onViewDetails && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onViewDetails(c);
            }}
            title="View contact details"
            aria-label="View contact details"
            className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg text-[#475569] hover:text-[#0F2A4A] bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] transition-colors flex items-center justify-center shrink-0"
          >
            <InfoIcon className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
});

function PeopleDirectory({
  contacts = [],
  loading = false,
  selectedContactId = null,
  onSelectPerson,
  onViewDetails = null,
  onAddNewContact = null,
  onBackToChats = null,
  className = ''
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');

  const categories = useMemo(() => {
    const set = new Set();
    contacts.forEach((c) => {
      if (c.category && String(c.category).trim()) {
        set.add(String(c.category).trim());
      }
    });
    return ['ALL', ...Array.from(set).sort()];
  }, [contacts]);

  const filteredContacts = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return contacts.filter((c) => {
      if (categoryFilter !== 'ALL' && String(c.category || '').trim() !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      const name = `${c.first_name || ''} ${c.last_name || ''} ${c.nickname || ''}`.toLowerCase();
      const org = `${c.company_name || ''} ${c.job_title || ''} ${c.category || ''}`.toLowerCase();
      const tags = Array.isArray(c.tags) ? c.tags.join(' ').toLowerCase() : '';
      const notes = `${c.met_context || ''} ${c.interests || ''} ${c.personal_notes || ''} ${c.location || ''} ${tags}`.toLowerCase();
      const phone = `${c.mobile_phone || ''} ${c.primary_phone || ''}`;
      const email = `${c.primary_email || ''}`.toLowerCase();
      return name.includes(q) || org.includes(q) || notes.includes(q) || phone.includes(q) || email.includes(q);
    });
  }, [contacts, searchQuery, categoryFilter]);

  return (
    <div className={`flex flex-col h-full bg-white ${className}`}>
      {/* Header */}
      <div className="h-16 px-4 border-b border-[#E2E8F0] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          {onBackToChats && (
            <button
              type="button"
              onClick={onBackToChats}
              className="md:hidden w-7 h-7 rounded-lg bg-[#0F2A4A] text-white flex items-center justify-center font-bold text-xs shrink-0"
              title="Back to Recent Chats"
            >
              D
            </button>
          )}
          <h3 className="text-[15px] font-semibold text-[#0F172A] tracking-[-0.01em] truncate">
            People &amp; Relationships
          </h3>
          <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#F1F5F9] text-[#475569] shrink-0">
            {contacts.length}
          </span>
        </div>

        {onAddNewContact && (
          <button
            type="button"
            onClick={onAddNewContact}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[12px] font-medium rounded-lg bg-[#0F2A4A] hover:bg-[#0A1E36] text-white transition-colors shrink-0"
            title="New Contact"
          >
            <PlusIcon className="w-3.5 h-3.5" />
            <span>New Contact</span>
          </button>
        )}
      </div>

      {/* Search & Category Filters */}
      <div className="p-3 border-b border-[#F1F5F9] bg-white space-y-2.5 shrink-0">
        <SearchInput
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          onClear={() => setSearchQuery('')}
          placeholder="Search name, company, location, tag..."
        />

        {categories.length > 1 && (
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-0.5">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-medium shrink-0 transition-colors ${
                  categoryFilter === cat
                    ? 'bg-[#0F2A4A] text-white'
                    : 'bg-[#F1F5F9] text-[#475569] hover:text-[#0F2A4A] hover:bg-[#E2E8F0]'
                }`}
              >
                {cat === 'ALL' ? 'All' : cat}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Contacts List */}
      <div className="flex-1 overflow-y-auto px-2 py-2 scrollbar-thin pb-24 md:pb-3">
        {loading ? (
          <LoadingSkeleton rows={5} className="p-2" />
        ) : filteredContacts.length === 0 ? (
          <EmptyState
            icon={<UsersIcon className="w-5 h-5" />}
            title={searchQuery || categoryFilter !== 'ALL' ? 'No matching contacts' : 'No contacts saved yet'}
            description={
              searchQuery || categoryFilter !== 'ALL'
                ? 'Try adjusting your search query or category filter.'
                : 'Add your first contact manually or capture someone via Dossier AI.'
            }
          />
        ) : (
          <div className="divide-y divide-[#F1F5F9]">
            {filteredContacts.map((c) => (
              <PersonRow
                key={c.id}
                c={c}
                isSelected={String(selectedContactId || '') === String(c.id)}
                onSelectPerson={onSelectPerson}
                onViewDetails={onViewDetails}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default memo(PeopleDirectory);
