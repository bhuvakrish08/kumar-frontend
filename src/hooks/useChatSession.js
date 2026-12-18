'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import { apiFetch } from '@/lib/api';
import {
  formatContactName,
  dispatchCommunicationAction,
  generateIdempotencyKey
} from '@/lib/formatters';

export function useChatSession({
  activePerson,
  contactsRef,
  syncUrlParams,
  upsertConversation,
  upsertContact,
  upsertCommitment,
  refreshCrmCollections,
  loadPersonDetails,
  setMobileThreadOpen
}) {
  const [activeConversationId, setActiveConversationId] = useState('new');
  const [messages, setMessages] = useState([]);
  const [nextMessageCursor, setNextMessageCursor] = useState(null);
  const [hasMoreMessages, setHasMoreMessages] = useState(false);
  const [loadingMoreMessages, setLoadingMoreMessages] = useState(false);
  const [isLoadingThread, setIsLoadingThread] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [loadingText, setLoadingText] = useState('Thinking...');
  const [undoToast, setUndoToast] = useState(null);

  const undoTimerRef = useRef(null);
  const msgReqIdRef = useRef(0);
  const msgAbortRef = useRef(null);

  const activeConvRef = useRef(activeConversationId);
  const activePersonRef = useRef(activePerson);
  const messagesRef = useRef(messages);
  const isProcessingRef = useRef(isProcessing);
  activeConvRef.current = activeConversationId;
  activePersonRef.current = activePerson;
  messagesRef.current = messages;
  isProcessingRef.current = isProcessing;

  useEffect(() => {
    return () => {
      if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
      if (msgAbortRef.current) msgAbortRef.current.abort();
    };
  }, []);

  const clearUndoToast = useCallback(() => {
    if (undoTimerRef.current) {
      clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    setUndoToast(null);
  }, []);

  const resetThreadMessages = useCallback(() => {
    if (msgAbortRef.current) {
      msgAbortRef.current.abort();
    }
    msgReqIdRef.current++;
    setActiveConversationId('new');
    setMessages([]);
    setNextMessageCursor(null);
    setHasMoreMessages(false);
  }, []);

  const loadConversationMessages = useCallback(async (conversationId, { reset = true, cursor = null } = {}) => {
    if (!conversationId || conversationId === 'new') {
      resetThreadMessages();
      return null;
    }

    if (reset && msgAbortRef.current) {
      msgAbortRef.current.abort();
    }
    const controller = new AbortController();
    if (reset) {
      msgAbortRef.current = controller;
    }
    const reqId = reset ? ++msgReqIdRef.current : msgReqIdRef.current;

    const qs = new URLSearchParams({ limit: '50', direction: 'desc' });
    if (cursor) qs.set('cursor', String(cursor));

    const data = await apiFetch(
      `/conversations/${encodeURIComponent(conversationId)}/messages?${qs.toString()}`,
      { signal: controller.signal }
    );
    if (reqId !== msgReqIdRef.current) return null;

    const pageChronological = Array.isArray(data?.messages) ? [...data.messages].reverse() : [];

    if (reset) {
      setMessages(pageChronological);
    } else {
      setMessages((prev) => {
        const existingIds = new Set(prev.map((m) => m.id));
        const older = pageChronological.filter((m) => !existingIds.has(m.id));
        return [...older, ...prev];
      });
    }

    setNextMessageCursor(data?.nextCursor || null);
    setHasMoreMessages(Boolean(data?.hasMore));
    return data;
  }, [resetThreadMessages]);

  const handleLoadMoreMessages = useCallback(async () => {
    const convId = activeConvRef.current;
    if (!convId || convId === 'new' || !nextMessageCursor || loadingMoreMessages) {
      return;
    }
    setLoadingMoreMessages(true);
    try {
      await loadConversationMessages(convId, { reset: false, cursor: nextMessageCursor });
    } catch (err) {
      if (err?.name !== 'AbortError') {
        console.warn('Load earlier messages failed:', err.message);
      }
    } finally {
      setLoadingMoreMessages(false);
    }
  }, [nextMessageCursor, loadingMoreMessages, loadConversationMessages]);

  const submitChatMessage = useCallback(async (rawText, existingIdempotencyKey = null, retryTargetConvId = null) => {
    const cleanText = String(rawText || '').trim();
    if (!cleanText || isProcessingRef.current) return;

    setMobileThreadOpen(true);
    const idempotencyKey = existingIdempotencyKey || generateIdempotencyKey();
    const curConvId = activeConvRef.current;
    const curPerson = activePersonRef.current;
    const targetConvId = retryTargetConvId || (curConvId !== 'new' ? curConvId : null);

    const optimisticId = `optimistic_${idempotencyKey}`;
    setMessages((prev) => {
      const alreadyShown = prev.some(
        (m) => m.idempotencyKey === idempotencyKey && (m.sender === 'user' || m.role === 'user')
      );
      if (alreadyShown) {
        return prev.filter((m) => m.status !== 'failed' && !m.actionMetadata?.retryable);
      }
      return [
        ...prev,
        {
          id: optimisticId,
          sender: 'user',
          role: 'user',
          text: cleanText,
          content: cleanText,
          idempotencyKey,
          timestamp: new Date().toISOString()
        }
      ];
    });

    setIsProcessing(true);
    setLoadingText('Thinking with Dossier...');

    try {
      const data = await apiFetch('/ai/chat', {
        method: 'POST',
        body: JSON.stringify({
          conversationId: targetConvId,
          contactId: curPerson?.id || null,
          message: cleanText,
          idempotencyKey
        })
      });

      const conv = data?.conversation;
      const persistedUser = data?.userMessage;
      const persistedAsst = data?.assistantMessage;

      if (conv?.id) {
        setActiveConversationId(conv.id);
        upsertConversation(conv);
        syncUrlParams(conv.id, curPerson?.id || null);
      }

      setMessages((prev) => {
        const filtered = prev.filter(
          (m) => m.id !== optimisticId && m.id !== persistedUser?.id && m.id !== persistedAsst?.id
        );
        const appended = [];
        if (persistedUser) appended.push(persistedUser);
        if (persistedAsst) appended.push(persistedAsst);
        return [...filtered, ...appended];
      });

      const meta = data?.actionMetadata || persistedAsst?.actionMetadata || null;
      const comm = meta?.communicationAction;
      if (comm?.channel && comm?.contact) {
        const target =
          comm.channel === 'email'
            ? comm.contact.primary_email
            : comm.contact.mobile_phone || comm.contact.primary_phone;
        dispatchCommunicationAction(comm.channel, target);
      }

      if (meta?.createdContact) upsertContact(meta.createdContact);
      if (meta?.updatedContact) upsertContact(meta.updatedContact);
      if (meta?.createdTask) upsertCommitment(meta.createdTask);
      if (meta?.completedTask) upsertCommitment(meta.completedTask);

      if (curPerson?.id && (meta?.updatedContact || meta?.createdContact || (meta?.savedMemories && meta.savedMemories.length > 0))) {
        await loadPersonDetails(curPerson.id, curPerson);
      }
    } catch (err) {
      console.error('AI chat error:', err);
      const errData = err.data || {};
      const errConv = errData.conversation;
      const persistedUser = errData.userMessage;
      const failedAsst = errData.assistantMessage;

      if (errConv?.id) {
        setActiveConversationId(errConv.id);
        upsertConversation(errConv);
        syncUrlParams(errConv.id, curPerson?.id || null);
      }

      setMessages((prev) => {
        const cleaned = prev.filter(
          (m) => m.id !== optimisticId && m.id !== persistedUser?.id && m.id !== failedAsst?.id
        );
        const next = [...cleaned];
        if (persistedUser) next.push(persistedUser);
        else {
          next.push({
            id: optimisticId,
            sender: 'user',
            role: 'user',
            text: cleanText,
            idempotencyKey,
            timestamp: new Date().toISOString()
          });
        }
        next.push(
          failedAsst || {
            id: `msg_err_${Date.now()}`,
            sender: 'assistant',
            role: 'assistant',
            text: errData.error || err.message || 'Unable to reach Dossier AI right now.',
            status: 'failed',
            actionMetadata: {
              retryable: true,
              retryIdempotencyKey: idempotencyKey,
              originalPrompt: cleanText
            },
            timestamp: new Date().toISOString()
          }
        );
        return next;
      });
    } finally {
      setIsProcessing(false);
      setLoadingText('Thinking...');
    }
  }, [setMobileThreadOpen, upsertConversation, syncUrlParams, upsertContact, upsertCommitment, loadPersonDetails]);

  const handleSendMessage = useCallback((text) => submitChatMessage(text, null, null), [submitChatMessage]);

  const handleRetryMessage = useCallback((failedMsg) => {
    const meta = failedMsg?.actionMetadata || {};
    const prompt = meta.originalPrompt;
    const key = meta.retryIdempotencyKey;
    const curConvId = activeConvRef.current;
    const convArg = curConvId !== 'new' ? curConvId : null;
    if (prompt) {
      submitChatMessage(prompt, key, convArg);
    } else {
      const list = messagesRef.current;
      const idx = list.findIndex((m) => m.id === failedMsg.id);
      const prevUser = idx > 0 ? [...list.slice(0, idx)].reverse().find((m) => m.sender === 'user' || m.role === 'user') : null;
      if (prevUser) {
        submitChatMessage(prevUser.text || prevUser.content, prevUser.idempotencyKey || key, convArg);
      }
    }
  }, [submitChatMessage]);

  const handleConfirmAction = useCallback(async (msg, payload) => {
    if (isProcessingRef.current) return;
    setIsProcessing(true);
    setLoadingText('Applying confirmation...');

    const curConvId = activeConvRef.current;
    const curPerson = activePersonRef.current;

    try {
      const idempotencyKey = generateIdempotencyKey();
      const res = await apiFetch('/ai/action', {
        method: 'POST',
        body: JSON.stringify({
          actionType: payload.actionType,
          conversationId: curConvId !== 'new' ? curConvId : null,
          messageId: msg.id,
          targetContactId: payload.targetContactId || null,
          createNew: Boolean(payload.createNew),
          proposed: payload.proposed || {},
          idempotencyKey
        })
      });

      setMessages((prev) => [
        ...prev.map((m) =>
          m.id === msg.id
            ? {
                ...m,
                actionMetadata: {
                  ...(m.actionMetadata || {}),
                  confirmed: true,
                  createdContact: res?.createdContact || m.actionMetadata?.createdContact || null,
                  updatedContact: res?.updatedContact || m.actionMetadata?.updatedContact || null,
                  createdTask: res?.createdTask || m.actionMetadata?.createdTask || null
                }
              }
            : m
        ),
        {
          id: `ack_action_${Date.now()}`,
          sender: 'assistant',
          role: 'assistant',
          text: res?.createdContact
            ? `Created ${formatContactName(res.createdContact)} in your contacts.`
            : res?.updatedContact
            ? `Updated ${formatContactName(res.updatedContact)} cleanly.`
            : 'Action confirmed and saved.',
          actionMetadata: {
            createdContact: res?.createdContact || null,
            updatedContact: res?.updatedContact || null,
            createdTask: res?.createdTask || null
          },
          timestamp: new Date().toISOString()
        }
      ]);

      if (res?.createdContact) upsertContact(res.createdContact);
      if (res?.updatedContact) upsertContact(res.updatedContact);
      if (res?.createdTask) upsertCommitment(res.createdTask);

      if (curPerson?.id) {
        await loadPersonDetails(curPerson.id, curPerson);
      }
    } catch (err) {
      console.error('Action confirm error:', err);
      setMessages((prev) => [
        ...prev,
        {
          id: `ack_err_${Date.now()}`,
          sender: 'assistant',
          role: 'assistant',
          status: 'failed',
          text: `Could not apply confirmation: ${err.message}`,
          timestamp: new Date().toISOString()
        }
      ]);
    } finally {
      setIsProcessing(false);
      setLoadingText('Thinking...');
    }
  }, [upsertContact, upsertCommitment, loadPersonDetails]);

  const handleReviewConfirmed = useCallback(async (_messageId, commitResult) => {
    await refreshCrmCollections();
    if (commitResult?.contact_id && activeConvRef.current === 'new') {
      const fresh = contactsRef.current.find((c) => String(c.id) === String(commitResult.contact_id));
      if (fresh) {
        setMessages((prev) => [
          ...prev,
          {
            id: `ack_${Date.now()}`,
            sender: 'assistant',
            text: `Saved ${formatContactName(fresh)} to your Dossier relationship memory.`,
            timestamp: new Date().toISOString()
          }
        ]);
      }
    }
  }, [refreshCrmCollections, contactsRef]);

  const handleIdentityCandidateSelected = useCallback(async (messageId, candidate) => {
    setIsProcessing(true);
    setLoadingText(`Attaching note to ${candidate.first_name || candidate.contactName}...`);
    try {
      const targetMsg = messagesRef.current.find((m) => m.id === messageId);
      const originalAnalysis = targetMsg?.identityDisambiguation?.originalAnalysis;
      if (!originalAnalysis) throw new Error('Original analysis event lost. Please re-enter your note.');

      const reviewItems = originalAnalysis.review_items || {};
      await apiFetch('/tell-dossier/commit', {
        method: 'POST',
        body: JSON.stringify({
          input_event_id: originalAnalysis.input_event_id,
          candidate_fact_id: originalAnalysis.candidate_fact_id,
          accepted_items: {
            interaction: reviewItems.interaction ? {
              type: reviewItems.interaction.type?.value || 'Meeting',
              details: reviewItems.interaction.details?.value || null,
              date: reviewItems.interaction.date?.value || null
            } : null,
            commitments: reviewItems.commitments || []
          },
          target_contact_id: candidate.id || candidate.contactId,
          create_new_contact: false
        })
      });

      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId
            ? {
                ...m,
                identityDisambiguation: null,
                text: `Ambiguity resolved: Note attached to ${candidate.first_name || candidate.contactName}.`
              }
            : m
        )
      );
      await refreshCrmCollections();
    } catch (err) {
      alert(`Failed to save: ${err.message}`);
    } finally {
      setIsProcessing(false);
    }
  }, [refreshCrmCollections]);

  const handleIdentityCreateNewPerson = useCallback((messageId) => {
    const targetMsg = messagesRef.current.find((m) => m.id === messageId);
    const originalAnalysis = targetMsg?.identityDisambiguation?.originalAnalysis;
    if (originalAnalysis) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId
            ? {
                ...m,
                identityDisambiguation: null,
                reviewData: {
                  ...originalAnalysis,
                  identity_resolution: { decision: 'NEW_PERSON', matched_contact: null }
                }
              }
            : m
        )
      );
    }
  }, []);

  const handleRemindMeFromMessage = useCallback((msg) => {
    handleSendMessage(`Remind me about: ${msg.text || msg.content}`);
  }, [handleSendMessage]);

  const handleStarMessage = useCallback((msgId) => {
    setMessages((prev) => prev.map((m) => (m.id === msgId ? { ...m, isStarred: !m.isStarred } : m)));
  }, []);

  const handleDeleteMessage = useCallback((msgId) => {
    const list = messagesRef.current;
    const deletedIndex = list.findIndex((m) => m.id === msgId);
    if (deletedIndex < 0) return;
    const deleted = list[deletedIndex];

    setMessages((prev) => prev.filter((m) => m.id !== msgId));
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);

    setUndoToast({
      message: 'Message hidden from view',
      onUndo: () => {
        setMessages((prev) => {
          const next = [...prev];
          next.splice(Math.min(deletedIndex, next.length), 0, deleted);
          return next;
        });
      }
    });

    undoTimerRef.current = setTimeout(() => {
      undoTimerRef.current = null;
      setUndoToast(null);
    }, 5000);
  }, []);

  return {
    activeConversationId,
    setActiveConversationId,
    messages,
    setMessages,
    nextMessageCursor,
    setNextMessageCursor,
    hasMoreMessages,
    setHasMoreMessages,
    loadingMoreMessages,
    isLoadingThread,
    setIsLoadingThread,
    isProcessing,
    loadingText,
    undoToast,
    clearUndoToast,
    resetThreadMessages,
    loadConversationMessages,
    handleLoadMoreMessages,
    submitChatMessage,
    handleSendMessage,
    handleRetryMessage,
    handleConfirmAction,
    handleReviewConfirmed,
    handleIdentityCandidateSelected,
    handleIdentityCreateNewPerson,
    handleRemindMeFromMessage,
    handleStarMessage,
    handleDeleteMessage
  };
}
