'use client';

import { useState } from 'react';
import PersonAvatar from '../people/PersonAvatar';
import { CheckIcon, EditIcon, XIcon, SparklesIcon, AlertCircleIcon, BriefcaseIcon, PhoneIcon, MailIcon, CalendarIcon, ChevronRightIcon } from '../common/Icons';

export default function ReviewCard({
  analysisData,
  onConfirmed,
  onDismiss,
  className = ''
}) {
  const [committing, setCommitting] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [committedSuccess, setCommittedSuccess] = useState(false);

  const reviewItems = analysisData?.review_items || {};
  const identityRes = analysisData?.identity_resolution || {};
  const temporal = analysisData?.temporal_analysis || {};

  // Editable Form State
  const [name, setName] = useState(
    reviewItems?.contact_info?.name?.value ||
    `${analysisData?.extraction?.person?.firstName || ''} ${analysisData?.extraction?.person?.lastName || ''}`.trim()
  );
  const [company, setCompany] = useState(reviewItems?.organization?.company_name?.value || analysisData?.extraction?.organization?.name || '');
  const [title, setTitle] = useState(reviewItems?.organization?.job_title?.value || analysisData?.extraction?.organization?.title || '');
  const [phone, setPhone] = useState(reviewItems?.contact_info?.phone?.value || '');
  const [email, setEmail] = useState(reviewItems?.contact_info?.email?.value || '');
  const [meetingContext, setMeetingContext] = useState(reviewItems?.how_we_met?.met_context?.value || '');
  const [introducer, setIntroducer] = useState(reviewItems?.how_we_met?.introduced_by_name?.value || '');
  const [commitmentTitle, setCommitmentTitle] = useState(reviewItems?.commitments?.[0]?.title || '');

  const decision = identityRes?.decision || 'NEW_PERSON';
  const matchedContact = identityRes?.matched_contact;
  const isTemporalTransition = temporal?.isTemporalEmployerChange || false;

  const handleConfirm = async () => {
    if (committing || committedSuccess) return;

    try {
      setCommitting(true);
      setErrorMsg('');

      // Build accepted_items payload adhering to server-side schema
      const acceptedItems = {
        contact_info: {
          name,
          phone: phone || null,
          email: email || null,
          title: title || null
        },
        organization: {
          company_name: company || null,
          job_title: title || null
        },
        how_we_met: {
          met_date: reviewItems?.how_we_met?.met_date?.value || null,
          met_context: meetingContext || null,
          introduced_by_name: introducer || null,
          how_we_met_notes: reviewItems?.how_we_met?.how_we_met_notes?.value || null
        },
        interaction: reviewItems?.interaction ? {
          type: reviewItems.interaction.type?.value || 'Meeting',
          details: reviewItems.interaction.details?.value || null,
          date: reviewItems.interaction.date?.value || null
        } : null,
        commitments: commitmentTitle ? [{
          id: reviewItems?.commitments?.[0]?.id || `comm_${Date.now()}`,
          type: 'follow_up',
          title: commitmentTitle,
          due_time: reviewItems?.commitments?.[0]?.due_time || null,
          status: 'OPEN'
        }] : [],
        temporal_transitions: temporal?.historyTransitions || []
      };

      // Call commit
      const { apiFetch } = await import('@/lib/api');
      const commitRes = await apiFetch('/tell-dossier/commit', {
        method: 'POST',
        body: JSON.stringify({
          input_event_id: analysisData.input_event_id,
          candidate_fact_id: analysisData.candidate_fact_id,
          accepted_items: acceptedItems,
          target_contact_id: matchedContact ? matchedContact.id : null,
          create_new_contact: !matchedContact
        })
      });

      setCommittedSuccess(true);
      if (onConfirmed) {
        onConfirmed(commitRes);
      }
    } catch (err) {
      console.error('Commit error:', err);
      setErrorMsg(err.message || 'Failed to save candidate facts to Dossier.');
    } finally {
      setCommitting(false);
    }
  };

  if (committedSuccess) {
    return (
      <div className="p-4 rounded-2xl bg-emerald-50/90 border border-emerald-200 text-emerald-900 shadow-sm animate-in fade-in duration-200">
        <div className="flex items-center space-x-2 text-sm font-semibold mb-1">
          <CheckIcon className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>Saved to Dossier Relationship Memory</span>
        </div>
        <p className="text-xs text-emerald-800 ml-7">
          Added {name || 'contact'} to your relationship records with verified provenance and interaction history.
        </p>
      </div>
    );
  }

  // Decision Badge styling
  const badgeConfig = {
    NEW_PERSON: { label: 'New Person Detected', bg: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
    MATCH: { label: 'Existing Person Recognized', bg: 'bg-blue-100 text-blue-800 border-blue-200' },
    PROBABLE_MATCH: { label: 'Probable Match', bg: 'bg-indigo-100 text-indigo-800 border-indigo-200' },
    CONFLICT: { label: 'Conflicting Information', bg: 'bg-rose-100 text-rose-800 border-rose-200' }
  }[decision] || { label: 'Extracted Details', bg: 'bg-slate-100 text-slate-800 border-slate-200' };

  return (
    <div className={`p-4 sm:p-5 rounded-2xl bg-white border border-slate-200/90 shadow-sm transition-all ${className}`}>
      {/* Top Banner */}
      <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100 flex-wrap gap-2">
        <div className="flex items-center space-x-2">
          <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${badgeConfig.bg}`}>
            {badgeConfig.label}
          </span>
          <span className="text-[11px] font-medium text-slate-500">Review Candidate Facts</span>
        </div>

        <button
          type="button"
          onClick={() => setIsEditing(!isEditing)}
          className="inline-flex items-center space-x-1 text-xs font-medium text-slate-600 hover:text-indigo-600 transition"
        >
          <EditIcon className="w-3.5 h-3.5" />
          <span>{isEditing ? 'Done Editing' : 'Edit Details'}</span>
        </button>
      </div>

      {/* Career Transition Banner (Scenario 4) */}
      {isTemporalTransition && temporal.transitionSummary && (
        <div className="mb-3 p-3 rounded-xl bg-amber-50/80 border border-amber-200 text-amber-900 text-xs">
          <div className="flex items-center space-x-1.5 font-bold mb-0.5">
            <SparklesIcon className="w-4 h-4 text-amber-600 shrink-0" />
            <span>Employer Transition Detected</span>
          </div>
          <p className="text-[11.5px] text-amber-800">
            {temporal.transitionSummary.previous_company} → <strong className="font-semibold">{temporal.transitionSummary.proposed_company}</strong>. Historical record for {temporal.transitionSummary.previous_company} will be preserved in audit history.
          </p>
        </div>
      )}

      {/* Duplicate Recognition Evidence Box (Scenario 2) */}
      {matchedContact && identityRes.evidence && identityRes.evidence.length > 0 && (
        <div className="mb-3 p-3 rounded-xl bg-blue-50/80 border border-blue-200 text-blue-900 text-xs">
          <span className="font-bold block mb-1">Why this match?</span>
          <ul className="list-disc list-inside space-y-0.5 text-[11px] text-blue-800">
            {identityRes.evidence.map((ev, i) => (
              <li key={i}>{ev}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Contact Profile Row */}
      <div className="flex items-start space-x-3 mb-4">
        <PersonAvatar name={name || 'Unknown'} size="lg" />
        <div className="flex-1 min-w-0">
          {isEditing ? (
            <div className="space-y-2">
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Full Name"
                className="w-full text-sm font-bold border border-slate-300 rounded-lg px-2.5 py-1 focus:ring-1 focus:ring-indigo-500"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Job Title"
                  className="text-xs border border-slate-300 rounded-lg px-2.5 py-1"
                />
                <input
                  type="text"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="Company"
                  className="text-xs border border-slate-300 rounded-lg px-2.5 py-1"
                />
              </div>
            </div>
          ) : (
            <div>
              <h4 className="text-base font-bold text-slate-900 truncate">{name || 'Unnamed Person'}</h4>
              <p className="text-xs text-slate-600 truncate">
                {title ? `${title} at ` : ''}
                <strong className="font-semibold text-slate-800">{company || 'Independent / Unknown'}</strong>
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Details Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs mb-4">
        {(phone || isEditing) && (
          <div className="flex items-center space-x-2 text-slate-700 bg-slate-50 p-2 rounded-lg border border-slate-100">
            <PhoneIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            {isEditing ? (
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Phone number"
                className="w-full text-xs bg-white border border-slate-200 rounded px-1.5 py-0.5"
              />
            ) : (
              <span className="font-medium truncate">{phone}</span>
            )}
          </div>
        )}

        {(email || isEditing) && (
          <div className="flex items-center space-x-2 text-slate-700 bg-slate-50 p-2 rounded-lg border border-slate-100">
            <MailIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            {isEditing ? (
              <input
                type="text"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email address"
                className="w-full text-xs bg-white border border-slate-200 rounded px-1.5 py-0.5"
              />
            ) : (
              <span className="font-medium truncate">{email}</span>
            )}
          </div>
        )}

        {(meetingContext || isEditing) && (
          <div className="flex items-center space-x-2 text-slate-700 bg-slate-50 p-2 rounded-lg border border-slate-100 sm:col-span-2">
            <CalendarIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            {isEditing ? (
              <input
                type="text"
                value={meetingContext}
                onChange={(e) => setMeetingContext(e.target.value)}
                placeholder="Context: Where/how you met"
                className="w-full text-xs bg-white border border-slate-200 rounded px-1.5 py-0.5"
              />
            ) : (
              <span className="truncate">
                Met: <strong className="font-medium text-slate-800">{meetingContext}</strong>
                {introducer && ` (Introduced by ${introducer})`}
              </span>
            )}
          </div>
        )}

        {(commitmentTitle || isEditing) && (
          <div className="flex items-center space-x-2 text-indigo-900 bg-indigo-50/70 p-2 rounded-lg border border-indigo-100 sm:col-span-2">
            <CheckIcon className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
            {isEditing ? (
              <input
                type="text"
                value={commitmentTitle}
                onChange={(e) => setCommitmentTitle(e.target.value)}
                placeholder="Follow-up reminder"
                className="w-full text-xs bg-white border border-indigo-200 rounded px-1.5 py-0.5"
              />
            ) : (
              <span className="truncate">
                Reminder: <strong className="font-medium">{commitmentTitle}</strong>
              </span>
            )}
          </div>
        )}
      </div>

      {/* Error Message */}
      {errorMsg && (
        <div className="mb-3 p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center space-x-2">
          <AlertCircleIcon className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-100">
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            disabled={committing}
            className="px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-100 transition"
          >
            Dismiss
          </button>
        )}

        <button
          type="button"
          onClick={handleConfirm}
          disabled={committing || !name.trim()}
          className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm transition disabled:opacity-50"
        >
          {committing ? (
            <>
              <svg className="animate-spin h-3.5 w-3.5 text-white" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              <span>Saving...</span>
            </>
          ) : (
            <>
              <CheckIcon className="w-3.5 h-3.5" />
              <span>Confirm & Save to Dossier</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
