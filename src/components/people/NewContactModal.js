'use client';

import { useState } from 'react';
import { apiFetch } from '@/lib/api';
import { Modal } from '../ui/Overlay';
import { FormField } from '../ui/FormControls';
import { PrimaryButton, SecondaryButton } from '../ui/Button';
import { PlusIcon, AlertCircleIcon } from '../common/Icons';
import { CATEGORY_OPTIONS, FIELD_INPUT_CLASS as INPUT_CLASS } from '@/lib/constants';

export default function NewContactModal({
  isOpen,
  onClose,
  onContactCreated
}) {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [category, setCategory] = useState('Business');
  const [mobilePhone, setMobilePhone] = useState('');
  const [primaryEmail, setPrimaryEmail] = useState('');
  const [location, setLocation] = useState('');
  const [birthday, setBirthday] = useState('');
  const [website, setWebsite] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [metContext, setMetContext] = useState('');
  const [personalNotes, setPersonalNotes] = useState('');

  const [duplicates, setDuplicates] = useState([]);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const resetForm = () => {
    setFirstName('');
    setLastName('');
    setCompanyName('');
    setJobTitle('');
    setCategory('Business');
    setMobilePhone('');
    setPrimaryEmail('');
    setLocation('');
    setBirthday('');
    setWebsite('');
    setTagsInput('');
    setMetContext('');
    setPersonalNotes('');
    setDuplicates([]);
    setErrorMsg('');
  };

  const buildPayload = () => {
    const tags = tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    return {
      first_name: firstName.trim(),
      last_name: lastName.trim() || null,
      company_name: companyName.trim() || null,
      job_title: jobTitle.trim() || null,
      category: category || null,
      mobile_phone: mobilePhone.trim() || null,
      primary_phone: mobilePhone.trim() || null,
      primary_email: primaryEmail.trim() || null,
      location: location.trim() || null,
      birthday: birthday.trim() || null,
      website: website.trim() || null,
      tags,
      met_context: metContext.trim() || null,
      personal_notes: personalNotes.trim() || null
    };
  };

  const performCreate = async (payload) => {
    try {
      setSaving(true);
      setErrorMsg('');

      const result = await apiFetch('/contacts', {
        method: 'POST',
        body: JSON.stringify(payload)
      });

      const createdContact = result.contact || {
        id: result.id,
        ...payload
      };

      resetForm();
      if (onContactCreated) {
        onContactCreated(createdContact);
      }
      onClose();
    } catch (err) {
      console.error('Create contact error:', err);
      setErrorMsg(err.message || 'Failed to create contact');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!firstName.trim()) {
      setErrorMsg('First name is required');
      return;
    }

    const payload = buildPayload();

    if (duplicates.length === 0) {
      try {
        setSaving(true);
        setErrorMsg('');
        const dupRes = await apiFetch('/contacts/check-duplicates', {
          method: 'POST',
          body: JSON.stringify({
            first_name: payload.first_name,
            last_name: payload.last_name,
            primary_email: payload.primary_email,
            mobile_phone: payload.mobile_phone,
            company_name: payload.company_name
          })
        });

        if (dupRes?.hasDuplicates && Array.isArray(dupRes.duplicates) && dupRes.duplicates.length > 0) {
          setDuplicates(dupRes.duplicates);
          setSaving(false);
          return;
        }
      } catch (dupErr) {
        console.warn('Duplicate check skipped:', dupErr.message);
      } finally {
        setSaving(false);
      }
    }

    await performCreate(payload);
  };

  const handleCloseModal = () => {
    resetForm();
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleCloseModal}
      title="New Contact"
      subtitle="Add a person to your private relationship memory"
      maxWidth="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="p-5 space-y-4">
        {errorMsg && (
          <div className="p-3 rounded-[10px] bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] text-[12.5px] font-medium">
            {errorMsg}
          </div>
        )}

        {duplicates.length > 0 && (
          <div className="p-3.5 rounded-xl bg-[#F9FAFB] border border-[#CBD7E6] text-[12px] space-y-2.5">
            <div className="flex items-start gap-2 text-[#0F172A] font-semibold">
              <AlertCircleIcon className="w-4 h-4 shrink-0 mt-0.5" />
              <span>Possible duplicate contact detected</span>
            </div>
            <div className="space-y-1.5">
              {duplicates.map((d, idx) => (
                <div key={idx} className="p-2.5 rounded-lg bg-white border border-[#CBD7E6] text-[#0F172A]">
                  <span className="font-semibold">
                    {d.contact?.first_name} {d.contact?.last_name || ''}
                  </span>
                  {d.contact?.company_name ? ` · ${d.contact.company_name}` : ''}
                  {d.contact?.primary_email ? ` (${d.contact.primary_email})` : ''}
                  <span className="block text-[11px] text-[#0F172A] mt-0.5">
                    Matched by: {(d.reasons || []).join(', ')}
                  </span>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <SecondaryButton onClick={() => setDuplicates([])} className="text-[12px] py-1.5 px-3">
                Edit Details
              </SecondaryButton>
              <PrimaryButton
                onClick={() => performCreate(buildPayload())}
                loading={saving}
                className="text-[12px] py-1.5 px-3"
              >
                Save Anyway
              </PrimaryButton>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <FormField label="First Name" required>
            <input
              type="text"
              required
              value={firstName}
              onChange={(e) => { setFirstName(e.target.value); setDuplicates([]); }}
              className={INPUT_CLASS}
            />
          </FormField>
          <FormField label="Last Name">
            <input
              type="text"
              value={lastName}
              onChange={(e) => { setLastName(e.target.value); setDuplicates([]); }}
              className={INPUT_CLASS}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <FormField label="Company">
            <input
              type="text"
              value={companyName}
              onChange={(e) => { setCompanyName(e.target.value); setDuplicates([]); }}
              className={INPUT_CLASS}
            />
          </FormField>
          <FormField label="Job Title">
            <input
              type="text"
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              className={INPUT_CLASS}
            />
          </FormField>
          <FormField label="Category">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className={INPUT_CLASS}
            >
              {CATEGORY_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>{opt}</option>
              ))}
            </select>
          </FormField>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <FormField label="Mobile Phone">
            <input
              type="text"
              value={mobilePhone}
              onChange={(e) => { setMobilePhone(e.target.value); setDuplicates([]); }}
              className={INPUT_CLASS}
            />
          </FormField>
          <FormField label="Email Address">
            <input
              type="email"
              value={primaryEmail}
              onChange={(e) => { setPrimaryEmail(e.target.value); setDuplicates([]); }}
              className={INPUT_CLASS}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <FormField label="Location">
            <input
              type="text"
              placeholder="e.g. San Francisco"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className={INPUT_CLASS}
            />
          </FormField>
          <FormField label="Birthday">
            <input
              type="date"
              value={birthday}
              onChange={(e) => setBirthday(e.target.value)}
              className={INPUT_CLASS}
            />
          </FormField>
          <FormField label="Website / LinkedIn">
            <input
              type="text"
              placeholder="https://..."
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              className={INPUT_CLASS}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <FormField label="How We Met">
            <input
              type="text"
              value={metContext}
              onChange={(e) => setMetContext(e.target.value)}
              className={INPUT_CLASS}
            />
          </FormField>
          <FormField label="Tags" hint="Comma separated">
            <input
              type="text"
              placeholder="Investor, AI, SaaS"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              className={INPUT_CLASS}
            />
          </FormField>
        </div>

        <FormField label="Notes & Interests">
          <textarea
            rows={3}
            value={personalNotes}
            onChange={(e) => setPersonalNotes(e.target.value)}
            className="w-full text-[13px] p-3 bg-white border border-[#E2E8F0] rounded-[10px] text-[#0F172A] focus:border-[#0F2A4A] focus:ring-2 focus:ring-[#0F2A4A]/15 focus:outline-none resize-none transition"
          />
        </FormField>

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#F1F5F9]">
          <SecondaryButton onClick={handleCloseModal} disabled={saving}>
            Cancel
          </SecondaryButton>
          <PrimaryButton
            type="submit"
            loading={saving}
            disabled={!firstName.trim()}
          >
            <PlusIcon className="w-3.5 h-3.5" />
            <span>Create Contact</span>
          </PrimaryButton>
        </div>
      </form>
    </Modal>
  );
}
