'use client';

import { useState, useEffect, useCallback, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { apiFetch } from '@/lib/api';
import { routeUserMessage } from '@/lib/intentRouter';
import { useAuth } from '@/context/AuthContext';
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

function DashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { userProfile, logout } = useAuth();

  // Navigation State
  const [activeTab, setActiveTab] = useState('chat'); // 'chat' | 'people' | 'todos' | 'me'
  const [activeConversationId, setActiveConversationId] = useState('global'); // 'global' | contactId
  const [activePerson, setActivePerson] = useState(null); // contact object when viewing person
  const [isMobileThreadOpen, setIsMobileThreadOpen] = useState(false); // Mobile drill-in state
  const [isInfoSheetOpen, setIsInfoSheetOpen] = useState(false);
  const [isNewContactModalOpen, setIsNewContactModalOpen] = useState(false);

  // Application Data
  const [user, setUser] = useState(userProfile || null);
  const [contacts, setContacts] = useState([]);
  const [commitments, setCommitments] = useState([]);
  const [interactions, setRecentInteractions] = useState([]);
  const [personInteractions, setPersonInteractions] = useState([]);
  const [personHistory, setPersonHistory] = useState([]);
  const [personSources, setPersonSources] = useState([]);
  const [personNarrative, setPersonNarrative] = useState('');

  // Conversation Messages State
  const [messages, setMessages] = useState([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [loadingText, setLoadingText] = useState('Thinking...');
  const [undoToast, setUndoToast] = useState(null);

  // Suggested Demo Prompts (Aligned with the 6 Master Scenarios)
  const suggestedPills = [
    {
      label: 'Susan Chen (New Person)',
      text: 'Met Susan Chen at dinner yesterday. She is VP International at XYZ Beauty. Michael introduced us. Her mobile is +1 201-555-1212. She is interested in Turkey. Remind me to call her next Tuesday.'
    },
    {
      label: 'Bob Smith (Duplicate Guard)',
      text: 'Met Bob Smith today at TechVentures. Mobile is +1 415-555-8899. Email is bob@techventures.com.'
    },
    {
      label: 'Ambiguous Michael',
      text: 'Had coffee with Michael to discuss partnership opportunities.'
    },
    {
      label: 'John Doe: IBM → Amazon',
      text: 'John left IBM and joined Amazon.'
    },
    {
      label: 'Find Investor (Associative)',
      text: 'Who was the technology investor I met coming back from California?'
    },
    {
      label: 'Call Action',
      text: 'Call Marcus'
    }
  ];

  // 1. Initial Load: Sync profile and fetch CRM data
  useEffect(() => {
    if (userProfile) {
      setUser(userProfile);
    }
  }, [userProfile]);

  const loadInitialData = useCallback(async () => {
    if (!userProfile) return;
    try {
      const [cData, cmData, iData] = await Promise.all([
        apiFetch('/contacts').catch(() => []),
        apiFetch('/commitments').catch(() => []),
        apiFetch('/interactions').catch(() => [])
      ]);

      setContacts(cData || []);
      setCommitments(cmData || []);
      setRecentInteractions(iData || []);

      const paramContactId = searchParams.get('contactId');
      const paramTab = searchParams.get('tab');

      if (paramTab && ['chat', 'people', 'todos', 'me'].includes(paramTab)) {
        setActiveTab(paramTab);
      }

      if (paramContactId && cData?.length > 0) {
        const found = cData.find((c) => String(c.id) === String(paramContactId));
        if (found) {
          handleSelectConversation(found.id, found);
        }
      }
    } catch (err) {
      console.warn('Initial load warning:', err.message);
    }
  }, [searchParams, userProfile]);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  // Load detailed information for active person
  const loadPersonDetails = async (personId, personObj) => {
    try {
      const details = await apiFetch(`/contacts/${personId}`);
      if (details) {
        if (details.contact) {
          setActivePerson(details.contact);
          setContacts((prev) =>
            prev.map((c) => (c.id === details.contact.id ? { ...c, ...details.contact } : c))
          );
        }

        setPersonInteractions(details.interactions || []);
        setPersonSources(details.sources || []);
        setPersonNarrative(details.narrative || '');
        setPersonHistory(details.contact?.history || []);

        const resolved = details.contact || personObj;
        const personSummary = details.narrative ||
          `${resolved.first_name || ''} ${resolved.last_name || ''}${resolved.company_name ? ` is at ${resolved.company_name}` : ''}${resolved.job_title ? ` as ${resolved.job_title}` : ''}.`.trim();

        setMessages([
          {
            id: `seed_person_${personId}`,
            sender: 'assistant',
            text: personSummary,
            timestamp: new Date().toISOString()
          }
        ]);
      }
    } catch (err) {
      console.warn('Failed to load person details:', err.message);
    }
  };

  // Switch Conversation (Global vs. Person)
  const handleSelectConversation = (id, person = null, openMobile = true) => {
    setActiveConversationId(id);
    setActivePerson(person);
    setIsInfoSheetOpen(false);
    if (openMobile) {
      setIsMobileThreadOpen(true);
    }

    if (id !== 'global' && person) {
      loadPersonDetails(person.id, person);
    } else {
      setMessages([]);
    }
  };

  // 2. Handle Message Submission via Universal Composer
  const handleSendMessage = async (text) => {
    if (!text || !text.trim() || isProcessing) return;

    setIsMobileThreadOpen(true);
    const userMessageId = `msg_user_${Date.now()}`;
    const userMsg = {
      id: userMessageId,
      sender: 'user',
      text: text.trim(),
      timestamp: new Date().toISOString()
    };

    setMessages((prev) => [...prev, userMsg]);
    setIsProcessing(true);
    setLoadingText('Understanding...');

    try {
      const routeResult = await routeUserMessage(text.trim(), {
        activePerson,
        contacts
      });

      const assistantMessageId = `msg_asst_${Date.now()}`;
      let assistantMsg = {
        id: assistantMessageId,
        sender: 'assistant',
        text: routeResult.answerText || 'Understood.',
        timestamp: new Date().toISOString()
      };

      if (routeResult.intent === 'REMEMBER') {
        assistantMsg.reviewData = routeResult.data;
      } else if (routeResult.intent === 'AMBIGUOUS_IDENTITY') {
        assistantMsg.identityDisambiguation = {
          targetName: routeResult.targetName,
          candidates: routeResult.candidates,
          originalAnalysis: routeResult.data
        };
      } else if (routeResult.intent === 'FIND') {
        assistantMsg.answerData = routeResult.data;
      } else if (routeResult.intent === 'REMIND') {
        assistantMsg.reminderData = routeResult.data;
        if (routeResult.createdCommitment) {
          setCommitments((prev) => [routeResult.createdCommitment, ...prev]);
        }
      } else if (routeResult.intent === 'ACT') {
        if (routeResult.requiresAction && routeResult.contact) {
          const c = routeResult.contact;
          const phone = c.mobile_phone || c.primary_phone;
          const email = c.primary_email;

          if (routeResult.channel === 'call' && phone) {
            window.location.href = `tel:${phone.replace(/[^\d+]/g, '')}`;
          } else if (routeResult.channel === 'sms' && phone) {
            window.location.href = `sms:${phone.replace(/[^\d+]/g, '')}`;
          } else if (routeResult.channel === 'whatsapp' && phone) {
            window.open(`https://wa.me/${phone.replace(/[^\d]/g, '')}`, '_blank', 'noopener,noreferrer');
          } else if (routeResult.channel === 'email' && email) {
            window.location.href = `mailto:${email.trim()}`;
          }
        }
      }

      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      console.error('Error handling message:', err);
      setMessages((prev) => [
        ...prev,
        {
          id: `msg_err_${Date.now()}`,
          sender: 'assistant',
          text: `Dossier encountered an issue: ${err.message}. Please try again.`,
          timestamp: new Date().toISOString()
        }
      ]);
    } finally {
      setIsProcessing(false);
      setLoadingText('Thinking...');
    }
  };

  // 3. Callback: When ReviewCard confirms & saves facts
  const handleReviewConfirmed = async (messageId, commitResult) => {
    const [freshContacts, freshCommitments] = await Promise.all([
      apiFetch('/contacts').catch(() => []),
      apiFetch('/commitments').catch(() => [])
    ]);

    setContacts(freshContacts || []);
    setCommitments(freshCommitments || []);

    if (commitResult?.contact_id) {
      const savedContact = freshContacts.find((c) => c.id === commitResult.contact_id);
      if (savedContact && activeConversationId === 'global') {
        setMessages((prev) => [
          ...prev,
          {
            id: `ack_${Date.now()}`,
            sender: 'assistant',
            text: `Saved ${savedContact.first_name} ${savedContact.last_name || ''} to your Dossier relationship memory with verified provenance.`,
            timestamp: new Date().toISOString()
          }
        ]);
      }
    }
  };

  // 4. Callback: Ambiguity Resolution (Scenario 3: Ambiguous Michael)
  const handleIdentityCandidateSelected = async (messageId, candidate) => {
    setIsProcessing(true);
    setLoadingText(`Attaching note to ${candidate.first_name || candidate.contactName}...`);

    try {
      const targetMsg = messages.find((m) => m.id === messageId);
      const originalAnalysis = targetMsg?.identityDisambiguation?.originalAnalysis;

      if (!originalAnalysis) {
        throw new Error('Original analysis event lost. Please re-enter your note.');
      }

      const reviewItems = originalAnalysis.review_items || {};

      const acceptedItems = {
        interaction: reviewItems.interaction ? {
          type: reviewItems.interaction.type?.value || 'Meeting',
          details: reviewItems.interaction.details?.value || null,
          date: reviewItems.interaction.date?.value || null
        } : null,
        commitments: reviewItems.commitments || []
      };

      await apiFetch('/tell-dossier/commit', {
        method: 'POST',
        body: JSON.stringify({
          input_event_id: originalAnalysis.input_event_id,
          candidate_fact_id: originalAnalysis.candidate_fact_id,
          accepted_items: acceptedItems,
          target_contact_id: candidate.id || candidate.contactId,
          create_new_contact: false
        })
      });

      setMessages((prev) =>
        prev.map((m) => {
          if (m.id === messageId) {
            return {
              ...m,
              identityDisambiguation: null,
              text: `Ambiguity resolved: Note attached to ${candidate.first_name || candidate.contactName} (${candidate.company_name || candidate.company || 'Pacific VC'}).`
            };
          }
          return m;
        })
      );

      const [freshContacts, freshCommitments] = await Promise.all([
        apiFetch('/contacts').catch(() => []),
        apiFetch('/commitments').catch(() => [])
      ]);
      setContacts(freshContacts || []);
      setCommitments(freshCommitments || []);
    } catch (err) {
      console.error('Ambiguity commit error:', err);
      alert(`Failed to save: ${err.message}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleIdentityCreateNewPerson = async (messageId) => {
    const targetMsg = messages.find((m) => m.id === messageId);
    const originalAnalysis = targetMsg?.identityDisambiguation?.originalAnalysis;
    if (originalAnalysis) {
      setMessages((prev) =>
        prev.map((m) => {
          if (m.id === messageId) {
            return {
              ...m,
              identityDisambiguation: null,
              reviewData: {
                ...originalAnalysis,
                identity_resolution: { decision: 'NEW_PERSON', matched_contact: null }
              }
            };
          }
          return m;
        })
      );
    }
  };

  const handleReplyMessage = (msg) => {};

  const handleRemindMeFromMessage = (msg) => {
    handleSendMessage(`Remind me about: ${msg.text}`);
  };

  const handleStarMessage = (msgId) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, isStarred: !m.isStarred } : m))
    );
  };

  const handleDeleteMessage = (msgId) => {
    const deleted = messages.find((m) => m.id === msgId);
    setMessages((prev) => prev.filter((m) => m.id !== msgId));
    setUndoToast({
      message: 'Message removed from thread',
      onUndo: () => setMessages((prev) => [...prev, deleted])
    });
    setTimeout(() => setUndoToast(null), 5000);
  };

  const handleLogout = async () => {
    try {
      await logout();
    } catch (err) {
      console.warn('Logout error:', err.message);
    } finally {
      router.replace('/');
    }
  };

  const handleContactCreated = async (newContact) => {
    // 1. Optimistically add to state
    setContacts((prev) => [newContact, ...prev.filter((c) => c.id !== newContact.id)]);
    setActiveTab('chat');
    handleSelectConversation(newContact.id, newContact);
    setMessages([
      {
        id: `welcome_${Date.now()}`,
        sender: 'assistant',
        text: `Created contact ${newContact.first_name || ''} ${newContact.last_name || ''}${newContact.company_name ? ` (${newContact.company_name})` : ''}. Type a note to record a meeting, schedule follow-ups, or add key details.`,
        timestamp: new Date().toISOString()
      }
    ]);

    // 2. Fetch fresh contacts list from backend to guarantee 100% authoritative sync
    try {
      const freshContacts = await apiFetch('/contacts');
      if (freshContacts && Array.isArray(freshContacts)) {
        setContacts(freshContacts);
        const found = freshContacts.find((c) => c.id === newContact.id);
        if (found) {
          setActivePerson(found);
        }
      }
    } catch (err) {
      console.warn('Sync fresh contacts error:', err);
    }
  };

  const openTodosCount = commitments.filter((c) => c.status === 'OPEN').length;

  // =========================================================================
  // LEFT PANE CONTENT
  // =========================================================================
  const leftPane = (
    <>
      {activeTab === 'people' ? (
        <PeopleDirectory
          contacts={contacts}
          selectedContactId={activePerson?.id}
          onSelectPerson={(c) => {
            setActiveTab('chat');
            setIsMobileThreadOpen(true);
            handleSelectConversation(c.id, c, true);
          }}
          onAddNewContact={() => {
            setIsNewContactModalOpen(true);
          }}
        />
      ) : (
        <ConversationList
          contacts={contacts}
          recentInteractions={interactions}
          activeConversationId={activeConversationId}
          onSelectConversation={(id, person) => handleSelectConversation(id, person, true)}
          onNewEntry={() => {
            setIsNewContactModalOpen(true);
          }}
          onQuickMessage={(text) => {
            handleSendMessage(text);
            setIsMobileThreadOpen(true);
          }}
        />
      )}
    </>
  );

  // =========================================================================
  // RIGHT PANE CONTENT
  // =========================================================================
  let rightPane = null;

  if (activeTab === 'todos') {
    rightPane = (
      <TodoModule
        commitments={commitments}
        onCommitmentUpdated={(updated) => {
          setCommitments((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
        }}
        onCommitmentDeleted={(cmId) => {
          setCommitments((prev) => prev.filter((c) => c.id !== cmId));
        }}
        onOpenPerson={(contactRef) => {
          const found = contacts.find((c) => c.id === contactRef.id);
          setActiveTab('chat');
          setIsMobileThreadOpen(true);
          handleSelectConversation(contactRef.id, found || contactRef, true);
        }}
      />
    );
  } else if (activeTab === 'me') {
    rightPane = (
      <ProfileModule
        user={user}
        onLogout={handleLogout}
      />
    );
  } else {
    rightPane = (
      <div className="flex flex-col h-full overflow-hidden relative">
        {/* Header */}
        <ConversationHeader
          activePerson={activePerson}
          onBackToGlobal={() => handleSelectConversation('global', null, false)}
          onBackToList={() => setIsMobileThreadOpen(false)}
          onOpenInfoSheet={() => setIsInfoSheetOpen(true)}
        />

        {/* Chat Thread */}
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
          suggestedPills={activePerson ? [] : suggestedPills}
          onPillClick={handleSendMessage}
          onReply={handleReplyMessage}
          onRemindMe={handleRemindMeFromMessage}
          onStar={handleStarMessage}
          onDelete={handleDeleteMessage}
          onReviewConfirmed={handleReviewConfirmed}
          onReminderConfirmed={(newCm) => {
            setCommitments((prev) => [newCm, ...prev]);
          }}
          onIdentityCandidateSelected={handleIdentityCandidateSelected}
          onIdentityCreateNewPerson={handleIdentityCreateNewPerson}
          onOpenPerson={(c) => {
            const found = contacts.find((cand) => cand.id === c.id);
            handleSelectConversation(c.id, found || c, true);
          }}
          onClarificationSelect={(choice) => {
            handleSendMessage(`Tell me about ${choice.name || choice.contactName}`);
          }}
        />

        {/* Fixed Universal Composer */}
        <MessageComposer
          onSendMessage={handleSendMessage}
          loading={isProcessing}
          suggestedPrompts={activePerson ? [] : suggestedPills.slice(0, 3)}
        />

        {/* Slide-out Contact Info Sheet */}
        {activePerson && (
          <ContactInfoSheet
            contact={activePerson}
            sources={personSources}
            interactions={personInteractions}
            history={personHistory}
            isOpen={isInfoSheetOpen}
            onClose={() => setIsInfoSheetOpen(false)}
            onContactUpdated={(updated) => {
              setActivePerson(updated);
              setContacts((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
            }}
          />
        )}

        {/* Undo Toast */}
        {undoToast && (
          <div className="absolute bottom-20 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-2xl shadow-xl flex items-center space-x-3 text-xs animate-in fade-in slide-in-from-bottom-2 duration-150">
            <span>{undoToast.message}</span>
            <button
              type="button"
              onClick={() => {
                undoToast.onUndo();
                setUndoToast(null);
              }}
              className="text-indigo-400 hover:text-indigo-300 font-bold underline"
            >
              Undo
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <>
      <AppLayout
        activeTab={activeTab}
        onTabChange={(tab) => {
          setActiveTab(tab);
          setIsMobileThreadOpen(false);
          if (tab === 'chat') {
            handleSelectConversation('global', null, false);
          }
        }}
        unreadTodosCount={openTodosCount}
        user={user}
        leftPaneContent={leftPane}
        rightPaneContent={rightPane}
        isMobileThreadOpen={isMobileThreadOpen}
      />

      <NewContactModal
        isOpen={isNewContactModalOpen}
        onClose={() => setIsNewContactModalOpen(false)}
        onContactCreated={handleContactCreated}
      />
    </>
  );
}

export default function DashboardPage() {
  return (
    <ProtectedRoute>
      <Suspense fallback={
        <div className="h-screen w-screen flex items-center justify-center bg-slate-50">
          <div className="flex flex-col items-center space-y-2">
            <div className="w-10 h-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center font-bold text-lg animate-pulse">
              D
            </div>
            <span className="text-xs font-semibold text-slate-500">Loading Dossier Workspace...</span>
          </div>
        </div>
      }>
        <DashboardContent />
      </Suspense>
    </ProtectedRoute>
  );
}
