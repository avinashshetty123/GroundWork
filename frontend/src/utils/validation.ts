/**
 * Validation utilities for GroundWork forms.
 * All validators return null on success, or a human-readable error string.
 */

export type ValidationRule<T = string> = (value: T) => string | null;

// ── Primitive validators ──────────────────────────────────────────────────────

export const required = (label: string): ValidationRule => (value) => {
  if (!value || !value.trim()) return `${label} is required.`;
  return null;
};

export const minLength = (label: string, min: number): ValidationRule => (value) => {
  if (value && value.trim().length < min) return `${label} must be at least ${min} characters.`;
  return null;
};

export const maxLength = (label: string, max: number): ValidationRule => (value) => {
  if (value && value.trim().length > max) return `${label} must be at most ${max} characters.`;
  return null;
};

export const isEmail = (): ValidationRule => (value) => {
  const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (value && !re.test(value.trim())) return 'Enter a valid email address.';
  return null;
};

export const isNumericString = (label: string): ValidationRule => (value) => {
  if (value && isNaN(Number(value))) return `${label} must be a number.`;
  return null;
};

export const isNumericRange = (label: string, min: number, max: number): ValidationRule<number | string> => (value) => {
  const n = Number(value);
  if (isNaN(n)) return `${label} must be a number.`;
  if (n < min || n > max) return `${label} must be between ${min} and ${max}.`;
  return null;
};

export const matchesRegex = (label: string, pattern: RegExp, hint: string): ValidationRule => (value) => {
  if (value && !pattern.test(value)) return `${label} ${hint}`;
  return null;
};

// ── Compound validator ────────────────────────────────────────────────────────

/**
 * Run multiple rules against a single value. Returns the first error found, or null.
 */
export const validate = (value: string, ...rules: ValidationRule[]): string | null => {
  for (const rule of rules) {
    const err = rule(value);
    if (err) return err;
  }
  return null;
};

// ── Task form validator ───────────────────────────────────────────────────────

export interface TaskFormData {
  title: string;
  description?: string;
  issueTitle: string;
  issueDescription?: string;
  issueCategoryId: string;
  latitude: string;
  longitude: string;
  priority: string;
  dueAt?: string;
}

export interface TaskFormErrors {
  [key: string]: string | undefined;
  title?: string;
  description?: string;
  issueTitle?: string;
  issueCategoryId?: string;
  latitude?: string;
  longitude?: string;
  priority?: string;
  dueAt?: string;
}

export function validateTaskForm(data: TaskFormData): TaskFormErrors {
  const errors: TaskFormErrors = {};

  const titleErr = validate(data.title,
    required('Task title'),
    minLength('Task title', 3),
    maxLength('Task title', 150),
  );
  if (titleErr) errors.title = titleErr;

  if (data.description) {
    const descErr = validate(data.description,
      maxLength('Description', 1000),
    );
    if (descErr) errors.description = descErr;
  }

  const issueTitleErr = validate(data.issueTitle,
    required('Issue title'),
    minLength('Issue title', 3),
    maxLength('Issue title', 200),
  );
  if (issueTitleErr) errors.issueTitle = issueTitleErr;

  if (!data.issueCategoryId) {
    errors.issueCategoryId = 'Please select an issue category.';
  }

  const latErr = validate(data.latitude,
    required('Latitude'),
    isNumericString('Latitude'),
  ) || isNumericRange('Latitude', -90, 90)(Number(data.latitude));
  if (latErr) errors.latitude = latErr;

  const lngErr = validate(data.longitude,
    required('Longitude'),
    isNumericString('Longitude'),
  ) || isNumericRange('Longitude', -180, 180)(Number(data.longitude));
  if (lngErr) errors.longitude = lngErr;

  const prioErr = isNumericRange('Priority', 1, 5)(data.priority);
  if (prioErr) errors.priority = prioErr;

  if (data.dueAt && data.dueAt.trim()) {
    const dueDateRegex = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
    const dueErr = matchesRegex('Due date', dueDateRegex, 'must be in format YYYY-MM-DDTHH:MM:SSZ')(data.dueAt);
    if (dueErr) errors.dueAt = dueErr;
    else if (new Date(data.dueAt) < new Date()) {
      errors.dueAt = 'Due date must be in the future.';
    }
  }

  return errors;
}

// ── Auth form validator ───────────────────────────────────────────────────────

export interface AuthFormErrors {
  [key: string]: string | undefined;
  name?: string;
  email?: string;
  password?: string;
  organizationName?: string;
  organizationId?: string;
}

export function validateAuthForm(data: {
  mode: 'login' | 'register';
  name?: string;
  email: string;
  password: string;
  role?: string;
  organizationId?: string;
  organizationName?: string;
}): AuthFormErrors {
  const errors: AuthFormErrors = {};

  const emailErr = validate(data.email, required('Email'), isEmail());
  if (emailErr) errors.email = emailErr;

  const passErr = validate(data.password, required('Password'), minLength('Password', 6));
  if (passErr) errors.password = passErr;

  if (data.mode === 'register') {
    const nameErr = validate(data.name || '', required('Full name'), minLength('Full name', 2), maxLength('Full name', 100));
    if (nameErr) errors.name = nameErr;

    if (data.role === 'ADMIN') {
      const orgErr = validate(data.organizationName || '', required('Organization name'), minLength('Organization name', 3));
      if (orgErr) errors.organizationName = orgErr;
    } else {
      const orgIdErr = validate(data.organizationId || '', required('Organization ID'));
      if (orgIdErr) errors.organizationId = orgIdErr;
    }
  }

  return errors;
}

export const hasErrors = (errors: Record<string, string | undefined>): boolean => {
  return Object.values(errors).some(Boolean);
};
