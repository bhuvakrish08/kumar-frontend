'use client';

import { MessageSquareIcon, UsersIcon, CheckCircleIcon, UserIcon } from '../common/Icons';

export default function AppLayout({
  activeTab = 'chat', // 'chat' | 'people' | 'todos' | 'me'
  onTabChange,
  unreadTodosCount = 0,
  user = null,
  leftPaneContent = null,
  rightPaneContent = null,
  isMobileThreadOpen = false,
  className = ''
}) {
  const tabs = [
    { id: 'chat', label: 'Chat', icon: MessageSquareIcon },
    { id: 'people', label: 'People', icon: UsersIcon },
    { id: 'todos', label: 'To-do', icon: CheckCircleIcon, badge: unreadTodosCount > 0 ? unreadTodosCount : null },
    { id: 'me', label: 'Me', icon: UserIcon },
  ];

  return (
    <div className={`flex h-screen w-screen overflow-hidden bg-slate-50 font-sans text-slate-900 ${className}`}>
      {/* ========================================================================= */}
      {/* DESKTOP SIDEBAR NAVIGATION (Connected SaaS Rail) */}
      {/* ========================================================================= */}
      <aside className="hidden md:flex flex-col items-center w-16 lg:w-[72px] bg-white border-r border-slate-200/80 shrink-0 z-30 select-none shadow-2xs">
        {/* Brand Logo Header (Aligned at h-16) */}
        <div className="h-16 w-full flex items-center justify-center border-b border-slate-200/80 shrink-0">
          <button
            type="button"
            onClick={() => onTabChange && onTabChange('chat')}
            className="w-10 h-10 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white flex items-center justify-center font-black text-base shadow-sm transition-all hover:scale-105"
            title="Dossier PRM"
          >
            D
          </button>
        </div>

        {/* Primary Tabs (Connected to Top Header, Grouped with Comfortable Spacing) */}
        <nav className="flex-1 flex flex-col items-center space-y-2 pt-4 px-2 w-full">
          {tabs.map((t) => {
            const Icon = t.icon;
            const isActive = activeTab === t.id;

            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onTabChange && onTabChange(t.id)}
                className={`relative flex flex-col items-center justify-center w-12 h-12 rounded-xl transition-all ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-600 font-semibold shadow-2xs'
                    : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
                }`}
                title={t.label}
              >
                <Icon className={`w-5 h-5 ${isActive ? 'text-indigo-600 stroke-[2.2]' : 'text-slate-500'}`} />
                <span className={`text-[10px] mt-1 tracking-tight ${isActive ? 'font-bold text-indigo-600' : 'text-slate-500'}`}>
                  {t.label}
                </span>

                {/* Connected Docking Indicator to Adjacent Pane */}
                {isActive && (
                  <span className="absolute -right-2 top-2.5 bottom-2.5 w-[3px] bg-indigo-600 rounded-l-full shadow-xs" />
                )}

                {/* Badge (e.g. To-do count) */}
                {t.badge && (
                  <span className="absolute top-1.5 right-1.5 w-4 h-4 bg-rose-500 text-white rounded-full text-[9px] font-bold flex items-center justify-center shadow-xs">
                    {t.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* User Avatar Button (Docked at Bottom with Aligned Border) */}
        <div className="p-3 w-full border-t border-slate-200/80 flex flex-col items-center shrink-0">
          <button
            type="button"
            onClick={() => onTabChange && onTabChange('me')}
            className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold transition border ${
              activeTab === 'me'
                ? 'border-indigo-600 bg-indigo-50 text-indigo-700 ring-2 ring-indigo-200'
                : 'border-slate-200 bg-slate-100 text-slate-700 hover:border-slate-300'
            }`}
            title="Account Profile"
          >
            {user?.username ? user.username.substring(0, 2).toUpperCase() : 'ME'}
          </button>
        </div>
      </aside>

      {/* ========================================================================= */}
      {/* MAIN TWO-PANE WORKSPACE */}
      {/* ========================================================================= */}
      <div className="flex-1 flex flex-col md:flex-row h-full overflow-hidden">
        {/* LEFT PANE (Directory / Streams / Conversations) */}
        {leftPaneContent && (
          <div
            className={`w-full md:w-72 lg:w-80 xl:w-[340px] h-full shrink-0 flex flex-col bg-white md:border-r border-slate-200/90 z-20 overflow-hidden shadow-2xs transition-all ${
              // On mobile screens (< md):
              // - If activeTab is 'todos' or 'me', hide left pane (show right pane full-screen)
              // - If activeTab is 'chat' and a thread is actively open, hide left pane
              // - Otherwise show left pane full-screen
              activeTab === 'todos' || activeTab === 'me' || (activeTab === 'chat' && isMobileThreadOpen)
                ? 'hidden md:flex'
                : 'flex'
            }`}
          >
            {leftPaneContent}
          </div>
        )}

        {/* RIGHT PANE (Conversation View / Active Module Workspace) */}
        <main
          className={`flex-1 flex flex-col h-full bg-slate-50/60 overflow-hidden relative transition-all ${
            // On mobile screens (< md):
            // - If activeTab is 'people', hide right pane (show people directory)
            // - If activeTab is 'chat' and mobile thread is NOT open, hide right pane (show conversation list)
            // - Otherwise show right pane full-screen
            activeTab === 'people' || (activeTab === 'chat' && !isMobileThreadOpen)
              ? 'hidden md:flex'
              : 'flex'
          }`}
        >
          {rightPaneContent}
        </main>
      </div>

      {/* ========================================================================= */}
      {/* MOBILE BOTTOM NAVIGATION BAR */}
      {/* ========================================================================= */}
      {/* Hidden when in active conversation thread on mobile so universal composer sits at bottom */}
      {!(activeTab === 'chat' && isMobileThreadOpen) && (
        <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 flex items-center justify-around py-1.5 px-1 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-lg">
          {tabs.map((t) => {
            const Icon = t.icon;
            const isActive = activeTab === t.id;

            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onTabChange && onTabChange(t.id)}
                className={`relative flex flex-col items-center justify-center py-1 px-4 rounded-xl transition ${
                  isActive ? 'text-indigo-600 font-bold' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className={`w-5 h-5 mb-0.5 ${isActive ? 'stroke-[2.2]' : ''}`} />
                <span className="text-[10px]">{t.label}</span>

                {t.badge && (
                  <span className="absolute top-0 right-2 w-3.5 h-3.5 bg-rose-500 text-white rounded-full text-[8.5px] font-bold flex items-center justify-center">
                    {t.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      )}
    </div>
  );
}
