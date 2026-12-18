'use client';

export function PrimaryButton({
  children,
  type = 'button',
  disabled = false,
  loading = false,
  className = '',
  onClick,
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      onClick={onClick}
      className={`inline-flex items-center justify-center gap-2 rounded-[10px] bg-[#0F2A4A] hover:bg-[#0A1E36] disabled:bg-[#E2E8F0] text-white disabled:text-[#94A3B8] font-medium text-[13px] sm:text-[13.5px] px-4 py-2 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2A4A]/35 disabled:cursor-not-allowed shadow-2xs ${className}`}
      {...props}
    >
      {loading && (
        <span className="w-3.5 h-3.5 rounded-full border-2 border-white/40 border-t-white animate-spin shrink-0" />
      )}
      {children}
    </button>
  );
}

export function SecondaryButton({
  children,
  type = 'button',
  disabled = false,
  className = '',
  onClick,
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex items-center justify-center gap-2 rounded-[10px] bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#0F172A] disabled:text-[#94A3B8] font-medium text-[13px] px-3.5 py-2 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2A4A]/25 disabled:cursor-not-allowed shadow-2xs ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
