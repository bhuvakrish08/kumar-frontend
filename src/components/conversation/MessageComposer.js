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
  const textareaRef = useRef(null);

  // Auto-resize textarea height as content expands
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      const nextHeight = Math.min(textareaRef.current.scrollHeight, 130);
      textareaRef.current.style.height = `${nextHeight}px`;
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
    <div className={`w-full bg-white/95 backdrop-blur-md border-t border-slate-200/90 px-3 py-2.5 sm:px-6 sm:py-3.5 pb-[max(0.6rem,env(safe-area-inset-bottom))] transition-all ${className}`}>
      <div className="max-w-3xl xl:max-w-4xl mx-auto w-full">
        {/* Optional Contextual Suggestion Pills */}
        {suggestedPrompts && suggestedPrompts.length > 0 && !loading && (
          <div className="flex items-center space-x-1.5 sm:space-x-2 overflow-x-auto pb-2 mb-1 scrollbar-none text-xs">
            <span className="inline-flex items-center text-slate-400 shrink-0 text-[10.5px] sm:text-[11px] font-medium pr-1">
              <SparklesIcon className="w-3.5 h-3.5 text-indigo-500 mr-1" />
              Suggestions:
            </span>
            {suggestedPrompts.map((p, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handlePromptClick(p)}
                className="shrink-0 px-2.5 py-1 rounded-full bg-slate-100 hover:bg-indigo-50 text-slate-600 hover:text-indigo-700 border border-slate-200 hover:border-indigo-200 transition text-[11px] sm:text-[11.5px] font-medium"
              >
                {typeof p === 'string' ? p : p.label || p.text}
              </button>
            ))}
          </div>
        )}

        {/* Main Universal Composer Input */}
        <form onSubmit={handleSubmit} className="relative flex items-center bg-slate-50 hover:bg-slate-100/70 focus-within:bg-white border border-slate-300 focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-100 rounded-2xl shadow-2xs transition-all">
          <textarea
            ref={textareaRef}
            rows={1}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            disabled={loading}
            className="w-full text-xs sm:text-sm bg-transparent px-3.5 py-2.5 sm:px-4 sm:py-3 pr-11 sm:pr-12 text-slate-900 placeholder-slate-400 focus:outline-none resize-none leading-relaxed disabled:opacity-50"
          />

          <div className="absolute right-1.5 sm:right-2 bottom-1.5 sm:bottom-2">
            <button
              type="submit"
              disabled={!text.trim() || loading}
              aria-label="Send message"
              className="w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 text-white disabled:text-slate-400 shadow-2xs transition disabled:cursor-not-allowed"
            >
              {loading ? (
                <svg className="animate-spin h-3.5 w-3.5 text-white" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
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
