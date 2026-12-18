'use client';

import { m } from 'framer-motion';
import { UsersIcon, CheckCircleIcon, UserIcon, MessageSquareIcon } from '../common/Icons';
import DossierAiButton from '../common/DossierAiButton';
import { getInitials } from '@/lib/formatters';

export default function AppLayout({
  activeTab = 'chat', // 'chat' | 'people' | 'todos' | 'me'
  onTabChange,
  onOpenDossierNewChat = null,
  onOpenWorkspaceHome = null,
  isDossierNewChatActive = false,
  unreadTodosCount = 0,
  user = null,
  leftPaneContent = null,
  rightPaneContent = null,
  isMobileThreadOpen = false,
  className = ''
}) {
  const tabs = [
    { id: 'people', label: 'People', icon: UsersIcon },
    { id: 'todos', label: 'To-do', icon: CheckCircleIcon, badge: unreadTodosCount > 0 ? unreadTodosCount : null },
    { id: 'me', label: 'Me', icon: UserIcon }
  ];

  const initials = getInitials(user?.full_name || user?.name || user?.username, 'ME');

  const handleBrandClick = () => {
    if (onOpenWorkspaceHome) {
      onOpenWorkspaceHome();
    } else if (onTabChange) {
      onTabChange('chat');
    }
  };

  const handleDossierLauncherClick = () => {
    if (onOpenDossierNewChat) {
      onOpenDossierNewChat();
    } else if (onTabChange) {
      onTabChange('chat');
    }
  };

  const isFullPageTab = activeTab === 'me' || activeTab === 'todos';

  return (
    <div className={`flex flex-col md:flex-row h-[100dvh] w-full overflow-hidden bg-[#F8FAFC] font-sans text-[#0F172A] ${className}`}>
      {/* Desktop & Tablet Primary Navigation Rail (~76px) */}
      <aside className="hidden md:flex flex-col items-center w-[76px] bg-white border-r border-[#E2E8F0] shrink-0 z-30 select-none">
        {/* Top Brand Mark */}
        <div className="h-16 w-full flex items-center justify-center border-b border-[#F1F5F9] shrink-0">
          <button
            type="button"
            onClick={handleBrandClick}
            className="w-9 h-9 rounded-[10px] bg-[#0F2A4A] hover:bg-[#0A1E36] text-white flex items-center justify-center font-bold text-[15px] shadow-2xs transition-colors"
            title="Dossier Workspace"
          >
            D
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 flex flex-col items-center gap-1.5 pt-4 px-2 w-full">
          {tabs.map((t) => {
            const Icon = t.icon;
            const isActive = activeTab === t.id;

            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onTabChange && onTabChange(t.id)}
                className={`relative flex flex-col items-center justify-center w-14 h-13 py-1.5 rounded-xl transition-colors duration-150 ${
                  isActive
                    ? 'bg-[#EAF0F6] text-[#0F2A4A]'
                    : 'text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9]'
                }`}
                title={t.label}
              >
                <Icon className={`w-[18px] h-[18px] ${isActive ? 'text-[#0F2A4A] stroke-[2]' : 'text-[#475569] stroke-[1.75]'}`} />
                <span className={`text-[10.5px] mt-1 tracking-tight ${isActive ? 'font-semibold text-[#0F2A4A]' : 'font-medium text-[#475569]'}`}>
                  {t.label}
                </span>

                {isActive && (
                  <m.span
                    layoutId="sidebarActivePill"
                    transition={{ duration: 0.18 }}
                    className="absolute -right-2 top-2.5 bottom-2.5 w-[2.5px] bg-[#0F2A4A] rounded-l-full"
                  />
                )}

                {t.badge && (
                  <span className="absolute top-1 right-1.5 min-w-[16px] h-4 px-1 bg-[#DC2626] text-white rounded-full text-[9px] font-semibold flex items-center justify-center shadow-2xs">
                    {t.badge > 99 ? '99+' : t.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Dock: Recent Chats -> Dossier AI -> Avatar */}
        <div className="pt-2 pb-3.5 w-full flex flex-col items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleBrandClick}
            className={`relative flex flex-col items-center justify-center w-14 py-1.5 rounded-xl transition-colors duration-150 ${
              activeTab === 'chat' && !isDossierNewChatActive
                ? 'bg-[#EAF0F6] text-[#0F2A4A]'
                : 'text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9]'
            }`}
            title="Recent Chats"
          >
            <MessageSquareIcon
              className={`w-[17px] h-[17px] ${
                activeTab === 'chat' && !isDossierNewChatActive ? 'text-[#0F2A4A] stroke-[2]' : 'text-[#475569] stroke-[1.75]'
              }`}
            />
            <span
              className={`text-[9.5px] leading-[1.15] mt-1 text-center tracking-tight ${
                activeTab === 'chat' && !isDossierNewChatActive ? 'font-semibold text-[#0F2A4A]' : 'font-medium text-[#475569]'
              }`}
            >
              Recent
              <br />
              Chats
            </span>
          </button>

          <DossierAiButton
            variant="sidebar"
            active={isDossierNewChatActive}
            onClick={handleDossierLauncherClick}
            title="Unlock New Dossier AI Chat"
          />

          <div className="w-8 h-px bg-[#E2E8F0]" />

          <button
            type="button"
            onClick={() => onTabChange && onTabChange('me')}
            className={`w-9 h-9 rounded-full flex items-center justify-center text-[12px] font-semibold transition-colors border ${
              activeTab === 'me'
                ? 'border-[#0F2A4A] bg-[#EAF0F6] text-[#0F2A4A] ring-2 ring-[#0F2A4A]/15'
                : 'border-[#E2E8F0] bg-[#F1F5F9] text-[#0F172A] hover:border-[#CBD5E1]'
            }`}
            title="Account & Profile"
          >
            {initials}
          </button>
        </div>
      </aside>

      {/* Main Content Area (no AnimatePresence mode="wait" to ensure safe instant unmount on logout) */}
      <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
        {leftPaneContent && (
          <div
            className={`w-full md:w-[330px] lg:w-[360px] h-full shrink-0 flex-col bg-white md:border-r border-[#E2E8F0] z-20 overflow-hidden ${
              isFullPageTab
                ? 'hidden'
                : activeTab === 'chat' && isMobileThreadOpen
                ? 'hidden md:flex'
                : 'flex'
            }`}
          >
            {leftPaneContent}
          </div>
        )}

        <main
          className={`flex-1 flex flex-col min-h-0 h-full min-w-0 bg-[#F8FAFC] overflow-hidden relative ${
            activeTab === 'people' || (activeTab === 'chat' && !isMobileThreadOpen)
              ? 'hidden md:flex'
              : 'flex'
          }`}
        >
          <div className="flex-1 flex flex-col min-h-0 h-full min-w-0 overflow-hidden">
            {rightPaneContent}
          </div>
        </main>
      </div>

      {/* Mobile Floating Dossier AI Button (Bottom-Right on Main Screens) */}
      {!(activeTab === 'chat' && isMobileThreadOpen) && (
        <div className="md:hidden fixed bottom-[76px] right-4 z-40">
          <DossierAiButton
            variant="fab"
            active={isDossierNewChatActive}
            onClick={handleDossierLauncherClick}
            title="Start New Dossier AI Chat"
          />
        </div>
      )}

      {/* Persistent Mobile Footer Navigation: People · To-do · Recent Chats · Me */}
      <nav className="md:hidden shrink-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E2E8F0] grid grid-cols-4 py-1.5 px-1 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        {[
          {
            id: 'people',
            label: 'People',
            icon: UsersIcon,
            isActive: activeTab === 'people',
            onClick: () => onTabChange && onTabChange('people')
          },
          {
            id: 'todos',
            label: 'To-do',
            icon: CheckCircleIcon,
            badge: unreadTodosCount > 0 ? unreadTodosCount : null,
            isActive: activeTab === 'todos',
            onClick: () => onTabChange && onTabChange('todos')
          },
          {
            id: 'recent',
            label: 'Recent Chats',
            icon: MessageSquareIcon,
            isActive: activeTab === 'chat' && !isDossierNewChatActive,
            onClick: handleBrandClick
          },
          {
            id: 'me',
            label: 'Me',
            icon: UserIcon,
            isActive: activeTab === 'me',
            onClick: () => onTabChange && onTabChange('me')
          }
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              className={`flex flex-col items-center justify-center py-1 px-1 rounded-xl transition-colors min-w-0 ${
                item.isActive ? 'text-[#0F2A4A] font-semibold' : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              <span className="relative inline-flex items-center justify-center mb-0.5">
                <Icon className={`w-[19px] h-[19px] ${item.isActive ? 'stroke-[2]' : 'stroke-[1.75]'}`} />
                {item.badge && (
                  <span className="absolute -top-1 -right-2 min-w-[14px] h-3.5 px-1 bg-[#DC2626] text-white rounded-full text-[8.5px] font-semibold flex items-center justify-center shadow-2xs">
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
              </span>
              <span className="text-[10px] leading-tight truncate max-w-full">
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
