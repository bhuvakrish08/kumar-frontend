'use client';

import { useState, useEffect, useCallback, useMemo, useRef, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { formatContactName } from '@/lib/formatters';
import { useCrmWorkspace } from '@/hooks/useCrmWorkspace';
import { useChatSession } from '@/hooks/useChatSession';
import ProtectedRoute from '@/components/auth/ProtectedRoute';

// Core Components
import AppLayout from '@/components/conversation/AppLayout';
import ConversationList from '@/components/conversation/ConversationList';
import ConversationHeader from '@/components/conversation/ConversationHeader';
import ChatThread from '@/components/conversation/ChatThread';
import MessageComposer from '@/components/conversation/MessageComposer';
import PeopleDirectory from '@/components/people/PeopleDirectory';
import ContactInfoSheet from '@/components/people/ContactInfoSheet';
import NewContactModal from '@/components/people/NewContactModal';
import TodoModule from '@/components/todos/TodoModule';
import ProfileModule from '@/components/me/ProfileModule';
import { ToastNotification } from '@/components/ui/Surface';

function DashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { userProfile, logout, refreshProfile } = useAuth();

  // Navigation State
  const [activeTab, setActiveTab] = useState('chat'); // 'chat' | 'people' | 'todos' | 'me'
  const [isMobileThreadOpen, setIsMobileThreadOpen] = useState(false);
  const [isInfoSheetOpen, setIsInfoSheetOpen] = useState(false);
  const [isNewContactModalOpen, setIsNewContactModalOpen] = useState(false);

  const initialBootstrappedUserRef = useRef(null);
  const searchParamsRef = useRef(searchParams);
  searchParamsRef.current = searchParams;

  const workspace = useCrmWorkspace(userProfile);
  const {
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
  } = workspace;

  const chat = useChatSession({
    activePerson,
    contactsRef,
    syncUrlParams,
    upsertConversation,
    upsertContact,
    upsertCommitment,
    refreshCrmCollections,
    loadPersonDetails,
    setMobileThreadOpen: setIsMobileThreadOpen
  });

  const {
    activeConversationId,
    setActiveConversationId,
    messages,
    setMessages,
    hasMoreMessages,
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
    handleSendMessage,
    handleRetryMessage,
    handleConfirmAction,
    handleReviewConfirmed,
    handleIdentityCandidateSelected,
    handleIdentityCreateNewPerson,
    handleRemindMeFromMessage,
    handleStarMessage,
    handleDeleteMessage
  } = chat;

  const handleSelectConversation = useCallback(async (convOrId, openMobile = true) => {
    const convId = typeof convOrId === 'object' && convOrId !== null ? convOrId.id : convOrId;
    setActiveTab('chat');
    if (openMobile) setIsMobileThreadOpen(true);
    setIsInfoSheetOpen(false);

    if (!convId || convId === 'new' || convId === 'global') {
      resetThreadMessages();
      setActivePerson(null);
      syncUrlParams(null, null);
      return;
    }

    setActiveConversationId(convId);
    setMessages([]);
    setIsLoadingThread(true);

    const convList = conversationsRef.current;
    const contactList = contactsRef.current;
    const convObj =
      convList.find((c) => String(c.id) === String(convId)) ||
      (typeof convOrId === 'object' ? convOrId : null);

    if (convObj?.contactId) {
      const matched = contactList.find((c) => String(c.id) === String(convObj.contactId)) || null;
      setActivePerson(matched);
      if (matched) loadPersonDetails(matched.id, matched);
      syncUrlParams(convId, convObj.contactId);
    } else {
      setActivePerson(null);
      syncUrlParams(convId, null);
    }

    try {
      const data = await loadConversationMessages(convId, { reset: true });
      const fetchedConv = data?.conversation;
      if (fetchedConv?.contactId && !convObj?.contactId) {
        const matched = contactsRef.current.find((c) => String(c.id) === String(fetchedConv.contactId)) || null;
        if (matched) {
          setActivePerson(matched);
          loadPersonDetails(matched.id, matched);
          syncUrlParams(convId, matched.id);
        }
      }
    } catch (err) {
      if (err?.name !== 'AbortError') {
        console.warn('Failed loading conversation messages:', err.message);
      }
    } finally {
      setIsLoadingThread(false);
    }
  }, [
    resetThreadMessages,
    setActivePerson,
    syncUrlParams,
    setActiveConversationId,
    setMessages,
    setIsLoadingThread,
    conversationsRef,
    contactsRef,
    loadPersonDetails,
    loadConversationMessages
  ]);

  const handleSelectPerson = useCallback(async (person, openMobile = true) => {
    if (!person) return;
    if (openMobile) setIsMobileThreadOpen(true);
    setActivePerson(person);
    setIsInfoSheetOpen(false);
    loadPersonDetails(person.id, person);

    const existingConv = conversationsRef.current.find((c) => String(c.contactId) === String(person.id));
    if (existingConv) {
      setActiveConversationId(existingConv.id);
      syncUrlParams(existingConv.id, person.id);
      try {
        await loadConversationMessages(existingConv.id, { reset: true });
      } catch (err) {
        if (err?.name !== 'AbortError') {
          console.warn('Load person conversation failed:', err.message);
        }
      }
    } else {
      resetThreadMessages();
      setMessages([
        {
          id: `seed_person_${person.id}`,
          sender: 'assistant',
          role: 'assistant',
          text: `${formatContactName(person)}${person.job_title ? ` — ${person.job_title}` : ''}${person.company_name ? ` at ${person.company_name}` : ''}. Type a note, meeting update, or task about ${person.first_name || 'this contact'} below.`,
          timestamp: new Date().toISOString()
        }
      ]);
      syncUrlParams(null, person.id);
    }
  }, [
    setActivePerson,
    loadPersonDetails,
    conversationsRef,
    setActiveConversationId,
    syncUrlParams,
    loadConversationMessages,
    resetThreadMessages,
    setMessages
  ]);

  const handleNewConversation = useCallback(() => {
    setActiveTab('chat');
    resetThreadMessages();
    setActivePerson(null);
    setIsInfoSheetOpen(false);
    setIsMobileThreadOpen(true);
    syncUrlParams(null, null);
  }, [resetThreadMessages, setActivePerson, syncUrlParams]);

  // Bootstrap once per authenticated user session
  const userSessionKey = userProfile?.uid || userProfile?.id || null;
  useEffect(() => {
    if (!userSessionKey) {
      initialBootstrappedUserRef.current = null;
      return;
    }
    if (initialBootstrappedUserRef.current === userSessionKey) return;
    initialBootstrappedUserRef.current = userSessionKey;

    let cancelled = false;
    (async () => {
      try {
        const res = await loadWorkspaceBootstrap();
        if (cancelled || !res) return;
        const { convList, contactList } = res;
        const sp = searchParamsRef.current;
        const paramTab = sp.get('tab');
        const paramConvId = sp.get('conversationId');
        const paramContactId = sp.get('contactId');

        if (paramTab && ['chat', 'people', 'todos', 'me'].includes(paramTab)) {
          setActiveTab(paramTab);
        }

        if (paramConvId && convList.some((c) => c.id === paramConvId)) {
          setActiveConversationId(paramConvId);
          const targetConv = convList.find((c) => c.id === paramConvId);
          if (targetConv?.contactId) {
            const linked = contactList.find((c) => String(c.id) === String(targetConv.contactId));
            if (linked) {
              setActivePerson(linked);
              loadPersonDetails(linked.id, linked);
            }
          }
          await loadConversationMessages(paramConvId, { reset: true });
        } else if (paramContactId && contactList.length > 0) {
          const found = contactList.find((c) => String(c.id) === String(paramContactId));
          if (found) {
            setActivePerson(found);
            loadPersonDetails(found.id, found);
          }
        }
      } catch (err) {
        if (err?.name !== 'AbortError') {
          console.warn('Initial load warning:', err.message);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [userSessionKey, loadWorkspaceBootstrap, setActiveConversationId, setActivePerson, loadPersonDetails, loadConversationMessages]);

  const handleRenameConversation = useCallback(async (convId, newTitle) => {
    try {
      const updated = await apiFetch(`/conversations/${encodeURIComponent(convId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ title: newTitle })
      });
      setConversations((prev) => prev.map((c) => (c.id === convId ? { ...c, ...updated } : c)));
    } catch (err) {
      console.warn('Rename conversation error:', err.message);
    }
  }, [setConversations]);

  const handleArchiveConversation = useCallback(async (convId) => {
    try {
      await apiFetch(`/conversations/${encodeURIComponent(convId)}/archive`, {
        method: 'POST',
        body: JSON.stringify({ archived: true })
      });
      setConversations((prev) => prev.filter((c) => c.id !== convId));
      if (activeConversationId === convId) {
        handleNewConversation();
      }
    } catch (err) {
      console.warn('Archive conversation error:', err.message);
    }
  }, [setConversations, activeConversationId, handleNewConversation]);

  const handleLogout = useCallback(async () => {
    setIsInfoSheetOpen(false);
    setIsNewContactModalOpen(false);
    try {
      await logout();
    } catch (err) {
      console.warn('Logout error:', err?.message || err);
    }
    if (typeof window !== 'undefined') {
      window.location.replace('/');
    } else {
      router.replace('/');
    }
  }, [logout, router]);

  const handleContactCreated = useCallback(async (newContact) => {
    upsertContact(newContact);
    setActiveTab('chat');
    await handleSelectPerson(newContact, true);
  }, [upsertContact, handleSelectPerson]);

  const handleTabChange = useCallback((tab) => {
    setActiveTab(tab);
    setIsMobileThreadOpen(false);
  }, []);

  const handleOpenWorkspaceHome = useCallback(() => {
    setActiveTab('chat');
    setIsMobileThreadOpen(false);
  }, []);

  const handleBackToChats = useCallback(() => {
    setActiveTab('chat');
    setIsMobileThreadOpen(false);
  }, []);

  const handleSelectPersonFromList = useCallback((c) => {
    setActiveTab('chat');
    handleSelectPerson(c, true);
  }, [handleSelectPerson]);

  const handleViewPersonDetails = useCallback((c) => {
    setActivePerson(c);
    loadPersonDetails(c.id, c);
    setIsInfoSheetOpen(true);
  }, [setActivePerson, loadPersonDetails]);

  const handleOpenAddContact = useCallback(() => setIsNewContactModalOpen(true), []);
  const handleCloseAddContact = useCallback(() => setIsNewContactModalOpen(false), []);
  const handleOpenInfoSheet = useCallback(() => setIsInfoSheetOpen(true), []);
  const handleCloseInfoSheet = useCallback(() => setIsInfoSheetOpen(false), []);
  const handleBackToList = useCallback(() => setIsMobileThreadOpen(false), []);

  const handleCommitmentCreated = useCallback((created) => {
    upsertCommitment(created);
  }, [upsertCommitment]);

  const handleCommitmentUpdated = useCallback((updated) => {
    setCommitments((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
  }, [setCommitments]);

  const handleCommitmentDeleted = useCallback((cmId) => {
    setCommitments((prev) => prev.filter((c) => c.id !== cmId));
  }, [setCommitments]);

  const handleOpenPersonRef = useCallback((contactRef) => {
    const found = contactsRef.current.find((c) => String(c.id) === String(contactRef.id));
    setActiveTab('chat');
    handleSelectPerson(found || contactRef, true);
  }, [contactsRef, handleSelectPerson]);

  const handleOpenPersonInThread = useCallback((c) => {
    const found = contactsRef.current.find((cand) => String(cand.id) === String(c.id));
    handleSelectPerson(found || c, true);
  }, [contactsRef, handleSelectPerson]);

  const handleViewTodos = useCallback(() => {
    setActiveTab('todos');
    setIsMobileThreadOpen(false);
  }, []);

  const handleClarificationSelect = useCallback((choice) => {
    handleSendMessage(`Tell me about ${choice.name || choice.contactName}`);
  }, [handleSendMessage]);

  const handleUserUpdated = useCallback(async () => {
    if (refreshProfile) await refreshProfile();
  }, [refreshProfile]);

  const handleContactUpdated = useCallback((updated) => {
    setActivePerson(updated);
    upsertContact(updated);
  }, [setActivePerson, upsertContact]);

  const handleContactDeleted = useCallback((deletedId) => {
    setContacts((prev) => prev.filter((c) => String(c.id) !== String(deletedId)));
    setIsInfoSheetOpen(false);
    handleNewConversation();
  }, [setContacts, handleNewConversation]);

  const handleInteractionAdded = useCallback(() => {
    if (activePerson?.id) {
      loadPersonDetails(activePerson.id, activePerson);
    }
  }, [activePerson, loadPersonDetails]);

  const handleUndoToastAction = useCallback(() => {
    undoToast?.onUndo();
    clearUndoToast();
  }, [undoToast, clearUndoToast]);

  const emptySuggestedPills = useMemo(() => [], []);

  const leftPane = activeTab === 'people' ? (
    <PeopleDirectory
      contacts={contacts}
      selectedContactId={activePerson?.id}
      onSelectPerson={handleSelectPersonFromList}
      onViewDetails={handleViewPersonDetails}
      onAddNewContact={handleOpenAddContact}
      onBackToChats={handleBackToChats}
    />
  ) : (
    <ConversationList
      conversations={conversations}
      activeConversationId={activeConversationId}
      activeContactId={activePerson?.id || null}
      onSelectConversation={handleSelectConversation}
      onNewConversation={handleNewConversation}
      onRenameConversation={handleRenameConversation}
      onArchiveConversation={handleArchiveConversation}
    />
  );

  let rightPane = null;
  if (activeTab === 'todos') {
    rightPane = (
      <TodoModule
        commitments={commitments}
        contacts={contacts}
        onCommitmentCreated={handleCommitmentCreated}
        onCommitmentUpdated={handleCommitmentUpdated}
        onCommitmentDeleted={handleCommitmentDeleted}
        onOpenPerson={handleOpenPersonRef}
        onBackToChats={handleBackToChats}
      />
    );
  } else if (activeTab === 'me') {
    rightPane = (
      <ProfileModule
        user={userProfile}
        onUserUpdated={handleUserUpdated}
        onBackToChats={handleBackToChats}
        onLogout={handleLogout}
      />
    );
  } else {
    rightPane = (
      <div className="flex flex-col flex-1 min-h-0 h-full overflow-hidden relative">
        <ConversationHeader
          activePerson={activePerson}
          onBackToGlobal={handleNewConversation}
          onBackToList={handleBackToList}
          onOpenInfoSheet={handleOpenInfoSheet}
        />

        <ChatThread
          messages={messages}
          loading={isProcessing}
          loadingMessage={loadingText}
          emptyTitle={activePerson ? `Relationship with ${activePerson.first_name}` : 'Welcome to Dossier'}
          emptySubtitle={
            activePerson
              ? `Capture interactions, record meetings, or ask questions about ${activePerson.first_name}.`
              : 'Open Dossier, type one sentence about anyone you met, and get useful relationship intelligence.'
          }
          suggestedPills={activePerson ? emptySuggestedPills : suggestedPills}
          hasMoreMessages={hasMoreMessages}
          loadingMore={loadingMoreMessages}
          loadingThread={isLoadingThread}
          onLoadMore={handleLoadMoreMessages}
          onPillClick={handleSendMessage}
          onRemindMe={handleRemindMeFromMessage}
          onStar={handleStarMessage}
          onDelete={handleDeleteMessage}
          onRetryMessage={handleRetryMessage}
          onConfirmAction={handleConfirmAction}
          onViewTask={handleViewTodos}
          onReviewConfirmed={handleReviewConfirmed}
          onReminderConfirmed={handleCommitmentCreated}
          onIdentityCandidateSelected={handleIdentityCandidateSelected}
          onIdentityCreateNewPerson={handleIdentityCreateNewPerson}
          onOpenPerson={handleOpenPersonInThread}
          onClarificationSelect={handleClarificationSelect}
        />

        <MessageComposer
          onSendMessage={handleSendMessage}
          loading={isProcessing}
          suggestedPrompts={activePerson ? emptySuggestedPills : topSuggestedPrompts}
        />

        <ToastNotification
          message={undoToast?.message}
          actionLabel="Undo"
          onAction={handleUndoToastAction}
        />
      </div>
    );
  }

  return (
    <>
      <AppLayout
        activeTab={activeTab}
        onTabChange={handleTabChange}
        onOpenWorkspaceHome={handleOpenWorkspaceHome}
        onOpenDossierNewChat={handleNewConversation}
        isDossierNewChatActive={
          activeTab === 'chat' && !activePerson && (!activeConversationId || activeConversationId === 'new')
        }
        unreadTodosCount={openTodosCount}
        user={userProfile}
        leftPaneContent={leftPane}
        rightPaneContent={rightPane}
        isMobileThreadOpen={isMobileThreadOpen}
      />

      {activePerson && (
        <ContactInfoSheet
          contact={activePerson}
          sources={personSources}
          interactions={personInteractions}
          history={personHistory}
          memories={personMemories}
          isOpen={isInfoSheetOpen}
          onClose={handleCloseInfoSheet}
          onContactUpdated={handleContactUpdated}
          onContactDeleted={handleContactDeleted}
          onInteractionAdded={handleInteractionAdded}
        />
      )}

      <NewContactModal
        isOpen={isNewContactModalOpen}
        onClose={handleCloseAddContact}
        onContactCreated={handleContactCreated}
      />
    </>
  );
}

export default function DashboardPage() {
  return (
    <ProtectedRoute>
      <Suspense fallback={
        <div className="h-[100dvh] w-screen flex items-center justify-center bg-[#F8FAFC]">
          <div className="flex flex-col items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#0F2A4A] text-white flex items-center justify-center font-bold text-base animate-pulse">
              D
            </div>
            <span className="text-[12.5px] font-medium text-[#475569]">Loading Dossier...</span>
          </div>
        </div>
      }>
        <DashboardContent />
      </Suspense>
    </ProtectedRoute>
  );
}
