'use client';

import { useState, memo } from 'react';
import { PhoneIcon, MessageSquareIcon, WhatsAppIcon, MailIcon, ChevronRightIcon } from '../common/Icons';
import { Modal } from '../ui/Overlay';
import { dispatchCommunicationAction } from '@/lib/formatters';

function ActionStrip({ contact, className = '', compact = false }) {
  const [selectorModal, setSelectorModal] = useState(null);

  if (!contact) return null;

  const phones = [];
  if (contact.mobile_phone) phones.push({ label: 'Mobile', number: contact.mobile_phone });
  if (contact.primary_phone && contact.primary_phone !== contact.mobile_phone) {
    phones.push({ label: 'Work / Primary', number: contact.primary_phone });
  }

  const emails = [];
  if (contact.primary_email) emails.push({ label: 'Primary', email: contact.primary_email });
  if (contact.personal_email && contact.personal_email !== contact.primary_email) {
    emails.push({ label: 'Personal', email: contact.personal_email });
  }

  const executePhoneAction = (channel, rawNumber) => {
    dispatchCommunicationAction(channel, rawNumber);
    setSelectorModal(null);
  };

  const executeEmailAction = (rawEmail) => {
    dispatchCommunicationAction('email', rawEmail);
    setSelectorModal(null);
  };

  const handleAction = (channel) => {
    if (channel === 'call' || channel === 'sms' || channel === 'whatsapp') {
      if (phones.length === 0) return;
      if (phones.length === 1) {
        executePhoneAction(channel, phones[0].number);
      } else {
        setSelectorModal({
          channel,
          type: 'phone',
          title: `Select number for ${channel}`,
          options: phones
        });
      }
    } else if (channel === 'email') {
      if (emails.length === 0) return;
      if (emails.length === 1) {
        executeEmailAction(emails[0].email);
      } else {
        setSelectorModal({
          channel: 'email',
          type: 'email',
          title: 'Select email address',
          options: emails
        });
      }
    }
  };

  const hasPhone = phones.length > 0;
  const hasEmail = emails.length > 0;

  const btnClass = compact
    ? 'w-7 h-7 sm:w-8 sm:h-8 rounded-lg text-[#475569] hover:text-[#0F2A4A] bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] transition-colors flex items-center justify-center shrink-0'
    : 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-medium text-[#0F172A] bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] transition-colors';

  return (
    <>
      <div className={`flex items-center gap-1.5 ${compact ? 'flex-nowrap' : 'flex-wrap'} ${className}`}>
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); handleAction('call'); }}
          disabled={!hasPhone}
          title={hasPhone ? `Call ${phones[0].number}` : 'No phone recorded'}
          className={`${btnClass} ${!hasPhone ? 'opacity-35 cursor-not-allowed' : 'hover:border-[#BBF7D0] hover:bg-[#ECFDF5]/60'}`}
        >
          <PhoneIcon className="w-3.5 h-3.5 text-[#16A36A]" />
          {!compact && <span>Call</span>}
        </button>

        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); handleAction('sms'); }}
          disabled={!hasPhone}
          title={hasPhone ? `Message ${phones[0].number}` : 'No phone recorded'}
          className={`${btnClass} ${!hasPhone ? 'opacity-35 cursor-not-allowed' : 'hover:border-[#BAE6FD] hover:bg-[#F0F9FF]/70'}`}
        >
          <MessageSquareIcon className="w-3.5 h-3.5 text-[#0284C7]" />
          {!compact && <span>Message</span>}
        </button>

        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); handleAction('whatsapp'); }}
          disabled={!hasPhone}
          title={hasPhone ? `WhatsApp ${phones[0].number}` : 'No phone recorded'}
          className={`${btnClass} ${!hasPhone ? 'opacity-35 cursor-not-allowed' : 'hover:border-[#BBF7D0] hover:bg-[#ECFDF5]/60'}`}
        >
          <WhatsAppIcon className="w-3.5 h-3.5 text-[#16A36A]" />
          {!compact && <span>WhatsApp</span>}
        </button>

        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); handleAction('email'); }}
          disabled={!hasEmail}
          title={hasEmail ? `Email ${emails[0].email}` : 'No email recorded'}
          className={`${btnClass} ${!hasEmail ? 'opacity-35 cursor-not-allowed' : 'hover:border-[#CBD7E6] hover:bg-[#EAF0F6]/70'}`}
        >
          <MailIcon className="w-3.5 h-3.5 text-[#0F2A4A]" />
          {!compact && <span>Email</span>}
        </button>
      </div>

      {selectorModal ? (
        <Modal
          isOpen
          onClose={() => setSelectorModal(null)}
          title={selectorModal.title || ''}
          maxWidth="max-w-sm"
        >
          <div className="p-4 space-y-2">
            {(selectorModal.options || []).map((opt, idx) => (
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
                className="w-full flex items-center justify-between p-3 rounded-xl border border-[#E2E8F0] hover:border-[#0F2A4A] hover:bg-[#F8FAFC] transition-colors text-left text-[13px]"
              >
                <div>
                  <span className="block font-medium text-[#0F172A]">{opt.number || opt.email}</span>
                  <span className="block text-[11.5px] text-[#475569]">{opt.label}</span>
                </div>
                <ChevronRightIcon className="w-4 h-4 text-[#94A3B8]" />
              </button>
            ))}
          </div>
        </Modal>
      ) : null}
    </>
  );
}

export default memo(ActionStrip);
