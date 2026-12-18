'use client';

import { useState, useEffect, useRef } from 'react';
import { apiFetch } from '@/lib/api';
import PersonAvatar from './PersonAvatar';
import ActionStrip from '../conversation/ActionStrip';
import { Drawer } from '../ui/Overlay';
import { StatusBadge, TabNavigation } from '../ui/Surface';
import { PrimaryButton, SecondaryButton } from '../ui/Button';
import { CATEGORY_OPTIONS } from '@/lib/constants';
import { formatContactName, toDateInputValue } from '@/lib/formatters';
import {
  XIcon,
  TrashIcon,
  PlusIcon,
  MapPinIcon,
  CalendarIcon,
  GlobeIcon
} from '../common/Icons';

const INTERACTION_TYPES = ['Note', 'Call', 'WhatsApp', 'Email', 'Meeting'];

const INPUT_CLASS =
  'w-full h-9 border border-[#E2E8F0] bg-white rounded-[9px] px-2.5 text-[12.5px] text-[#0F172A] focus:border-[#0F2A4A] focus:outline-none transition';

function SectionRow({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2 border-b border-[#F1F5F9] last:border-b-0 text-[12.5px]">
      <span className="text-[#475569] shrink-0">{label}</span>
      <span className="font-medium text-[#0F172A] text-right truncate">{value || '—'}</span>
    </div>
  );
}

export default function ContactInfoSheet({
  contact,
  sources = [],
  interactions = [],
  history = [],
  memories = [],
  isOpen = false,
  onClose,
  onContactUpdated = null,
  onContactDeleted = null,
  onInteractionAdded = null,
  className = ''
}) {
  const [activeTab, setActiveTab] = useState('about');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Form State
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [category, setCategory] = useState('Business');
  const [primaryPhone, setPrimaryPhone] = useState('');
  const [mobilePhone, setMobilePhone] = useState('');
  const [primaryEmail, setPrimaryEmail] = useState('');
  const [location, setLocation] = useState('');
  const [birthday, setBirthday] = useState('');
  const [website, setWebsite] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [metContext, setMetContext] = useState('');
  const [interests, setInterests] = useState('');
  const [personalNotes, setPersonalNotes] = useState('');

  // Activity logger state
  const [interactionType, setInteractionType] = useState('Note');
  const [interactionDetails, setInteractionDetails] = useState('');
  const [loggingInteraction, setLoggingInteraction] = useState(false);

  const editTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (editTimerRef.current) clearTimeout(editTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (contact) {
      setFirstName(contact.first_name || '');
      setLastName(contact.last_name || '');
      setCompanyName(contact.company_name || '');
      setJobTitle(contact.job_title || '');
      setCategory(contact.category || 'Business');
      setPrimaryPhone(contact.primary_phone || '');
      setMobilePhone(contact.mobile_phone || '');
      setPrimaryEmail(contact.primary_email || '');
      setLocation(contact.location || '');
      setBirthday(toDateInputValue(contact.birthday));
      setWebsite(contact.website || '');
      setTagsInput(Array.isArray(contact.tags) ? contact.tags.join(', ') : '');
      setMetContext(contact.met_context || '');
      setInterests(contact.interests || '');
      setPersonalNotes(contact.personal_notes || '');
      setErrorMsg('');
      setSuccessMsg('');
    }
  }, [contact]);

  if (!contact) return null;

  const fullName = formatContactName(contact, 'Contact Details');
  const careerHistory = history.length > 0 ? history : (contact.employment_history || []);

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (saving) return;

    try {
      setSaving(true);
      setErrorMsg('');
      setSuccessMsg('');

      const tags = tagsInput.split(',').map((t) => t.trim()).filter(Boolean);

      const updated = await apiFetch(`/contacts/${contact.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          first_name: firstName.trim(),
          last_name: lastName.trim() || null,
          company_name: companyName.trim() || null,
          job_title: jobTitle.trim() || null,
          category: category || null,
          primary_phone: primaryPhone.trim() || null,
          mobile_phone: mobilePhone.trim() || null,
          primary_email: primaryEmail.trim() || null,
          location: location.trim() || null,
          birthday: birthday.trim() || null,
          website: website.trim() || null,
          tags,
          met_context: metContext.trim() || null,
          interests: interests.trim() || null,
          personal_notes: personalNotes.trim() || null
        })
      });

      setSuccessMsg('Contact updated');
      if (onContactUpdated) onContactUpdated(updated);
      if (editTimerRef.current) clearTimeout(editTimerRef.current);
      editTimerRef.current = setTimeout(() => {
        editTimerRef.current = null;
        setActiveTab('about');
        setSuccessMsg('');
      }, 650);
    } catch (err) {
      console.error('Save error:', err);
      setErrorMsg(err.message || 'Failed to update contact');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteContact = async () => {
    if (deleting) return;
    if (!confirm(`Delete ${fullName}? This removes their contact dossier.`)) return;
    try {
      setDeleting(true);
      await apiFetch(`/contacts/${contact.id}`, { method: 'DELETE' });
      if (onContactDeleted) onContactDeleted(contact.id);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to delete contact');
    } finally {
      setDeleting(false);
    }
  };

  const handleLogInteraction = async (e) => {
    e.preventDefault();
    if (!interactionDetails.trim() || loggingInteraction) return;
    try {
      setLoggingInteraction(true);
      await apiFetch(`/contacts/${contact.id}/interactions`, {
        method: 'POST',
        body: JSON.stringify({
          interaction_type: interactionType,
          occurred_at: new Date().toISOString(),
          subject: `${interactionType} with ${fullName}`,
          details: interactionDetails.trim()
        })
      });
      setInteractionDetails('');
      if (onInteractionAdded) await onInteractionAdded();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to log activity');
    } finally {
      setLoggingInteraction(false);
    }
  };

  return (
    <Drawer isOpen={isOpen} onClose={onClose} className={className}>
      {/* Header */}
      <div className="p-4 border-b border-[#E2E8F0] flex items-center justify-between bg-white shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <PersonAvatar name={fullName} photoUrl={contact.photo_url} size="md" />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="text-[14.5px] font-semibold text-[#0F172A] truncate">{fullName}</h3>
              {contact.category && <StatusBadge tone="accent">{contact.category}</StatusBadge>}
            </div>
            <p className="text-[12px] text-[#475569] truncate">
              {contact.job_title ? `${contact.job_title} at ` : ''}
              <span className="font-medium text-[#0F172A]">
                {contact.company_name || 'Independent'}
              </span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#0F2A4A] hover:bg-[#F1F5F9] transition-colors shrink-0"
          aria-label="Close drawer"
        >
          <XIcon className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation Tabs */}
      <TabNavigation
        activeTab={activeTab}
        onChange={setActiveTab}
        layoutId="contactDrawerTab"
        tabs={[
          { id: 'about', label: 'Overview' },
          { id: 'timeline', label: 'Activities', count: interactions.length },
          { id: 'history', label: 'Career', count: careerHistory.length },
          { id: 'memories', label: 'Memories', count: memories.length },
          { id: 'edit', label: 'Edit' }
        ]}
      />

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5 bg-[#F8FAFC] scrollbar-thin">
        {errorMsg && (
          <div className="p-2.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] text-[12px] font-medium">
            {errorMsg}
          </div>
        )}

        {activeTab === 'about' && (
          <div className="space-y-4">
            <div className="p-3.5 bg-white rounded-xl border border-[#E2E8F0]">
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8] mb-2">
                Quick Actions
              </span>
              <ActionStrip contact={contact} />
            </div>

            <div className="p-4 bg-white rounded-xl border border-[#E2E8F0]">
              <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8] mb-2">
                Contact Information
              </h4>
              <SectionRow label="Mobile Phone" value={contact.mobile_phone} />
              {contact.primary_phone && contact.primary_phone !== contact.mobile_phone && (
                <SectionRow label="Work Phone" value={contact.primary_phone} />
              )}
              <SectionRow label="Email" value={contact.primary_email} />
              <SectionRow label="Location" value={contact.location} />
              <SectionRow label="Birthday" value={contact.birthday ? String(contact.birthday).slice(0, 10) : null} />
              <SectionRow label="Website" value={contact.website} />
            </div>

            <div className="p-4 bg-white rounded-xl border border-[#E2E8F0] space-y-3 text-[12.5px]">
              <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                Relationship &amp; Notes
              </h4>
              {contact.met_context && (
                <div>
                  <span className="block text-[11.5px] text-[#475569]">How We Met</span>
                  <p className="font-medium text-[#0F172A] mt-0.5">{contact.met_context}</p>
                </div>
              )}
              {contact.introduced_by_name && (
                <SectionRow label="Introduced by" value={contact.introduced_by_name} />
              )}
              {contact.interests && (
                <div>
                  <span className="block text-[11.5px] text-[#475569]">Interests &amp; Topics</span>
                  <p className="font-medium text-[#0F172A] mt-0.5">{contact.interests}</p>
                </div>
              )}
              {contact.personal_notes && (
                <div>
                  <span className="block text-[11.5px] text-[#475569]">Notes</span>
                  <p className="text-[#0F172A] leading-relaxed whitespace-pre-wrap mt-0.5">
                    {contact.personal_notes}
                  </p>
                </div>
              )}
              {!contact.met_context && !contact.interests && !contact.personal_notes && (
                <p className="text-[12px] text-[#94A3B8]">No relationship notes recorded yet.</p>
              )}
            </div>

            {((Array.isArray(contact.tags) && contact.tags.length > 0) || sources.length > 0) && (
              <div className="p-4 bg-white rounded-xl border border-[#E2E8F0] space-y-2.5">
                <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                  Tags &amp; Sources
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {(contact.tags || []).map((t, idx) => (
                    <StatusBadge key={`tag_${idx}`} tone="accent">{t}</StatusBadge>
                  ))}
                  {sources.map((s) => (
                    <StatusBadge key={`src_${s.id}`} tone="neutral">{s.name}</StatusBadge>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'timeline' && (
          <div className="space-y-4">
            <form onSubmit={handleLogInteraction} className="p-3.5 bg-white rounded-xl border border-[#E2E8F0] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[12.5px] font-semibold text-[#0F172A]">Log Activity</span>
                <select
                  value={interactionType}
                  onChange={(e) => setInteractionType(e.target.value)}
                  className="text-[12px] font-medium bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-2 py-1 text-[#0F172A]"
                >
                  {INTERACTION_TYPES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
              <textarea
                rows={2}
                value={interactionDetails}
                onChange={(e) => setInteractionDetails(e.target.value)}
                placeholder={`Record a ${interactionType.toLowerCase()} note with ${contact.first_name}...`}
                className="w-full text-[12.5px] bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg p-2.5 text-[#0F172A] focus:bg-white focus:border-[#0F2A4A] focus:outline-none resize-none"
              />
              <div className="flex justify-end">
                <PrimaryButton
                  type="submit"
                  loading={loggingInteraction}
                  disabled={!interactionDetails.trim()}
                  className="text-[12px] py-1.5 px-3"
                >
                  <PlusIcon className="w-3.5 h-3.5" />
                  <span>Log Entry</span>
                </PrimaryButton>
              </div>
            </form>

            {interactions.length === 0 ? (
              <p className="text-[12.5px] text-[#94A3B8] text-center py-6">No activities recorded yet.</p>
            ) : (
              <div className="bg-white rounded-xl border border-[#E2E8F0] divide-y divide-[#F1F5F9]">
                {interactions.map((item, idx) => (
                  <div key={item.id || idx} className="p-3.5 space-y-1 text-[12.5px]">
                    <div className="flex items-center justify-between">
                      <StatusBadge tone="accent">{item.interaction_type || 'Note'}</StatusBadge>
                      <span className="text-[11px] text-[#94A3B8]">
                        {item.occurred_at ? new Date(item.occurred_at).toLocaleDateString() : ''}
                      </span>
                    </div>
                    {item.subject && <p className="font-medium text-[#0F172A] pt-0.5">{item.subject}</p>}
                    {item.details && <p className="text-[#475569] whitespace-pre-wrap">{item.details}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'history' && (
          <div className="space-y-3">
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
              Career &amp; Company History
            </h4>
            {careerHistory.length === 0 ? (
              <p className="text-[12.5px] text-[#94A3B8]">No career changes recorded yet.</p>
            ) : (
              <div className="bg-white rounded-xl border border-[#E2E8F0] divide-y divide-[#F1F5F9]">
                {careerHistory.map((h, i) => (
                  <div key={i} className="p-3.5 text-[12.5px]">
                    <div className="flex items-center justify-between mb-0.5">
                      <span className="font-semibold text-[#0F172A]">
                        {h.company_name || h.value_payload?.company_name || 'Company'}
                      </span>
                      <StatusBadge tone={h.is_current ? 'success' : 'neutral'}>
                        {h.is_current ? 'Current' : 'Previous'}
                      </StatusBadge>
                    </div>
                    {(h.job_title || h.value_payload?.job_title) && (
                      <p className="text-[#475569]">{h.job_title || h.value_payload?.job_title}</p>
                    )}
                    {(h.raw_time_expression || h.ended_at || h.changedAt) && (
                      <p className="text-[11px] text-[#94A3B8] mt-0.5">
                        {h.raw_time_expression || (h.ended_at ? `Ended ${new Date(h.ended_at).toLocaleDateString()}` : '')}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'memories' && (
          <div className="space-y-3">
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
              AI Extracted Memories
            </h4>
            {memories.length === 0 ? (
              <p className="text-[12.5px] text-[#94A3B8]">No relationship memories saved yet.</p>
            ) : (
              <div className="bg-white rounded-xl border border-[#E2E8F0] divide-y divide-[#F1F5F9]">
                {memories.map((m) => (
                  <div key={m.id} className="p-3.5 space-y-1 text-[12.5px]">
                    <div className="flex items-center justify-between">
                      <StatusBadge tone="accent">{m.category || 'memory'}</StatusBadge>
                      <span className="text-[11px] text-[#94A3B8]">
                        {m.createdAt ? new Date(m.createdAt).toLocaleDateString() : ''}
                      </span>
                    </div>
                    <p className="text-[#0F172A] pt-0.5">{m.summary}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'edit' && (
          <form onSubmit={handleSaveEdit} className="p-4 bg-white rounded-xl border border-[#E2E8F0] space-y-3 text-[12px]">
            {successMsg && (
              <div className="p-2.5 rounded-lg bg-[#F1F5F9] border border-[#CBD7E6] text-[#0F172A] font-medium">
                {successMsg}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[#475569] mb-1 font-medium">First Name *</label>
                <input type="text" required value={firstName} onChange={(e) => setFirstName(e.target.value)} className={INPUT_CLASS} />
              </div>
              <div>
                <label className="block text-[#475569] mb-1 font-medium">Last Name</label>
                <input type="text" value={lastName} onChange={(e) => setLastName(e.target.value)} className={INPUT_CLASS} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[#475569] mb-1 font-medium">Company</label>
                <input type="text" value={companyName} onChange={(e) => setCompanyName(e.target.value)} className={INPUT_CLASS} />
              </div>
              <div>
                <label className="block text-[#475569] mb-1 font-medium">Job Title</label>
                <input type="text" value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} className={INPUT_CLASS} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[#475569] mb-1 font-medium">Category</label>
                <select value={category} onChange={(e) => setCategory(e.target.value)} className={INPUT_CLASS}>
                  {CATEGORY_OPTIONS.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-[#475569] mb-1 font-medium">Location</label>
                <input type="text" value={location} onChange={(e) => setLocation(e.target.value)} className={INPUT_CLASS} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[#475569] mb-1 font-medium">Mobile Phone</label>
                <input type="text" value={mobilePhone} onChange={(e) => setMobilePhone(e.target.value)} className={INPUT_CLASS} />
              </div>
              <div>
                <label className="block text-[#475569] mb-1 font-medium">Work Phone</label>
                <input type="text" value={primaryPhone} onChange={(e) => setPrimaryPhone(e.target.value)} className={INPUT_CLASS} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[#475569] mb-1 font-medium">Email</label>
                <input type="email" value={primaryEmail} onChange={(e) => setPrimaryEmail(e.target.value)} className={INPUT_CLASS} />
              </div>
              <div>
                <label className="block text-[#475569] mb-1 font-medium">Birthday</label>
                <input type="date" value={birthday} onChange={(e) => setBirthday(e.target.value)} className={INPUT_CLASS} />
              </div>
            </div>

            <div>
              <label className="block text-[#475569] mb-1 font-medium">Website / Social URL</label>
              <input type="text" value={website} onChange={(e) => setWebsite(e.target.value)} className={INPUT_CLASS} />
            </div>

            <div>
              <label className="block text-[#475569] mb-1 font-medium">Tags (comma separated)</label>
              <input type="text" value={tagsInput} onChange={(e) => setTagsInput(e.target.value)} className={INPUT_CLASS} />
            </div>

            <div>
              <label className="block text-[#475569] mb-1 font-medium">How We Met</label>
              <input type="text" value={metContext} onChange={(e) => setMetContext(e.target.value)} className={INPUT_CLASS} />
            </div>

            <div>
              <label className="block text-[#475569] mb-1 font-medium">Interests &amp; Key Topics</label>
              <input type="text" value={interests} onChange={(e) => setInterests(e.target.value)} className={INPUT_CLASS} />
            </div>

            <div>
              <label className="block text-[#475569] mb-1 font-medium">Personal Notes</label>
              <textarea
                rows={3}
                value={personalNotes}
                onChange={(e) => setPersonalNotes(e.target.value)}
                className="w-full border border-[#E2E8F0] bg-white rounded-[9px] p-2.5 text-[12.5px] text-[#0F172A] focus:border-[#0F2A4A] focus:outline-none resize-none"
              />
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-[#F1F5F9]">
              <button
                type="button"
                onClick={handleDeleteContact}
                disabled={deleting}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[#DC2626] hover:bg-[#FEF2F2] font-medium transition-colors"
              >
                <TrashIcon className="w-3.5 h-3.5" />
                <span>{deleting ? 'Deleting...' : 'Delete'}</span>
              </button>

              <div className="flex items-center gap-2">
                <SecondaryButton onClick={() => setActiveTab('about')} className="text-[12px] py-1.5 px-3">
                  Cancel
                </SecondaryButton>
                <PrimaryButton type="submit" loading={saving} className="text-[12px] py-1.5 px-3">
                  Save Changes
                </PrimaryButton>
              </div>
            </div>
          </form>
        )}
      </div>
    </Drawer>
  );
}
