'use client';

import { useState } from 'react';
import PersonAvatar from '../people/PersonAvatar';
import { AlertCircleIcon, CheckIcon, PlusIcon, ChevronRightIcon } from '../common/Icons';

export default function IdentitySelectionCard({
  targetName = 'this person',
  candidates = [],
  onSelectCandidate,
  onCreateNewPerson,
  className = ''
}) {
  const [selectedId, setSelectedId] = useState(null); // contactId or 'NEW_PERSON'

  const handleChoose = (candidate) => {
    setSelectedId(candidate.id || candidate.contactId);
    if (onSelectCandidate) {
      onSelectCandidate(candidate);
    }
  };

  const handleChooseNew = () => {
    setSelectedId('NEW_PERSON');
    if (onCreateNewPerson) {
      onCreateNewPerson();
    }
  };

  return (
    <div className={`p-4 sm:p-5 rounded-2xl bg-white border border-amber-300 shadow-sm transition-all ${className}`}>
      {/* Header */}
      <div className="flex items-center space-x-2 pb-3 mb-3 border-b border-amber-100">
        <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
          <AlertCircleIcon className="w-4 h-4 text-amber-700" />
        </div>
        <div>
          <h4 className="text-sm font-bold text-slate-900">Which {targetName} are you referring to?</h4>
          <p className="text-[11.5px] text-slate-500">
            Multiple existing contacts match this name. Please select one to avoid duplicate records:
          </p>
        </div>
      </div>

      {/* Candidate List */}
      <div className="space-y-2 mb-4">
        {candidates.map((cand, idx) => {
          const cid = cand.id || cand.contactId;
          const isSelected = selectedId === cid;
          const fullName = cand.first_name || cand.last_name
            ? `${cand.first_name || ''} ${cand.last_name || ''}`.trim()
            : cand.contactName || targetName;

          return (
            <button
              key={idx}
              type="button"
              onClick={() => handleChoose(cand)}
              className={`w-full flex items-center justify-between p-3 rounded-xl border text-left transition ${
                isSelected
                  ? 'border-indigo-600 bg-indigo-50/70 ring-1 ring-indigo-500'
                  : 'border-slate-200 hover:border-indigo-300 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center space-x-3 min-w-0">
                <PersonAvatar name={fullName} size="md" />
                <div className="min-w-0">
                  <span className="block text-sm font-bold text-slate-900 truncate">{fullName}</span>
                  <span className="block text-xs text-slate-500 truncate">
                    {cand.job_title ? `${cand.job_title} at ` : ''}
                    <strong className="text-slate-700">{cand.company_name || cand.company || 'Unknown Org'}</strong>
                  </span>
                </div>
              </div>

              <div className="shrink-0 ml-2">
                {isSelected ? (
                  <span className="w-6 h-6 rounded-full bg-indigo-600 text-white flex items-center justify-center">
                    <CheckIcon className="w-3.5 h-3.5" />
                  </span>
                ) : (
                  <ChevronRightIcon className="w-4 h-4 text-slate-400" />
                )}
              </div>
            </button>
          );
        })}

        {/* Create as New Person option */}
        <button
          type="button"
          onClick={handleChooseNew}
          className={`w-full flex items-center justify-between p-3 rounded-xl border border-dashed text-left transition ${
            selectedId === 'NEW_PERSON'
              ? 'border-indigo-600 bg-indigo-50/70 ring-1 ring-indigo-500 text-indigo-900'
              : 'border-slate-300 hover:border-slate-400 hover:bg-slate-50 text-slate-700'
          }`}
        >
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-600 shrink-0">
              <PlusIcon className="w-4 h-4" />
            </div>
            <div>
              <span className="block text-xs font-bold text-slate-900">Create as a New Person</span>
              <span className="block text-[11px] text-slate-500">This is someone new, not one of the existing contacts above</span>
            </div>
          </div>
          {selectedId === 'NEW_PERSON' && (
            <span className="w-6 h-6 rounded-full bg-indigo-600 text-white flex items-center justify-center">
              <CheckIcon className="w-3.5 h-3.5" />
            </span>
          )}
        </button>
      </div>

      <p className="text-[11px] text-slate-400 text-center">
        Dossier never automatically guesses or merges ambiguous people without your confirmation.
      </p>
    </div>
  );
}
