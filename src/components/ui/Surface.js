'use client';

import { m } from 'framer-motion';

export function PageHeader({
  title,
  subtitle = '',
  badge = null,
  leading = null,
  actions = null,
  className = ''
}) {
  return (
    <header className={`h-16 px-4 sm:px-6 bg-white border-b border-[#E2E8F0] flex items-center justify-between gap-3 shrink-0 ${className}`}>
      <div className="flex items-center gap-2.5 min-w-0">
        {leading}
        <div className="min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="text-[15px] sm:text-[16px] font-semibold text-[#0F172A] tracking-[-0.01em] truncate">
              {title}
            </h2>
            {badge !== null && badge !== undefined && (
              <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#F1F5F9] text-[#475569] shrink-0">
                {badge}
              </span>
            )}
          </div>
          {subtitle && (
            <p className="text-[12px] text-[#475569] truncate">{subtitle}</p>
          )}
        </div>
      </div>

      {actions && (
        <div className="flex items-center gap-2 shrink-0">{actions}</div>
      )}
    </header>
  );
}

export function TabNavigation({
  tabs = [],
  activeTab,
  onChange,
  layoutId = 'tabUnderline',
  className = ''
}) {
  return (
    <div className={`flex items-center gap-5 border-b border-[#E2E8F0] bg-white px-4 sm:px-6 overflow-x-auto scrollbar-none ${className}`}>
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange && onChange(tab.id)}
            className={`relative py-3 text-[13px] font-medium transition-colors shrink-0 ${
              isActive ? 'text-[#0F2A4A] font-semibold' : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            <span>{tab.label}</span>
            {typeof tab.count === 'number' && (
              <span
                className={`ml-1.5 text-[11px] px-1.5 py-0.5 rounded-full ${
                  isActive ? 'bg-[#EAF0F6] text-[#0F2A4A]' : 'bg-[#F1F5F9] text-[#475569]'
                }`}
              >
                {tab.count}
              </span>
            )}
            {isActive && (
              <m.span
                layoutId={layoutId}
                transition={{ duration: 0.18 }}
                className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#0F2A4A] rounded-t-full"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}

const BADGE_STYLES = {
  neutral: 'bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]',
  accent: 'bg-[#EAF0F6] text-[#0F2A4A] border-[#CBD7E6]',
  info: 'bg-[#F0F9FF] text-[#0369A1] border-[#BAE6FD]',
  success: 'bg-[#ECFDF5] text-[#15803D] border-[#BBF7D0]',
  warning: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
  danger: 'bg-[#FEF2F2] text-[#DC2626] border-[#FECACA]'
};

export function StatusBadge({ children, tone = 'neutral', className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-medium leading-tight ${
        BADGE_STYLES[tone] || BADGE_STYLES.neutral
      } ${className}`}
    >
      {children}
    </span>
  );
}

export function EmptyState({ icon = null, title, description = '', action = null, className = '' }) {
  return (
    <div className={`flex flex-col items-center justify-center text-center py-12 px-5 ${className}`}>
      {icon && (
        <div className="w-11 h-11 rounded-xl bg-[#F1F5F9] border border-[#E2E8F0] text-[#0F2A4A] flex items-center justify-center mb-3">
          {icon}
        </div>
      )}
      <p className="text-[14px] font-semibold text-[#0F172A]">{title}</p>
      {description && (
        <p className="text-[12.5px] text-[#475569] mt-1 max-w-sm leading-relaxed">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function LoadingSkeleton({ rows = 4, className = '' }) {
  return (
    <div className={`space-y-3 ${className}`}>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="animate-pulse flex items-center gap-3 p-3 rounded-xl bg-white border border-[#F1F5F9]">
          <div className="w-9 h-9 rounded-full bg-[#F1F5F9] shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="h-3 w-36 bg-[#F1F5F9] rounded" />
            <div className="h-2.5 w-52 bg-[#F8FAFC] rounded" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ToastNotification({ message, actionLabel = '', onAction = null }) {
  if (!message) return null;
  return (
    <m.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 8 }}
      transition={{ duration: 0.16 }}
      className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[#0F172A] text-white px-4 py-2.5 rounded-xl shadow-panel flex items-center gap-3 text-[12.5px]"
    >
      <span>{message}</span>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="text-[#93C5FD] hover:underline font-semibold"
        >
          {actionLabel}
        </button>
      )}
    </m.div>
  );
}
