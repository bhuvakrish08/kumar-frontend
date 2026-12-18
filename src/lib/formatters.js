export function formatContactName(contact, fallback = '') {
  if (!contact) return fallback;
  const name = [contact.first_name, contact.last_name].filter(Boolean).join(' ').trim();
  return name || fallback;
}

export function getInitials(name = '', fallback = '?') {
  const trimmed = String(name || '').trim();
  if (!trimmed) return fallback;
  const parts = trimmed.split(/\s+/);
  if (parts.length === 1) {
    return parts[0].substring(0, 2).toUpperCase();
  }
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function formatRelativeTime(isoStr) {
  if (!isoStr) return '';
  const dt = new Date(isoStr);
  if (isNaN(dt.getTime())) return '';
  const now = new Date();
  const sameDay =
    dt.getFullYear() === now.getFullYear() &&
    dt.getMonth() === now.getMonth() &&
    dt.getDate() === now.getDate();

  if (sameDay) {
    return dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return dt.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export function formatShortDate(isoStr) {
  if (!isoStr) return '';
  const dt = new Date(isoStr);
  if (isNaN(dt.getTime())) return '';
  return dt.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export function formatTimeShort(isoStr) {
  if (!isoStr) return '';
  const dt = new Date(isoStr);
  if (isNaN(dt.getTime())) return '';
  return dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function toDateInputValue(val) {
  if (!val) return '';
  return String(val).slice(0, 10);
}

export function cleanPhoneDigits(num = '') {
  return String(num || '').replace(/[^\d+]/g, '');
}

export function dispatchCommunicationAction(channel, target) {
  if (typeof window === 'undefined' || !target) return;
  if (channel === 'call') {
    window.location.href = `tel:${cleanPhoneDigits(target)}`;
  } else if (channel === 'sms') {
    window.location.href = `sms:${cleanPhoneDigits(target)}`;
  } else if (channel === 'whatsapp') {
    const waDigits = cleanPhoneDigits(target).replace(/^\+/, '');
    window.open(`https://wa.me/${waDigits}`, '_blank', 'noopener,noreferrer');
  } else if (channel === 'email') {
    window.location.href = `mailto:${String(target).trim()}`;
  }
}

export function getBrowserTimeZone() {
  if (typeof Intl === 'undefined') return 'UTC';
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
}

export function generateIdempotencyKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `idem_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}
