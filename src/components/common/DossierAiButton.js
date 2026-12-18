'use client';

import { m } from 'framer-motion';

/**
 * Slate Blue Outlined Dossier AI Robot Launcher
 */
export default function DossierAiButton({
  variant = 'sidebar', // 'sidebar' | 'fab'
  active = false,
  onClick,
  title = 'New Dossier AI Chat',
  className = ''
}) {
  if (variant === 'fab') {
    return (
      <m.button
        type="button"
        onClick={onClick}
        whileHover={{ scale: 1.03 }}
        whileTap={{ scale: 0.97 }}
        transition={{ duration: 0.15 }}
        aria-label={title}
        title={title}
        className={`inline-flex items-center gap-2 pl-2 pr-3.5 py-1.5 rounded-full border-[1.5px] border-[#0F2A4A] bg-white/95 backdrop-blur-md shadow-soft hover:bg-[#EAF0F6] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2A4A]/35 ${className}`}
      >
        <span className="w-7 h-7 rounded-[9px] border-[1.5px] border-[#0F2A4A] bg-[#EAF0F6] flex items-center justify-center gap-[3.5px] shrink-0">
          <span className="w-[3px] h-[7px] rounded-full bg-[#0F2A4A]" />
          <span className="w-[3px] h-[7px] rounded-full bg-[#0F2A4A]" />
        </span>
        <span className="text-[12.5px] font-semibold tracking-tight text-[#0F2A4A] whitespace-nowrap">
          Dossier
        </span>
      </m.button>
    );
  }

  return (
    <m.button
      type="button"
      onClick={onClick}
      whileHover={{ scale: 1.03 }}
      whileTap={{ scale: 0.97 }}
      transition={{ duration: 0.15 }}
      aria-label={title}
      title={title}
      className={`group relative flex flex-col items-center justify-center w-14 py-1.5 px-1.5 rounded-xl transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2A4A]/30 ${
        active
          ? 'bg-[#EAF0F6] ring-1 ring-[#0F2A4A]/30'
          : 'hover:bg-[#F1F5F9]'
      } ${className}`}
    >
      <span className="w-8 h-8 rounded-[10px] border-[1.5px] border-[#0F2A4A] bg-white flex items-center justify-center gap-[4px] shadow-2xs group-hover:bg-[#EAF0F6] transition-colors">
        <span className="w-[3px] h-[7.5px] rounded-full bg-[#0F2A4A]" />
        <span className="w-[3px] h-[7.5px] rounded-full bg-[#0F2A4A]" />
      </span>
      <span className="text-[10px] mt-1 font-semibold tracking-tight text-[#0F2A4A]">
        Dossier
      </span>
    </m.button>
  );
}
