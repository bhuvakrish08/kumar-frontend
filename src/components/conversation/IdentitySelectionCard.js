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
  const [selectedId, setSelectedId] = useState(null);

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
    <div className={`p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3 ${className}`}>
      <div className="flex items-start gap-2.5 pb-2.5 border-b border-[#E2E8F0]">
        <div className="w-7 h-7 rounded-lg bg-[#F9FAFB] border border-[#CBD7E6] text-[#B7791F] flex items-center justify-center shrink-0">
          <AlertCircleIcon className="w-4 h-4" />
        </div>
        <div>
          <h4 className="text-[13px] font-semibold text-[#0F172A]">
            Which {targetName} are you referring to?
          </h4>
          <p className="text-[12px] text-[#475569]">
            Multiple contacts match this name. Choose one to avoid duplicates.
          </p>
        </div>
      </div>

      <div className="space-y-1.5">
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
              className={`w-full flex items-center justify-between p-2.5 rounded-xl border text-left transition-colors ${
                isSelected
                  ? 'border-[#0F2A4A] bg-[#F1F5F9]'
                  : 'border-[#E2E8F0] bg-white hover:bg-[#F8FAFC]'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <PersonAvatar name={fullName} size="md" />
                <div className="min-w-0">
                  <span className="block text-[13px] font-medium text-[#0F172A] truncate">{fullName}</span>
                  <span className="block text-[12px] text-[#475569] truncate">
                    {cand.job_title ? `${cand.job_title} at ` : ''}
                    <span className="font-medium text-[#0F172A]">
                      {cand.company_name || cand.company || 'Independent'}
                    </span>
                  </span>
                </div>
              </div>

              <div className="shrink-0 ml-2">
                {isSelected ? (
                  <span className="w-5 h-5 rounded-full bg-[#0F2A4A] text-white flex items-center justify-center">
                    <CheckIcon className="w-3 h-3" />
                  </span>
                ) : (
                  <ChevronRightIcon className="w-4 h-4 text-[#94A3B8]" />
                )}
              </div>
            </button>
          );
        })}

        <button
          type="button"
          onClick={handleChooseNew}
          className={`w-full flex items-center justify-between p-2.5 rounded-xl border border-dashed text-left transition-colors ${
            selectedId === 'NEW_PERSON'
              ? 'border-[#0F2A4A] bg-[#F1F5F9] text-[#0F172A]'
              : 'border-[#D5D9E0] bg-white hover:bg-[#F8FAFC] text-[#0F172A]'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-[#F1F5F9] border border-[#E2E8F0] flex items-center justify-center text-[#475569] shrink-0">
              <PlusIcon className="w-4 h-4" />
            </div>
            <div>
              <span className="block text-[13px] font-medium">Create as new person</span>
              <span className="block text-[11.5px] text-[#475569]">Add a distinct profile</span>
            </div>
          </div>
          <ChevronRightIcon className="w-4 h-4 text-[#94A3B8]" />
        </button>
      </div>
    </div>
  );
}
