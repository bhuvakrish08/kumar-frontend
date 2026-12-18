'use client';

import { useState, useRef, useEffect } from 'react';
import { SendIcon, SparklesIcon } from '../common/Icons';

export default function MessageComposer({
  onSendMessage,
  loading = false,
  placeholder = 'Ask or tell Dossier anything...',
  suggestedPrompts = [],
  className = ''
}) {
  const [text, setText] = useState('');
  const [canScroll, setCanScroll] = useState(false);
  const textareaRef = useRef(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    if (!text) {
      el.style.height = '';
      setCanScroll(false);
      return;
    }
    el.style.height = 'auto';
    const sh = el.scrollHeight;
    if (sh > 0) {
      const nextHeight = Math.max(40, Math.min(sh, 130));
      el.style.height = `${nextHeight}px`;
      setCanScroll(sh > 130);
    }
  }, [text]);

  const handleSubmit = (e) => {
    if (e) e.preventDefault();
    if (!text || !text.trim() || loading) return;

    const messageText = text.trim();
    setText('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
    onSendMessage(messageText);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handlePromptClick = (prompt) => {
    if (loading) return;
    onSendMessage(typeof prompt === 'string' ? prompt : prompt.text);
  };

  return (
    <div className={`w-full bg-white border-t border-[#E2E8F0] px-3 py-2.5 sm:px-6 sm:py-3.5 md:pb-[max(0.875rem,env(safe-area-inset-bottom))] shrink-0 ${className}`}>
      <div className="max-w-3xl mx-auto w-full min-w-0">
        {/* Contextual Suggestion Chips */}
        {suggestedPrompts && suggestedPrompts.length > 0 && !loading && (
          <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto touch-pan-x pb-2 pr-2 mb-1 text-[12px] scrollbar-none">
            <span className="inline-flex items-center text-[#94A3B8] shrink-0 text-[11px] font-medium pr-1">
              <SparklesIcon className="w-3.5 h-3.5 text-[#0F2A4A] mr-1" />
              Try:
            </span>
            {suggestedPrompts.map((p, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handlePromptClick(p)}
                className="shrink-0 whitespace-nowrap px-2.5 py-1 rounded-full bg-[#F1F5F9] hover:bg-[#EAF0F6] text-[#475569] hover:text-[#0F2A4A] border border-transparent hover:border-[#CBD7E6] transition-colors text-[11.5px] font-medium"
              >
                {typeof p === 'string' ? p : p.label || p.text}
              </button>
            ))}
          </div>
        )}

        {/* Composer Box */}
        <form
          onSubmit={handleSubmit}
          className="flex items-end gap-1.5 bg-[#F8FAFC] focus-within:bg-white border border-[#E2E8F0] focus-within:border-[#0F2A4A] focus-within:ring-2 focus-within:ring-[#0F2A4A]/15 rounded-2xl transition-all p-1 sm:p-1.5"
        >
          <textarea
            ref={textareaRef}
            rows={1}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            disabled={loading}
            className={`flex-1 min-w-0 min-h-[40px] text-[14px] sm:text-[13.5px] bg-transparent pl-3 pr-1 sm:pl-3.5 py-2 text-[#0F172A] placeholder-[#94A3B8] focus:outline-none resize-none leading-[22px] disabled:opacity-50 ${
              canScroll ? 'overflow-y-auto' : 'overflow-hidden'
            }`}
          />

          <button
            type="submit"
            disabled={!text.trim() || loading}
            aria-label="Send message"
            className="w-8 h-8 mb-1 mr-0.5 shrink-0 flex items-center justify-center rounded-xl bg-[#0F2A4A] hover:bg-[#0A1E36] disabled:bg-[#E2E8F0] text-white disabled:text-[#94A3B8] transition-colors disabled:cursor-not-allowed"
          >
            {loading ? (
              <span className="w-3.5 h-3.5 rounded-full border-2 border-white/40 border-t-white animate-spin" />
            ) : (
              <SendIcon className="w-3.5 h-3.5 ml-0.5" />
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
