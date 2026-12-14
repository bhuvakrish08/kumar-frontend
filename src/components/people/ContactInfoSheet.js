'use client';

import { useState } from 'react';
import PersonAvatar from './PersonAvatar';
import ActionStrip from '../conversation/ActionStrip';
import { XIcon, BriefcaseIcon, PhoneIcon, MailIcon, CalendarIcon, StarIcon, EditIcon, CheckIcon, AlertCircleIcon, ExternalLinkIcon } from '../common/Icons';

export default function ContactInfoSheet({
  contact,
  sources = [],
  interactions = [],
  history = [],
  isOpen = false,
  onClose,
  onContactUpdated = null,
  className = ''
}) {
  const [activeTab, setActiveTab] = useState('about'); // 'about' | 'history' | 'sources' | 'starred' | 'edit'
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Editable Form State
  const [firstName, setFirstName] = useState(contact?.first_name || '');
  const [lastName, setLastName] = useState(contact?.last_name || '');
  const [companyName, setCompanyName] = useState(contact?.company_name || '');
  const [jobTitle, setJobTitle] = useState(contact?.job_title || '');
  const [primaryPhone, setPrimaryPhone] = useState(contact?.primary_phone || '');
  const [mobilePhone, setMobilePhone] = useState(contact?.mobile_phone || '');
  const [primaryEmail, setPrimaryEmail] = useState(contact?.primary_email || '');
  const [metContext, setMetContext] = useState(contact?.met_context || '');
  const [interests, setInterests] = useState(contact?.interests || '');
  const [personalNotes, setPersonalNotes] = useState(contact?.personal_notes || '');

  if (!isOpen || !contact) return null;

  const fullName = `${contact.first_name || ''} ${contact.last_name || ''}`.trim() || 'Contact Details';

  const starredInteractions = interactions.filter((i) => i.is_starred || i.starred);

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (saving) return;

    try {
      setSaving(true);
      setErrorMsg('');
      setSuccessMsg('');

      const { apiFetch } = await import('@/lib/api');
      const updated = await apiFetch(`/contacts/${contact.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          company_name: companyName.trim(),
          job_title: jobTitle.trim(),
          primary_phone: primaryPhone.trim(),
          mobile_phone: mobilePhone.trim(),
          primary_email: primaryEmail.trim(),
          met_context: metContext.trim(),
          interests: interests.trim(),
          personal_notes: personalNotes.trim()
        })
      });

      setSuccessMsg('Contact profile updated successfully');
      if (onContactUpdated) {
        onContactUpdated(updated);
      }
      setTimeout(() => {
        setActiveTab('about');
        setSuccessMsg('');
      }, 700);
    } catch (err) {
      console.error('Save error:', err);
      setErrorMsg(err.message || 'Failed to update contact');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      {/* Backdrop overlay */}
      <div
        className="fixed inset-0 z-40 bg-slate-900/30 backdrop-blur-xs transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className={`fixed inset-y-0 right-0 z-50 w-full sm:max-w-md bg-white shadow-2xl border-l border-slate-200 flex flex-col animate-in slide-in-from-right duration-200 ${className}`}>
      {/* Header */}
      <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
        <div className="flex items-center space-x-3 min-w-0">
          <PersonAvatar name={fullName} photoUrl={contact.photo_url} size="md" />
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900 truncate">{fullName}</h3>
            <p className="text-xs text-slate-500 truncate">
              {contact.job_title ? `${contact.job_title} at ` : ''}
              <strong className="text-slate-700">{contact.company_name || 'Independent'}</strong>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200 transition"
          aria-label="Close sheet"
        >
          <XIcon className="w-5 h-5" />
        </button>
      </div>

      {/* Tabs Header */}
      <div className="flex border-b border-slate-100 px-3 bg-white text-xs font-semibold overflow-x-auto scrollbar-none">
        <button
          type="button"
          onClick={() => setActiveTab('about')}
          className={`px-3 py-2.5 border-b-2 transition shrink-0 ${
            activeTab === 'about'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          About
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('history')}
          className={`px-3 py-2.5 border-b-2 transition shrink-0 ${
            activeTab === 'history'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          Career History ({history.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('sources')}
          className={`px-3 py-2.5 border-b-2 transition shrink-0 ${
            activeTab === 'sources'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          Sources ({sources.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('starred')}
          className={`px-3 py-2.5 border-b-2 transition shrink-0 ${
            activeTab === 'starred'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          Starred
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('edit')}
          className={`px-3 py-2.5 border-b-2 transition shrink-0 ${
            activeTab === 'edit'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          Edit
        </button>
      </div>

      {/* Body content based on active tab */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {activeTab === 'about' && (
          <div className="space-y-4 text-xs">
            {/* Quick Actions */}
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
              <span className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                Direct Handoffs
              </span>
              <ActionStrip contact={contact} />
            </div>

            {/* Structured Contact Fields */}
            <div className="space-y-2">
              <div className="p-2.5 bg-slate-50 rounded-lg flex items-center justify-between">
                <span className="text-slate-500">Mobile Phone:</span>
                <span className="font-semibold text-slate-900">{contact.mobile_phone || 'None recorded'}</span>
              </div>

              {contact.primary_phone && contact.primary_phone !== contact.mobile_phone && (
                <div className="p-2.5 bg-slate-50 rounded-lg flex items-center justify-between">
                  <span className="text-slate-500">Work Phone:</span>
                  <span className="font-semibold text-slate-900">{contact.primary_phone}</span>
                </div>
              )}

              <div className="p-2.5 bg-slate-50 rounded-lg flex items-center justify-between">
                <span className="text-slate-500">Email:</span>
                <span className="font-semibold text-slate-900">{contact.primary_email || 'None recorded'}</span>
              </div>

              {contact.met_context && (
                <div className="p-2.5 bg-slate-50 rounded-lg">
                  <span className="block text-slate-500 mb-0.5">How We Met:</span>
                  <p className="font-semibold text-slate-900">{contact.met_context}</p>
                </div>
              )}

              {contact.introduced_by_name && (
                <div className="p-2.5 bg-slate-50 rounded-lg flex items-center justify-between">
                  <span className="text-slate-500">Introduced by:</span>
                  <span className="font-semibold text-slate-900">{contact.introduced_by_name}</span>
                </div>
              )}

              {contact.interests && (
                <div className="p-2.5 bg-slate-50 rounded-lg">
                  <span className="block text-slate-500 mb-0.5">Interests & Topics:</span>
                  <p className="font-semibold text-slate-900">{contact.interests}</p>
                </div>
              )}

              {contact.personal_notes && (
                <div className="p-2.5 bg-slate-50 rounded-lg">
                  <span className="block text-slate-500 mb-0.5">Personal Notes:</span>
                  <p className="text-slate-700 leading-relaxed whitespace-pre-wrap">{contact.personal_notes}</p>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'history' && (
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Employment Transitions & Provenance
            </h4>
            {history.length === 0 ? (
              <p className="text-xs text-slate-400">No career changes recorded yet.</p>
            ) : (
              <div className="space-y-2">
                {history.map((h, i) => (
                  <div key={i} className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-xs">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-bold text-slate-900">{h.value_payload?.company_name || 'Company'}</span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${h.is_current ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'}`}>
                        {h.is_current ? 'Current' : 'Historical'}
                      </span>
                    </div>
                    {h.raw_time_expression && (
                      <p className="text-slate-500 text-[11px]">Period: {h.raw_time_expression}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'sources' && (
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Linked Source Tags
            </h4>
            {sources.length === 0 ? (
              <p className="text-xs text-slate-400">No source tags attached.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {sources.map((s) => (
                  <span
                    key={s.id}
                    className="px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-medium"
                  >
                    🏷️ {s.name}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'starred' && (
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Starred Memories & Key Notes
            </h4>
            {starredInteractions.length === 0 ? (
              <p className="text-xs text-slate-400">No starred notes yet. Star any key interaction from the timeline to pin it here.</p>
            ) : (
              <div className="space-y-2">
                {starredInteractions.map((item, i) => (
                  <div key={i} className="p-3 bg-amber-50/50 rounded-xl border border-amber-200 text-xs text-slate-800">
                    <span className="font-bold block text-slate-900 mb-1">{item.subject || 'Important Note'}</span>
                    <p className="text-slate-700">{item.details}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'edit' && (
          <form onSubmit={handleSaveEdit} className="space-y-3 text-xs">
            {errorMsg && (
              <div className="p-2.5 rounded-lg bg-rose-50 text-rose-700 flex items-center space-x-1.5">
                <AlertCircleIcon className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div className="p-2.5 rounded-lg bg-emerald-50 text-emerald-800 flex items-center space-x-1.5">
                <CheckIcon className="w-4 h-4 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-slate-500 mb-1 font-medium">First Name</label>
                <input
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-medium"
                  required
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1 font-medium">Last Name</label>
                <input
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-medium"
                />
              </div>
            </div>

            <div>
              <label className="block text-slate-500 mb-1 font-medium">Company Name</label>
              <input
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs"
              />
            </div>

            <div>
              <label className="block text-slate-500 mb-1 font-medium">Job Title</label>
              <input
                type="text"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-slate-500 mb-1 font-medium">Mobile Phone</label>
                <input
                  type="text"
                  value={mobilePhone}
                  onChange={(e) => setMobilePhone(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1 font-medium">Primary / Work Phone</label>
                <input
                  type="text"
                  value={primaryPhone}
                  onChange={(e) => setPrimaryPhone(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-slate-500 mb-1 font-medium">Email Address</label>
              <input
                type="email"
                value={primaryEmail}
                onChange={(e) => setPrimaryEmail(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs"
              />
            </div>

            <div>
              <label className="block text-slate-500 mb-1 font-medium">How We Met</label>
              <input
                type="text"
                value={metContext}
                onChange={(e) => setMetContext(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs"
              />
            </div>

            <div>
              <label className="block text-slate-500 mb-1 font-medium">Interests & Key Topics</label>
              <input
                type="text"
                value={interests}
                onChange={(e) => setInterests(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs"
              />
            </div>

            <div>
              <label className="block text-slate-500 mb-1 font-medium">Personal Notes</label>
              <textarea
                rows={3}
                value={personalNotes}
                onChange={(e) => setPersonalNotes(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs resize-none"
              />
            </div>

            <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setActiveTab('about')}
                className="px-3 py-1.5 rounded-lg text-slate-600 hover:bg-slate-100 transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold transition shadow-2xs disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
    </>
  );
}
