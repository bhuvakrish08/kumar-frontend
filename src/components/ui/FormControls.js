'use client';

import { useState } from 'react';
import { SearchIcon, XIcon, EyeIcon, EyeOffIcon } from '../common/Icons';

export function FormField({
  label,
  required = false,
  error = '',
  hint = '',
  children,
  className = ''
}) {
  return (
    <div className={`space-y-1.5 ${className}`}>
      {label && (
        <label className="flex items-center gap-1 text-[12px] font-medium text-[#475569]">
          <span>{label}</span>
          {required && <span className="text-[#DC2626]">*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p className="text-[12px] font-medium text-[#DC2626]">{error}</p>
      ) : hint ? (
        <p className="text-[11.5px] text-[#94A3B8]">{hint}</p>
      ) : null}
    </div>
  );
}

export function PasswordInput({
  value,
  onChange,
  placeholder = 'Enter password',
  autoComplete = 'current-password',
  disabled = false,
  required = false,
  name = 'password',
  className = '',
  ...props
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative flex items-center">
      <input
        type={visible ? 'text' : 'password'}
        name={name}
        autoComplete={autoComplete}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        disabled={disabled}
        required={required}
        className={`w-full rounded-[10px] border border-[#E2E8F0] bg-white px-3.5 pr-11 text-[13.5px] text-[#0F172A] placeholder-[#94A3B8] focus:border-[#0F2A4A] focus:ring-2 focus:ring-[#0F2A4A]/15 focus:outline-none transition disabled:bg-[#F8FAFC] disabled:text-[#94A3B8] ${className}`}
        {...props}
      />
      <button
        type="button"
        onClick={() => setVisible((prev) => !prev)}
        disabled={disabled}
        aria-label={visible ? 'Hide password' : 'Show password'}
        title={visible ? 'Hide password' : 'Show password'}
        className="absolute right-2.5 p-1.5 rounded-lg text-[#94A3B8] hover:text-[#0F172A] hover:bg-[#F1F5F9] transition-colors disabled:opacity-50"
      >
        {visible ? <EyeOffIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
      </button>
    </div>
  );
}

export function SearchInput({
  value,
  onChange,
  onClear,
  placeholder = 'Search...',
  className = ''
}) {
  return (
    <div className={`relative ${className}`}>
      <SearchIcon className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
      <input
        type="text"
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className="w-full h-9 text-[13px] bg-[#F1F5F9] hover:bg-[#E9EFF5] focus:bg-white border border-transparent focus:border-[#0F2A4A] focus:ring-2 focus:ring-[#0F2A4A]/15 rounded-[10px] pl-9 pr-8 text-[#0F172A] placeholder-[#94A3B8] focus:outline-none transition-all"
      />
      {value && onClear && (
        <button
          type="button"
          onClick={onClear}
          aria-label="Clear search"
          className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-md text-[#94A3B8] hover:text-[#0F172A] hover:bg-[#E2E8F0]/60 transition"
        >
          <XIcon className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}
