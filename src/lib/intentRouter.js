import { apiFetch } from './api';
import { parseMeetingOrReminder } from './meetingParser';

/**
 * Classifies and routes user messages across the 4 core Dossier intents:
 * 1. ACT (Direct communications handoff: Call, SMS, WhatsApp, Email)
 * 2. FIND (Associative & structured natural language query retrieval)
 * 3. REMIND / SCHEDULE (Dedicated meeting scheduling and follow-up commitments)
 * 4. REMEMBER (Declarative meeting notes, new people, and career transitions)
 */

export async function routeUserMessage(rawMessage, context = {}) {
  const text = (rawMessage || '').trim();
  if (!text) {
    throw new Error('Message cannot be empty');
  }

  const { activePerson = null, contacts = [] } = context;
  const lower = text.toLowerCase();

  // 1. ACT INTENT: Direct communication handoff commands
  const actMatch = text.match(/^(call|dial|phone|sms|text|whatsapp|wa|email|mail)\s+(.+)$/i);
  if (actMatch) {
    const rawAction = actMatch[1].toLowerCase();
    const targetName = actMatch[2].replace(/[.?!]$/, '').trim();

    let channel = 'call';
    if (rawAction === 'sms' || rawAction === 'text') channel = 'sms';
    else if (rawAction === 'whatsapp' || rawAction === 'wa') channel = 'whatsapp';
    else if (rawAction === 'email' || rawAction === 'mail') channel = 'email';

    // Find candidate in user's contacts
    const matchingContacts = contacts.filter((c) => {
      const fn = `${c.first_name || ''} ${c.last_name || ''}`.toLowerCase();
      const nick = (c.nickname || '').toLowerCase();
      return fn.includes(targetName.toLowerCase()) || nick.includes(targetName.toLowerCase());
    });

    if (matchingContacts.length === 1) {
      const contact = matchingContacts[0];
      return {
        intent: 'ACT',
        channel,
        contact,
        answerText: `Opening ${channel.toUpperCase()} for ${contact.first_name} ${contact.last_name || ''}...`,
        requiresAction: true
      };
    } else if (matchingContacts.length > 1) {
      return {
        intent: 'AMBIGUOUS_ACT',
        targetName,
        channel,
        candidates: matchingContacts,
        answerText: `Which ${targetName} would you like to ${channel}?`
      };
    }
  }

  // 2. FIND INTENT: Natural language questions & associative retrieval
  const isQuestion =
    /^(who|what|where|when|which|why|how|tell me about|find|search|lookup|show me)\b/i.test(text) ||
    text.endsWith('?');

  if (isQuestion) {
    try {
      const askResult = await apiFetch('/ask-dossier', {
        method: 'POST',
        body: JSON.stringify({ query: text })
      });

      return {
        intent: 'FIND',
        data: askResult,
        answerText: askResult.answer
      };
    } catch (err) {
      console.warn('Ask Dossier query error:', err);
      return {
        intent: 'ERROR',
        answerText: `Failed to query Dossier memory: ${err.message}`
      };
    }
  }

  // 3. REMIND / SCHEDULE MEETING INTENT (Schedules meetings, adds follow-ups directly to To-dos)
  const meetingCheck = parseMeetingOrReminder(text, activePerson, contacts);
  if (meetingCheck) {
    try {
      const payload = {
        contact_id: meetingCheck.targetContact?.id || null,
        type: meetingCheck.type,
        title: meetingCheck.title,
        details: meetingCheck.details,
        due_time: meetingCheck.dueTime
      };

      const created = await apiFetch('/commitments', {
        method: 'POST',
        body: JSON.stringify(payload)
      });

      const contactName = meetingCheck.targetContact
        ? `${meetingCheck.targetContact.first_name} ${meetingCheck.targetContact.last_name || ''}`.trim()
        : null;

      return {
        intent: 'REMIND',
        createdCommitment: created,
        targetContact: meetingCheck.targetContact,
        data: {
          id: created.id,
          title: created.title,
          contactName,
          contactId: meetingCheck.targetContact?.id || null,
          dueDateText: meetingCheck.dueDateText,
          dueTime: meetingCheck.dueTime,
          isSaved: true
        },
        answerText: contactName
          ? `Scheduled meeting with ${contactName} (${meetingCheck.dueDateText}). Added to ${meetingCheck.targetContact.first_name}'s dossier and your active To-dos.`
          : `Scheduled "${meetingCheck.title}" (${meetingCheck.dueDateText}). Added to your active To-dos.`
      };
    } catch (err) {
      console.warn('Direct commitment save error, falling back to preview:', err);
      return {
        intent: 'REMIND',
        data: {
          title: meetingCheck.title,
          contactName: meetingCheck.targetContact
            ? `${meetingCheck.targetContact.first_name} ${meetingCheck.targetContact.last_name || ''}`.trim()
            : null,
          contactId: meetingCheck.targetContact?.id || null,
          dueDateText: meetingCheck.dueDateText,
          dueTime: meetingCheck.dueTime,
          isSaved: false
        },
        answerText: `I drafted this commitment for ${meetingCheck.targetContact?.first_name || 'you'}. Confirm below to save to To-dos:`
      };
    }
  }

  // 4. REMEMBER INTENT: Declarative relationship memories & meeting notes
  try {
    let enhancedContent = text;
    if (activePerson && !text.toLowerCase().includes(activePerson.first_name.toLowerCase())) {
      enhancedContent = `Regarding ${activePerson.first_name} ${activePerson.last_name || ''}: ${text}`;
    }

    const analyzeResult = await apiFetch('/tell-dossier/analyze', {
      method: 'POST',
      body: JSON.stringify({ raw_content: enhancedContent })
    });

    const identityRes = analyzeResult.identity_resolution || {};

    // Check for Ambiguity (Scenario 3: Multiple Michaels)
    if (identityRes.decision === 'AMBIGUOUS' && identityRes.candidate_contacts?.length > 1) {
      return {
        intent: 'AMBIGUOUS_IDENTITY',
        data: analyzeResult,
        targetName: analyzeResult.extraction?.person?.firstName || 'this person',
        candidates: identityRes.candidate_contacts,
        answerText: `Which ${analyzeResult.extraction?.person?.firstName || 'contact'} are you referring to?`
      };
    }

    return {
      intent: 'REMEMBER',
      data: analyzeResult,
      answerText: analyzeResult.polished_memory || 'Understood your note. Please review the extracted candidate facts below:'
    };
  } catch (err) {
    console.error('Tell Dossier analysis error:', err);
    return {
      intent: 'ERROR',
      answerText: `Dossier encountered an issue processing your note: ${err.message}`
    };
  }
}
