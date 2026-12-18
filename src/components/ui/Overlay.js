'use client';

import { useEffect } from 'react';
import { m, AnimatePresence } from 'framer-motion';
import { XIcon } from '../common/Icons';

export function Modal({
  isOpen,
  onClose,
  title = '',
  subtitle = '',
  maxWidth = 'max-w-lg',
  children
}) {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape' && onClose) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <m.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#17191D]/35 backdrop-blur-[2px]"
          onClick={onClose}
        >
          <m.div
            initial={{ opacity: 0, scale: 0.97, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className={`bg-white rounded-2xl ${maxWidth} w-full max-h-[92dvh] flex flex-col shadow-panel border border-[#E7E9ED] overflow-hidden`}
          >
            {(title || onClose) && (
              <div className="px-5 py-4 border-b border-[#F0F1F3] flex items-center justify-between gap-3 shrink-0">
                <div className="min-w-0">
                  {title && (
                    <h3 className="text-[15px] font-semibold text-[#17191D] truncate">{title}</h3>
                  )}
                  {subtitle && (
                    <p className="text-[12px] text-[#69717D] truncate mt-0.5">{subtitle}</p>
                  )}
                </div>
                {onClose && (
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close modal"
                    className="p-1.5 rounded-lg text-[#9AA1AB] hover:text-[#17191D] hover:bg-[#F1F3F5] transition-colors shrink-0"
                  >
                    <XIcon className="w-4 h-4" />
                  </button>
                )}
              </div>
            )}
            <div className="flex-1 overflow-y-auto scrollbar-thin">{children}</div>
          </m.div>
        </m.div>
      )}
    </AnimatePresence>
  );
}

export function Drawer({
  isOpen,
  onClose,
  children,
  className = ''
}) {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape' && onClose) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-40 bg-[#17191D]/25 backdrop-blur-[1px]"
            onClick={onClose}
            aria-hidden="true"
          />
          <m.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className={`fixed inset-y-0 right-0 z-50 w-full sm:max-w-[440px] bg-white shadow-panel border-l border-[#E7E9ED] flex flex-col ${className}`}
          >
            {children}
          </m.div>
        </>
      )}
    </AnimatePresence>
  );
}
