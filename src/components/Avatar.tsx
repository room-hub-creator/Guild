import { useState } from 'react';
import { getInitials } from '../utils/formatters.ts';

interface AvatarProps {
  src?: string | null;
  name: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<AvatarProps['size']>, string> = {
  sm: 'w-9 h-9 text-xs',
  md: 'w-14 h-14 text-base',
  lg: 'w-20 h-20 text-xl',
  xl: 'w-32 h-32 text-3xl',
};

export function Avatar({ src, name, size = 'md', className = '' }: AvatarProps) {
  const [failed, setFailed] = useState(false);
  const showImage = Boolean(src && src.trim().length > 0 && !failed);
  const sizeCls = SIZE_CLASSES[size];

  if (showImage) {
    return (
      <img
        src={src!}
        alt={`${name} profile portrait`}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${sizeCls} rounded-xl object-cover border border-slate-200 bg-slate-100 shrink-0 ${className}`}
      />
    );
  }

  return (
    <div
      aria-label={`${name} initials`}
      className={`${sizeCls} rounded-xl bg-[#0B3B6F] text-white font-display font-semibold flex items-center justify-center border border-[#082D56] shrink-0 select-none ${className}`}
    >
      {getInitials(name)}
    </div>
  );
}
