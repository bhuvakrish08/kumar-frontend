'use client';

import { useState, useEffect, memo } from 'react';
import { fetchAuthorizedImageSrc } from '@/lib/api';
import { getInitials } from '@/lib/formatters';

const AVATAR_PALETTES = [
  { bg: 'bg-[#EAF0F6]', text: 'text-[#0F2A4A]', border: 'border-[#CBD7E6]' },
  { bg: 'bg-[#F0F9FF]', text: 'text-[#0369A1]', border: 'border-[#BAE6FD]' },
  { bg: 'bg-[#ECFDF5]', text: 'text-[#15803D]', border: 'border-[#BBF7D0]' },
  { bg: 'bg-[#FFFBEB]', text: 'text-[#B45309]', border: 'border-[#FDE68A]' },
  { bg: 'bg-[#F1F5F9]', text: 'text-[#334155]', border: 'border-[#E2E8F0]' }
];

function getPalette(name = '') {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_PALETTES[Math.abs(hash) % AVATAR_PALETTES.length];
}

function PersonAvatar({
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
    xs: 'w-6 h-6 text-[10px] font-semibold',
    sm: 'w-8 h-8 text-[11px] font-semibold',
    md: 'w-9 h-9 text-[12.5px] font-semibold',
    lg: 'w-12 h-12 text-[15px] font-semibold',
    xl: 'w-14 h-14 text-[18px] font-semibold',
    '2xl': 'w-20 h-20 text-[22px] font-semibold'
  };

  const palette = getPalette(name);
  const initials = getInitials(name, '?');

  return (
    <div className={`relative inline-block shrink-0 ${className}`}>
      {resolvedPhoto && !imageError ? (
        <img
          src={resolvedPhoto}
          alt={name || 'Contact'}
          onError={() => setImageError(true)}
          className={`${sizeClasses[size] || sizeClasses.md} aspect-square rounded-full object-cover border border-[#E2E8F0] bg-[#F1F5F9]`}
        />
      ) : (
        <div
          className={`${sizeClasses[size] || sizeClasses.md} rounded-full flex items-center justify-center ${palette.bg} ${palette.text} border ${palette.border} select-none`}
          title={name}
        >
          {initials}
        </div>
      )}

      {showPresence && (
        <span className="absolute bottom-0 right-0 block w-2.5 h-2.5 rounded-full bg-[#0F2A4A] ring-2 ring-white" />
      )}
    </div>
  );
}

export default memo(PersonAvatar);
