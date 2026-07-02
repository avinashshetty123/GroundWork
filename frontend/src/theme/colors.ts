// GroundWork Premium Dark Theme — glass-morphism, vibrant gradients
export const C = {
  // Backgrounds
  bg:       '#040C18',
  bgDeep:   '#020810',
  card:     '#0A1628',
  card2:    '#0F1E34',
  card3:    '#111F35',

  // Borders
  border:   '#16253A',
  border2:  '#1C3050',

  // Brand accents
  accent:   '#2563EB',
  accentGlow: 'rgba(37,99,235,0.35)',
  accentMid:  '#3B82F6',
  accentLight:'rgba(59,130,246,0.12)',

  // Semantic colors
  success:  '#10B981',
  successGlow: 'rgba(16,185,129,0.3)',
  warning:  '#F59E0B',
  danger:   '#EF4444',
  dangerGlow:'rgba(239,68,68,0.25)',
  purple:   '#8B5CF6',
  teal:     '#14B8A6',
  orange:   '#F97316',
  pink:     '#EC4899',

  // Text
  text:     '#EFF4FF',
  textSub:  '#7B9CC4',
  textMuted:'#42607D',

  // Blockchain-specific
  chain:    '#F59E0B',
  chainGlow:'rgba(245,158,11,0.25)',

  // Glass
  glass:    'rgba(255,255,255,0.04)',
  glassBorder: 'rgba(255,255,255,0.09)',
} as const;

export const gradients = {
  primary:  ['#2563EB', '#1E40AF'] as [string, string],
  success:  ['#10B981', '#059669'] as [string, string],
  danger:   ['#EF4444', '#DC2626'] as [string, string],
  gold:     ['#F59E0B', '#D97706'] as [string, string],
  purple:   ['#8B5CF6', '#7C3AED'] as [string, string],
  hero:     ['rgba(37,99,235,0.32)', 'rgba(4,12,24,0.9)'] as [string, string],
  card:     ['rgba(10,22,40,0.95)', 'rgba(15,30,52,0.95)'] as [string, string],
} as const;

export const STATUS_META: Record<string, { color: string; label: string; icon: string }> = {
  CREATED:    { color: '#64748B', label: 'Created',     icon: '◎' },
  ASSIGNED:   { color: '#3B82F6', label: 'Assigned',    icon: '→' },
  ACCEPTED:   { color: '#F59E0B', label: 'Accepted',    icon: '✓' },
  EN_ROUTE:   { color: '#8B5CF6', label: 'En route',    icon: '⟶' },
  ARRIVED:    { color: '#06B6D4', label: 'Arrived',     icon: '⊙' },
  IN_PROGRESS:{ color: '#0891B2', label: 'In progress', icon: '⚙' },
  BLOCKED:    { color: '#DC2626', label: 'Blocked',     icon: '⊗' },
  ESCALATED:  { color: '#9333EA', label: 'Escalated',   icon: '↑' },
  RESOLVED:   { color: '#6D28D9', label: 'Resolved',    icon: '◉' },
  VERIFIED:   { color: '#10B981', label: 'Verified',    icon: '✦' },
  REOPENED:   { color: '#D97706', label: 'Reopened',    icon: '↺' },
  CANCELLED:  { color: '#374151', label: 'Cancelled',   icon: '✕' },
};
