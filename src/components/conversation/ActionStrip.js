'use client';

import { useState } from 'react';
import { PhoneIcon, MessageSquareIcon, WhatsAppIcon, MailIcon, XIcon, ChevronRightIcon } from '../common/Icons';

export default function ActionStrip({ contact, className = '', compact = false }) {
  const [selectorModal, setSelectorModal] = useState(null); // { type: 'phone' | 'email', channel: 'call' | 'sms' | 'whatsapp' | 'email', options: [] }

  if (!contact) return null;

  // Collect phone numbers
  const phones = [];
  if (contact.mobile_phone) phones.push({ label: 'Mobile', number: contact.mobile_phone });
  if (contact.primary_phone && contact.primary_phone !== contact.mobile_phone) {
    phones.push({ label: 'Work / Primary', number: contact.primary_phone });
  }

  // Collect emails
  const emails = [];
  if (contact.primary_email) emails.push({ label: 'Primary', email: contact.primary_email });
  if (contact.personal_email && contact.personal_email !== contact.primary_email) {
    emails.push({ label: 'Personal', email: contact.personal_email });
  }

  const cleanDigits = (num = '') => num.replace(/[^\d+]/g, '');

  const handleAction = (channel) => {
    if (channel === 'call' || channel === 'sms' || channel === 'whatsapp') {
      if (phones.length === 0) {
        alert('No phone number recorded for this contact.');
        return;
      }
      if (phones.length === 1) {
        executePhoneAction(channel, phones[0].number);
      } else {
        setSelectorModal({
          channel,
          type: 'phone',
          title: `Choose number for ${channel.toUpperCase()}`,
          options: phones
        });
      }
    } else if (channel === 'email') {
      if (emails.length === 0) {
        alert('No email address recorded for this contact.');
        return;
      }
      if (emails.length === 1) {
        executeEmailAction(emails[0].email);
      } else {
        setSelectorModal({
          channel: 'email',
          type: 'email',
          title: 'Choose email address',
          options: emails
        });
      }
    }
  };

  const executePhoneAction = (channel, rawNumber) => {
    const digits = cleanDigits(rawNumber);
    const waDigits = digits.replace(/^\+/, '');

    if (channel === 'call') {
      window.location.href = `tel:${digits}`;
    } else if (channel === 'sms') {
      window.location.href = `sms:${digits}`;
    } else if (channel === 'whatsapp') {
      window.open(`https://wa.me/${waDigits}`, '_blank', 'noopener,noreferrer');
    }
    setSelectorModal(null);
  };

  const executeEmailAction = (rawEmail) => {
    window.location.href = `mailto:${rawEmail.trim()}`;
    setSelectorModal(null);
  };

  const hasPhone = phones.length > 0;
  const hasEmail = emails.length > 0;

  const btnClass = compact
    ? 'w-7 h-7 sm:w-8 sm:h-8 rounded-lg text-slate-600 hover:text-slate-900 bg-slate-50 hover:bg-slate-100 border border-slate-200/90 transition shadow-2xs flex items-center justify-center shrink-0'
    : 'inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200/90 transition shadow-2xs';

  return (
    <>
      <div className={`flex items-center gap-1 sm:gap-1.5 ${compact ? 'flex-nowrap' : 'flex-wrap'} ${className}`}>
        {/* CALL */}
        <button
          type="button"
          onClick={() => handleAction('call')}
          disabled={!hasPhone}
          title={hasPhone ? `Call ${phones[0].number}` : 'No phone number available'}
          className={`${btnClass} ${!hasPhone ? 'opacity-40 cursor-not-allowed' : 'hover:border-indigo-300'}`}
        >
          <PhoneIcon className="w-3.5 h-3.5 text-emerald-600" />
          {!compact && <span>Call</span>}
        </button>

        {/* SMS / TEXT */}
        <button
          type="button"
          onClick={() => handleAction('sms')}
          disabled={!hasPhone}
          title={hasPhone ? `Text ${phones[0].number}` : 'No phone number available'}
          className={`${btnClass} ${!hasPhone ? 'opacity-40 cursor-not-allowed' : 'hover:border-blue-300'}`}
        >
          <MessageSquareIcon className="w-3.5 h-3.5 text-blue-600" />
          {!compact && <span>Text</span>}
        </button>

        {/* WHATSAPP */}
        <button
          type="button"
          onClick={() => handleAction('whatsapp')}
          disabled={!hasPhone}
          title={hasPhone ? `WhatsApp ${phones[0].number}` : 'No phone number available'}
          className={`${btnClass} ${!hasPhone ? 'opacity-40 cursor-not-allowed' : 'hover:border-emerald-300'}`}
        >
          <WhatsAppIcon className="w-3.5 h-3.5 text-emerald-500" />
          {!compact && <span>WhatsApp</span>}
        </button>

        {/* EMAIL */}
        <button
          type="button"
          onClick={() => handleAction('email')}
          disabled={!hasEmail}
          title={hasEmail ? `Email ${emails[0].email}` : 'No email available'}
          className={`${btnClass} ${!hasEmail ? 'opacity-40 cursor-not-allowed' : 'hover:border-purple-300'}`}
        >
          <MailIcon className="w-3.5 h-3.5 text-purple-600" />
          {!compact && <span>Email</span>}
        </button>
      </div>

      {/* Multiple Number / Email Selector Modal */}
      {selectorModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-sm w-full p-5 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-3">
              <h4 className="text-sm font-bold text-slate-900">{selectorModal.title}</h4>
              <button
                type="button"
                onClick={() => setSelectorModal(null)}
                className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              {selectorModal.options.map((opt, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    if (selectorModal.type === 'phone') {
                      executePhoneAction(selectorModal.channel, opt.number);
                    } else {
                      executeEmailAction(opt.email);
                    }
                  }}
                  className="w-full flex items-center justify-between p-3 rounded-xl border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/50 transition text-left text-xs"
                >
                  <div>
                    <span className="block font-semibold text-slate-900">{opt.number || opt.email}</span>
                    <span className="block text-[11px] text-slate-500">{opt.label}</span>
                  </div>
                  <ChevronRightIcon className="w-4 h-4 text-slate-400" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
