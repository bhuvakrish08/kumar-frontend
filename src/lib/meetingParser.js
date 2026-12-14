/**
 * Meeting & Reminder Parser for Dossier PRM
 * Accurately extracts target contact, date/time, and title from natural language meeting/task requests.
 */

export function parseMeetingOrReminder(rawText, activePerson = null, contacts = []) {
  const text = (rawText || '').trim();
  const lower = text.toLowerCase();

  // 1. Detection: Is this asking to schedule a meeting, call, or set a reminder?
  const isScheduleVerb = /^(?:schedule|set\s*up|arrange|book|add|plan)\s+(?:a\s+)?(?:meeting|call|catch-up|sync|appointment)\b/i.test(text);
  const isMeetingPrefix = /^(?:meeting|call|sync|appointment)\s+(?:with\s+|for\s+|at\s+|tomorrow|next\s+|on\s+)/i.test(text);
  const isReminderPrefix = /^(?:remind\s+me\s+to|remind\s+me\s+about|follow\s*up\s+with|follow-up\s+with|create\s+a\s+reminder|set\s+a\s+reminder|todo:|to-do:)\s+/i.test(text);
  const isContainsSchedule = /\b(?:schedule|set\s*up)\s+(?:a\s+)?(?:meeting|call|sync)\b/i.test(text);

  // Guard against narrative meeting notes like "Met Susan yesterday... Remind me to call her"
  const isFullNarrativeNote = /\b(?:met\s+[a-z]+|first\s+met|had\s+lunch\s+with|had\s+dinner\s+with)\b/i.test(text);

  if (isFullNarrativeNote) {
    return null;
  }

  if (!isScheduleVerb && !isMeetingPrefix && !isReminderPrefix && !isContainsSchedule) {
    return null;
  }

  // 2. Identify Target Contact
  let targetContact = activePerson;

  if (!targetContact && contacts && contacts.length > 0) {
    // Search contacts by name mentioned in text
    for (const c of contacts) {
      const fn = (c.first_name || '').toLowerCase().trim();
      const ln = (c.last_name || '').toLowerCase().trim();
      const fullName = `${fn} ${ln}`.trim();
      const nick = (c.nickname || '').toLowerCase().trim();

      if (fullName && fullName.length > 3 && lower.includes(fullName)) {
        targetContact = c;
        break;
      }
      if (fn && fn.length >= 3) {
        const regex = new RegExp(`\\b${fn}\\b`, 'i');
        if (regex.test(text)) {
          targetContact = c;
          break;
        }
      }
      if (nick && nick.length >= 3) {
        const regex = new RegExp(`\\b${nick}\\b`, 'i');
        if (regex.test(text)) {
          targetContact = c;
          break;
        }
      }
    }
  }

  // 3. Extract Date and Time
  const now = new Date();
  let targetDate = new Date(now);
  let timeStr = '10:00:00';
  let humanTime = '10:00 AM';
  let hasSpecificTime = false;

  // Time pattern: e.g. "at 3pm", "3:30 pm", "15:00", "at 11am"
  const timeMatch = text.match(/(?:at\s+)?\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/i);
  if (timeMatch && (timeMatch[3] || /\bat\s+\d/i.test(text))) {
    let hours = parseInt(timeMatch[1], 10);
    const minutes = parseInt(timeMatch[2] || '0', 10);
    const ampm = (timeMatch[3] || '').toLowerCase();
    if (ampm === 'pm' && hours < 12) hours += 12;
    if (ampm === 'am' && hours === 12) hours = 0;
    if (hours >= 0 && hours <= 23 && minutes >= 0 && minutes <= 59) {
      hasSpecificTime = true;
      timeStr = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:00`;
      const period = hours >= 12 ? 'PM' : 'AM';
      const displayHours = hours % 12 || 12;
      humanTime = `${displayHours}:${String(minutes).padStart(2, '0')} ${period}`;
    }
  }

  // Relative Date Clues
  let humanDate = 'Tomorrow';
  if (/\btoday\b/i.test(text)) {
    humanDate = 'Today';
  } else if (/\btomorrow\b/i.test(text)) {
    targetDate.setDate(targetDate.getDate() + 1);
    humanDate = 'Tomorrow';
  } else {
    const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    let foundDay = false;
    for (let i = 0; i < days.length; i++) {
      const dName = days[i];
      if (new RegExp(`\\b(?:next\\s+|on\\s+)?${dName}\\b`, 'i').test(text)) {
        const currentDay = targetDate.getDay();
        let diff = (i - currentDay + 7) % 7;
        if (diff === 0 || /\bnext\s+/i.test(text)) diff += 7;
        targetDate.setDate(targetDate.getDate() + diff);
        humanDate = `Next ${dName.charAt(0).toUpperCase() + dName.slice(1)}`;
        foundDay = true;
        break;
      }
    }
    if (!foundDay) {
      // Default to tomorrow if not specified
      targetDate.setDate(targetDate.getDate() + 1);
      humanDate = 'Tomorrow';
    }
  }

  const y = targetDate.getFullYear();
  const m = String(targetDate.getMonth() + 1).padStart(2, '0');
  const d = String(targetDate.getDate()).padStart(2, '0');
  const isoDueTime = `${y}-${m}-${d} ${timeStr}`;
  const dueDateText = hasSpecificTime ? `${humanDate} at ${humanTime}` : humanDate;

  // 4. Construct Clean Title
  let title = '';
  if (targetContact) {
    const contactFullName = `${targetContact.first_name} ${targetContact.last_name || ''}`.trim();
    if (isReminderPrefix) {
      title = `Follow up with ${contactFullName}`;
    } else {
      title = `Meeting with ${contactFullName}`;
    }
  } else {
    if (isReminderPrefix) {
      title = text.replace(/^(?:remind\s+me\s+to|remind\s+me\s+about|follow\s*up\s+with|create\s+a\s+reminder|set\s+a\s+reminder|todo:|to-do:)\s+/i, '').trim();
    } else {
      title = `Scheduled Meeting (${dueDateText})`;
    }
  }

  // Capitalize first letter
  title = title.charAt(0).toUpperCase() + title.slice(1);

  return {
    isMeetingRequest: true,
    targetContact,
    title,
    details: text,
    dueTime: isoDueTime,
    dueDateText,
    type: isReminderPrefix ? 'follow_up' : 'appointment'
  };
}
