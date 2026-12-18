'use client';

import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { apiFetch } from '@/lib/api';
import { DEFAULT_SUGGESTED_PILLS } from '@/lib/constants';

export function useCrmWorkspace(userProfile) {
  const [conversations, setConversations] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [commitments, setCommitments] = useState([]);
  const [suggestedPills, setSuggestedPills] = useState(DEFAULT_SUGGESTED_PILLS);

  const [activePerson, setActivePerson] = useState(null);
  const [personInteractions, setPersonInteractions] = useState([]);
  const [personHistory, setPersonHistory] = useState([]);
  const [personSources, setPersonSources] = useState([]);
  const [personMemories, setPersonMemories] = useState([]);

  const contactsRef = useRef(contacts);
  const conversationsRef = useRef(conversations);
  contactsRef.current = contacts;
  conversationsRef.current = conversations;

  const personReqIdRef = useRef(0);
  const personAbortRef = useRef(null);

  useEffect(() => {
    return () => {
      if (personAbortRef.current) {
        personAbortRef.current.abort();
      }
    };
  }, []);

  const syncUrlParams = useCallback((convId = null, contactId = null) => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    if (convId && convId !== 'new') {
      url.searchParams.set('conversationId', String(convId));
    } else {
      url.searchParams.delete('conversationId');
    }
    if (contactId) {
      url.searchParams.set('contactId', String(contactId));
    } else {
      url.searchParams.delete('contactId');
    }
    window.history.replaceState(null, '', `${url.pathname}${url.search}`);
  }, []);

  const upsertConversation = useCallback((conv) => {
    if (!conv?.id) return;
    setConversations((prev) => {
      const rest = prev.filter((c) => String(c.id) !== String(conv.id));
      return [conv, ...rest];
    });
  }, []);

  const upsertContact = useCallback((contact) => {
    if (!contact?.id) return;
    setContacts((prev) => {
      const exists = prev.some((c) => String(c.id) === String(contact.id));
      if (exists) {
        return prev.map((c) => (String(c.id) === String(contact.id) ? { ...c, ...contact } : c));
      }
      return [contact, ...prev];
    });
  }, []);

  const upsertCommitment = useCallback((task) => {
    if (!task?.id) return;
    setCommitments((prev) => {
      const exists = prev.some((c) => String(c.id) === String(task.id));
      if (exists) {
        return prev.map((c) => (String(c.id) === String(task.id) ? task : c));
      }
      return [task, ...prev];
    });
  }, []);

  const refreshCrmCollections = useCallback(async () => {
    const [convRes, cData, tData] = await Promise.all([
      apiFetch('/conversations?limit=40').catch(() => ({ conversations: [] })),
      apiFetch('/contacts').catch(() => []),
      apiFetch('/tasks').catch(() => [])
    ]);
    if (Array.isArray(convRes?.conversations)) {
      setConversations(convRes.conversations);
    }
    if (Array.isArray(cData)) {
      setContacts(cData);
    }
    if (Array.isArray(tData)) {
      setCommitments(tData);
    }
    return {
      conversations: convRes?.conversations || [],
      contacts: Array.isArray(cData) ? cData : [],
      tasks: Array.isArray(tData) ? tData : []
    };
  }, []);

  const loadPersonDetails = useCallback(async (personId, personObj = null) => {
    if (!personId) return;
    if (personAbortRef.current) {
      personAbortRef.current.abort();
    }
    const controller = new AbortController();
    personAbortRef.current = controller;
    const reqId = ++personReqIdRef.current;

    try {
      const details = await apiFetch(`/contacts/${personId}`, { signal: controller.signal });
      if (reqId !== personReqIdRef.current || !details) return;

      const resolved = details.contact || personObj;
      if (resolved) {
        setActivePerson(resolved);
        upsertContact(resolved);
      }
      setPersonInteractions(details.interactions || []);
      setPersonSources(details.sources || []);
      setPersonHistory(details.contact?.history || details.contact?.employment_history || []);
      setPersonMemories(details.memories || []);
    } catch (err) {
      if (err?.name !== 'AbortError') {
        console.warn('Failed to load person details:', err.message);
      }
    }
  }, [upsertContact]);

  const loadWorkspaceBootstrap = useCallback(async () => {
    if (!userProfile) return null;
    const [convRes, cData, tData, sugRes] = await Promise.all([
      apiFetch('/conversations?limit=40').catch(() => ({ conversations: [] })),
      apiFetch('/contacts').catch(() => []),
      apiFetch('/tasks').catch(() => []),
      apiFetch('/ai/suggestions').catch(() => null)
    ]);

    const convList = Array.isArray(convRes?.conversations) ? convRes.conversations : [];
    const contactList = Array.isArray(cData) ? cData : [];
    const taskList = Array.isArray(tData) ? tData : [];

    setConversations(convList);
    setContacts(contactList);
    setCommitments(taskList);

    if (Array.isArray(sugRes?.starterPrompts) && sugRes.starterPrompts.length > 0) {
      setSuggestedPills(sugRes.starterPrompts);
    }

    return { convList, contactList, taskList };
  }, [userProfile]);

  const openTodosCount = useMemo(
    () => commitments.filter((c) => c.status !== 'COMPLETED' && c.status !== 'CANCELLED').length,
    [commitments]
  );

  const topSuggestedPrompts = useMemo(() => suggestedPills.slice(0, 3), [suggestedPills]);

  return {
    conversations,
    setConversations,
    contacts,
    setContacts,
    commitments,
    setCommitments,
    suggestedPills,
    topSuggestedPrompts,
    openTodosCount,
    contactsRef,
    conversationsRef,
    activePerson,
    setActivePerson,
    personInteractions,
    personHistory,
    personSources,
    personMemories,
    syncUrlParams,
    upsertConversation,
    upsertContact,
    upsertCommitment,
    refreshCrmCollections,
    loadPersonDetails,
    loadWorkspaceBootstrap
  };
}
