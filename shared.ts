export type Role = 'doctor' | 'patient';

export interface Profile {
  name: string;
  role: Role;
}

export interface ReadingInput {
  day: string;
  slot: number;
  value: number;
}

export interface ReadingRecord extends ReadingInput {
  id: string;
}

export interface Summary {
  count: number;
  high?: number;
  low?: number;
  average?: string;
}

export interface Reports {
  daily: ReadingRecord[];
  month: ReadingRecord[];
  stats: Summary[];
}

export const slots = [
  'Morning (fasting)',
  'After breakfast',
  'After lunch',
  'After dinner',
] as const;

export const today = () =>
  new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);

export function validate({
  day,
  slot,
  value,
}: Record<keyof ReadingInput, unknown>) {
  if (
    typeof day !== 'string' ||
    !/^\d{4}-\d\d-\d\d$/.test(day) ||
    day < '0001-01-01' ||
    !Number.isFinite(Date.parse(day)) ||
    new Date(day).toISOString().slice(0, 10) !== day
  ) {
    return 'Choose a valid date.';
  }
  if (day > today()) return 'Date cannot be in the future.';
  if (typeof slot !== 'number' || !Number.isInteger(slot) || !slots[slot]) {
    return 'Choose a time slot.';
  }
  if (value == null || value === '') return 'Please enter a glucose value.';
  if (
    typeof value !== 'number' ||
    !Number.isInteger(value) ||
    value < 40 ||
    value > 600
  ) {
    return 'Value must be between 40 and 600 mg/dl.';
  }
}

export const passwordHint =
  'Use 8-14 characters with uppercase, lowercase, a number and a special character.';

export function strong(password: string) {
  return (
    /^[^\s]{8,14}$/u.test(password) &&
    /[A-Z]/.test(password) &&
    /[a-z]/.test(password) &&
    /[0-9]/.test(password) &&
    /[^a-zA-Z0-9\s]/.test(password)
  );
}

export async function protect(password: string, key: JsonWebKey) {
  const bytes = new TextEncoder().encode(password);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const publicKey = await crypto.subtle.importKey(
    'jwk',
    key,
    { name: 'RSA-OAEP', hash: 'SHA-256' },
    false,
    ['encrypt'],
  );
  const encrypted = await crypto.subtle.encrypt(
    { name: 'RSA-OAEP' },
    publicKey,
    new Uint8Array([...new Uint8Array(digest), ...bytes]),
  );
  return btoa(String.fromCharCode(...new Uint8Array(encrypted)));
}
