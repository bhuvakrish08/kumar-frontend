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
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      const sh = textareaRef.current.scrollHeight;
      const nextHeight = Math.min(sh, 130);
      textareaRef.current.style.height = `${nextHeight}px`;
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
    <div className={`w-full bg-white border-t border-[#E2E8F0] px-3 py-2.5 sm:px-6 sm:py-3.5 pb-[max(0.65rem,env(safe-area-inset-bottom))] shrink-0 ${className}`}>
      <div className="max-w-3xl mx-auto w-full">
        {/* Contextual Suggestion Chips */}
        {suggestedPrompts && suggestedPrompts.length > 0 && !loading && (
          <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-2 mb-1 text-[12px] scrollbar-none">
            <span className="inline-flex items-center text-[#94A3B8] shrink-0 text-[11px] font-medium pr-1">
              <SparklesIcon className="w-3.5 h-3.5 text-[#0F2A4A] mr-1" />
              Try:
            </span>
            {suggestedPrompts.map((p, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handlePromptClick(p)}
                className="shrink-0 px-2.5 py-1 rounded-full bg-[#F1F5F9] hover:bg-[#F1F5F9] text-[#475569] hover:text-[#0F2A4A] border border-transparent hover:border-[#CBD7E6] transition-colors text-[11.5px] font-medium"
              >
                {typeof p === 'string' ? p : p.label || p.text}
              </button>
            ))}
          </div>
        )}

        {/* Composer Box */}
        <form
          onSubmit={handleSubmit}
          className="relative flex items-center bg-[#F8FAFC] focus-within:bg-white border border-[#E2E8F0] focus-within:border-[#0F2A4A] focus-within:ring-2 focus-within:ring-[#0F2A4A]/15 rounded-2xl transition-all"
        >
          <textarea
            ref={textareaRef}
            rows={1}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            disabled={loading}
            className={`w-full text-[13.5px] bg-transparent px-3.5 py-2.5 sm:px-4 sm:py-3 pr-12 sm:pr-14 text-[#0F172A] placeholder-[#94A3B8] focus:outline-none resize-none leading-relaxed disabled:opacity-50 ${
              canScroll ? 'overflow-y-auto' : 'overflow-hidden'
            }`}
          />

          <div className="absolute right-1.5 sm:right-2 bottom-1.5 sm:bottom-2">
            <button
              type="submit"
              disabled={!text.trim() || loading}
              aria-label="Send message"
              className="w-8 h-8 flex items-center justify-center rounded-xl bg-[#0F2A4A] hover:bg-[#0A1E36] disabled:bg-[#E2E8F0] text-white disabled:text-[#94A3B8] transition-colors disabled:cursor-not-allowed"
            >
              {loading ? (
                <span className="w-3.5 h-3.5 rounded-full border-2 border-white/40 border-t-white animate-spin" />
              ) : (
                <SendIcon className="w-3.5 h-3.5 ml-0.5" />
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
