'use client';

import { useState, useEffect } from 'react';
import { fetchAuthorizedImageSrc } from '@/lib/api';

const AVATAR_PALETTES = [
  { bg: 'bg-indigo-100', text: 'text-indigo-700', border: 'border-indigo-200' },
  { bg: 'bg-blue-100', text: 'text-blue-700', border: 'border-blue-200' },
  { bg: 'bg-emerald-100', text: 'text-emerald-700', border: 'border-emerald-200' },
  { bg: 'bg-purple-100', text: 'text-purple-700', border: 'border-purple-200' },
  { bg: 'bg-amber-100', text: 'text-amber-800', border: 'border-amber-200' },
  { bg: 'bg-rose-100', text: 'text-rose-700', border: 'border-rose-200' },
  { bg: 'bg-cyan-100', text: 'text-cyan-800', border: 'border-cyan-200' },
  { bg: 'bg-teal-100', text: 'text-teal-700', border: 'border-teal-200' },
];

function getPalette(name = '') {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  const idx = Math.abs(hash) % AVATAR_PALETTES.length;
  return AVATAR_PALETTES[idx];
}

function getInitials(name = '') {
  if (!name || !name.trim()) return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) {
    return parts[0].substring(0, 2).toUpperCase();
  }
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function PersonAvatar({
  name = '',
  photoUrl = '',
  size = 'md',
  className = '',
  showPresence = false
}) {
  const [imageError, setImageError] = useState(false);
  const [resolvedPhoto, setResolvedPhoto] = useState('');

  useEffect(() => {
    let active = true;
    setImageError(false);
    if (!photoUrl) {
      setResolvedPhoto('');
      return () => { active = false; };
    }
    fetchAuthorizedImageSrc(photoUrl)
      .then((src) => {
        if (active) setResolvedPhoto(src || '');
      })
      .catch(() => {
        if (active) setImageError(true);
      });
    return () => { active = false; };
  }, [photoUrl]);

  const sizeClasses = {
    xs: 'w-6 h-6 text-[10px]',
    sm: 'w-8 h-8 text-xs',
    md: 'w-10 h-10 text-sm font-semibold',
    lg: 'w-12 h-12 text-base font-bold',
    xl: 'w-16 h-16 text-xl font-bold',
    '2xl': 'w-20 h-20 text-2xl font-bold'
  };

  const palette = getPalette(name);
  const initials = getInitials(name);

  return (
    <div className={`relative inline-block shrink-0 ${className}`}>
      {resolvedPhoto && !imageError ? (
        <img
          src={resolvedPhoto}
          alt={name || 'Contact'}
          onError={() => setImageError(true)}
          className={`${sizeClasses[size] || sizeClasses.md} aspect-square rounded-full object-cover border border-slate-200/90 bg-slate-100 shadow-2xs`}
        />
      ) : (
        <div
          className={`${sizeClasses[size] || sizeClasses.md} rounded-full flex items-center justify-center ${palette.bg} ${palette.text} border ${palette.border} select-none shadow-sm transition-transform`}
          title={name}
        >
          {initials}
        </div>
      )}

      {showPresence && (
        <span className="absolute bottom-0 right-0 block w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
      )}
    </div>
  );
}
