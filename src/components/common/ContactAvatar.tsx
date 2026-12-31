import { User } from 'lucide-react';

interface ContactAvatarProps {
  name: string;
  phone?: string;
  size?: 'sm' | 'md' | 'lg';
  highlighted?: boolean;
  className?: string;
}

const AVATAR_PALETTES = [
  'bg-emerald-100 text-emerald-800',
  'bg-teal-100 text-teal-800',
  'bg-sky-100 text-sky-800',
  'bg-indigo-100 text-indigo-800',
  'bg-amber-100 text-amber-800',
  'bg-violet-100 text-violet-800',
  'bg-rose-100 text-rose-800',
  'bg-cyan-100 text-cyan-800',
];

function isRealContactName(name: string): boolean {
  const clean = name.trim();
  if (!clean) return false;
  if (clean.toLowerCase() === 'whatsapp lead' || clean.toLowerCase() === 'new contact') {
    return false;
  }
  return /\p{L}/u.test(clean);
}

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => [...part][0] || '')
    .join('')
    .toUpperCase();
}

function pickPalette(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return AVATAR_PALETTES[hash % AVATAR_PALETTES.length];
}

const SIZE_CLASSES: Record<NonNullable<ContactAvatarProps['size']>, { box: string; text: string; icon: string }> = {
  sm: { box: 'h-9 w-9', text: 'text-xs', icon: 'h-4 w-4' },
  md: { box: 'h-10 w-10', text: 'text-xs', icon: 'h-5 w-5' },
  lg: { box: 'h-12 w-12', text: 'text-sm', icon: 'h-6 w-6' },
};

export function ContactAvatar({
  name,
  phone = '',
  size = 'lg',
  highlighted = false,
  className = '',
}: ContactAvatarProps) {
  const dims = SIZE_CLASSES[size];
  const showInitials = isRealContactName(name);
  const colorClass = highlighted
    ? 'bg-[#008069] text-white'
    : pickPalette(phone || name);

  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-full font-semibold ring-1 ring-black/5 ${dims.box} ${dims.text} ${colorClass} ${className}`}
      aria-hidden="true"
    >
      {showInitials ? getInitials(name) : <User className={dims.icon} />}
    </div>
  );
}
