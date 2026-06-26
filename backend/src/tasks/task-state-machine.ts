export type TaskStatus =
  | 'CREATED' | 'ASSIGNED' | 'ACCEPTED' | 'EN_ROUTE' | 'ARRIVED'
  | 'IN_PROGRESS' | 'BLOCKED' | 'ESCALATED' | 'RESOLVED'
  | 'VERIFIED' | 'REOPENED' | 'CANCELLED';

const WORKER_TRANSITIONS: Record<string, string[]> = {
  ASSIGNED: ['ACCEPTED'],
  ACCEPTED: ['EN_ROUTE'],
  EN_ROUTE: ['ARRIVED'],
  ARRIVED: ['IN_PROGRESS'],
  IN_PROGRESS: ['RESOLVED', 'BLOCKED', 'ESCALATED'],
  BLOCKED: ['IN_PROGRESS'],
  REOPENED: ['ACCEPTED'],
};

const SUPERVISOR_TRANSITIONS: Record<string, string[]> = {
  CREATED: ['ASSIGNED', 'CANCELLED'],
  ASSIGNED: ['CANCELLED'],
  ACCEPTED: ['ASSIGNED', 'CANCELLED'],
  EN_ROUTE: ['ASSIGNED', 'CANCELLED'],
  ARRIVED: ['ASSIGNED', 'CANCELLED'],
  IN_PROGRESS: ['ASSIGNED', 'CANCELLED', 'ESCALATED'],
  BLOCKED: ['IN_PROGRESS', 'ASSIGNED', 'CANCELLED', 'ESCALATED'],
  ESCALATED: ['ASSIGNED', 'CANCELLED'],
  RESOLVED: ['VERIFIED', 'REOPENED'],
  VERIFIED: ['REOPENED'],
  REOPENED: ['ASSIGNED', 'CANCELLED'],
  CANCELLED: ['ASSIGNED'],
};

export function isValidTransition(from: string, to: string, role: string): boolean {
  if (from === to) return true;
  const map = role === 'WORKER' ? WORKER_TRANSITIONS : SUPERVISOR_TRANSITIONS;
  return (map[from] || []).includes(to);
}

// Transitions that require a check-in location (worker must have ARRIVED first)
export function requiresCheckIn(from: string, to: string): boolean {
  return from === 'EN_ROUTE' && to === 'ARRIVED';
}

// Transitions that require at least one BEFORE photo
export function requiresBeforePhoto(from: string, to: string): boolean {
  return from === 'ARRIVED' && to === 'IN_PROGRESS';
}

// Transitions that require at least one AFTER photo
export function requiresAfterPhoto(from: string, to: string): boolean {
  return from === 'IN_PROGRESS' && to === 'RESOLVED';
}
