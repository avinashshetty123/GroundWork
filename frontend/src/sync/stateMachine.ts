export type TaskStatus =
  | 'CREATED'
  | 'ASSIGNED'
  | 'ACCEPTED'
  | 'EN_ROUTE'
  | 'ARRIVED'
  | 'IN_PROGRESS'
  | 'BLOCKED'
  | 'ESCALATED'
  | 'RESOLVED'
  | 'VERIFIED'
  | 'REOPENED'
  | 'CANCELLED';

export type UserRole = 'ADMIN' | 'SUPERVISOR' | 'WORKER';

// Map of allowed transitions. Key is current status, value is list of allowed target statuses.
const WORKER_TRANSITIONS: Record<TaskStatus, TaskStatus[]> = {
  CREATED: [], // Workers cannot interact with CREATED tasks (unassigned)
  ASSIGNED: ['ACCEPTED'],
  ACCEPTED: ['EN_ROUTE'],
  EN_ROUTE: ['ARRIVED'],
  ARRIVED: ['IN_PROGRESS'],
  IN_PROGRESS: ['RESOLVED', 'BLOCKED', 'ESCALATED'],
  BLOCKED: ['IN_PROGRESS'],
  ESCALATED: [], // Re-triaging is done by supervisor
  RESOLVED: [], // Awaiting supervisor review
  VERIFIED: [], // Terminal resolved state
  REOPENED: ['ACCEPTED'], // Worker must accept reopened task to restart
  CANCELLED: [],
};

const SUPERVISOR_TRANSITIONS: Record<TaskStatus, TaskStatus[]> = {
  CREATED: ['ASSIGNED', 'CANCELLED'],
  ASSIGNED: ['CANCELLED'],
  ACCEPTED: ['ASSIGNED', 'CANCELLED'],
  EN_ROUTE: ['ASSIGNED', 'CANCELLED'],
  ARRIVED: ['ASSIGNED', 'CANCELLED'],
  IN_PROGRESS: ['ASSIGNED', 'CANCELLED', 'ESCALATED'],
  BLOCKED: ['IN_PROGRESS', 'ASSIGNED', 'CANCELLED', 'ESCALATED'],
  ESCALATED: ['ASSIGNED', 'CANCELLED'],
  RESOLVED: ['VERIFIED', 'REOPENED', 'CANCELLED'],
  VERIFIED: ['REOPENED'],
  REOPENED: ['ASSIGNED', 'CANCELLED'],
  CANCELLED: ['ASSIGNED'], // Can restore a cancelled task
};

const ADMIN_TRANSITIONS: Record<TaskStatus, TaskStatus[]> = {
  // Admins can trigger any transition, but let's constrain to supervisor transitions for sanity
  ...SUPERVISOR_TRANSITIONS,
};

/**
 * Validates whether a state transition is allowed based on the user's role.
 */
export function isValidTransition(
  currentStatus: TaskStatus,
  nextStatus: TaskStatus,
  role: UserRole
): boolean {
  if (currentStatus === nextStatus) {
    return true; // No-op is always valid
  }

  let allowedNextStates: TaskStatus[] = [];

  switch (role) {
    case 'WORKER':
      allowedNextStates = WORKER_TRANSITIONS[currentStatus] || [];
      break;
    case 'SUPERVISOR':
      allowedNextStates = SUPERVISOR_TRANSITIONS[currentStatus] || [];
      break;
    case 'ADMIN':
      allowedNextStates = ADMIN_TRANSITIONS[currentStatus] || [];
      break;
    default:
      return false;
  }

  return allowedNextStates.includes(nextStatus);
}

/**
 * Asserts the validation rules (e.g. requires check-in coordinates or photos for specific transitions).
 */
export function getRequiredActionForTransition(
  currentStatus: TaskStatus,
  nextStatus: TaskStatus
): 'CHECK_IN' | 'CAPTURE_BEFORE_PHOTO' | 'CAPTURE_AFTER_PHOTO' | 'NONE' {
  if (currentStatus === 'EN_ROUTE' && nextStatus === 'ARRIVED') {
    return 'CHECK_IN';
  }
  if (currentStatus === 'ARRIVED' && nextStatus === 'IN_PROGRESS') {
    return 'CAPTURE_BEFORE_PHOTO';
  }
  if (currentStatus === 'IN_PROGRESS' && nextStatus === 'RESOLVED') {
    return 'CAPTURE_AFTER_PHOTO';
  }
  return 'NONE';
}
