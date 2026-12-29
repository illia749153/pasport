import { BirthMode, PassportData } from '../types/passport';

export const MIN_PASSPORT_ID = 11;
export const INITIAL_CREATION_BONUS = 30;
export const DEFAULT_SERVER_IP = '192.168.31.223:8006';

export interface ParsedBirthInput {
  ok: boolean;
  mode: BirthMode;
  birthDate: string; // YYYY-MM-DD or YYYY-MM
  baseAge: number | null;
  error?: string;
}

/**
 * Parses flexible Ukrainian text input for birth date or age:
 * - "22.09.2013", "22 09 2013", "22,09,2013", "22/09/2013", "22-09-2013"
 * - "22092013" (8 digits without dots)
 * - "09.2013", "09 2013", "09,2013", "092013" (month & year)
 * - "12", "20" (just integer age — increments every New Year)
 */
export function parseFlexibleBirthInput(rawInput: string, now: Date = new Date()): ParsedBirthInput {
  const cleaned = rawInput.trim();
  if (!cleaned) {
    return {
      ok: false,
      mode: 'date',
      birthDate: '',
      baseAge: null,
      error: 'Заповніть дату народження або вік.',
    };
  }

  const currentYear = now.getFullYear();

  // Case 1: Only digits
  if (/^\d+$/.test(cleaned)) {
    if (cleaned.length <= 3) {
      const ageNum = Number(cleaned);
      if (ageNum >= 1 && ageNum <= 120) {
        return { ok: true, mode: 'age', birthDate: '', baseAge: ageNum };
      }
      return { ok: false, mode: 'age', birthDate: '', baseAge: null, error: 'Некоректний вік.' };
    }
    if (cleaned.length === 8) {
      const d = Number(cleaned.slice(0, 2));
      const m = Number(cleaned.slice(2, 4));
      const y = Number(cleaned.slice(4, 8));
      if (isValidDMY(d, m, y, currentYear)) {
        return {
          ok: true,
          mode: 'date',
          birthDate: `${y}-${pad2(m)}-${pad2(d)}`,
          baseAge: null,
        };
      }
    }
    if (cleaned.length === 6) {
      const m = Number(cleaned.slice(0, 2));
      const y = Number(cleaned.slice(2, 6));
      if (m >= 1 && m <= 12 && y >= 1900 && y <= currentYear) {
        return { ok: true, mode: 'date', birthDate: `${y}-${pad2(m)}`, baseAge: null };
      }
    }
    return {
      ok: false,
      mode: 'date',
      birthDate: '',
      baseAge: null,
      error: 'Не вдалося розпізнати дату або вік.',
    };
  }

  // Case 2: Separated by dot, space, comma, slash, or hyphen
  const parts = cleaned
    .split(/[\s.,/-]+/)
    .map((p) => p.trim())
    .filter(Boolean);

  if (parts.length === 3 && parts.every((p) => /^\d+$/.test(p))) {
    let d = Number(parts[0]);
    let m = Number(parts[1]);
    let y = Number(parts[2]);

    // Support YYYY MM DD too just in case
    if (parts[0].length === 4) {
      y = Number(parts[0]);
      m = Number(parts[1]);
      d = Number(parts[2]);
    } else if (y < 100) {
      y = y > currentYear % 100 ? 1900 + y : 2000 + y;
    }

    if (isValidDMY(d, m, y, currentYear)) {
      return {
        ok: true,
        mode: 'date',
        birthDate: `${y}-${pad2(m)}-${pad2(d)}`,
        baseAge: null,
      };
    }
    return {
      ok: false,
      mode: 'date',
      birthDate: '',
      baseAge: null,
      error: 'Некоректна дата народження.',
    };
  }

  if (parts.length === 2 && parts.every((p) => /^\d+$/.test(p))) {
    const m = Number(parts[0]);
    let y = Number(parts[1]);
    if (y < 100) {
      y = y > currentYear % 100 ? 1900 + y : 2000 + y;
    }
    if (m >= 1 && m <= 12 && y >= 1900 && y <= currentYear) {
      return { ok: true, mode: 'date', birthDate: `${y}-${pad2(m)}`, baseAge: null };
    }
    return {
      ok: false,
      mode: 'date',
      birthDate: '',
      baseAge: null,
      error: 'Некоректний місяць або рік.',
    };
  }

  return {
    ok: false,
    mode: 'date',
    birthDate: '',
    baseAge: null,
    error: 'Введіть дату або вік (підтримуються крапки, пробіли, коми або без роздільників).',
  };
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function isValidDMY(d: number, m: number, y: number, currentYear: number): boolean {
  if (y < 1900 || y > currentYear || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const check = new Date(y, m - 1, d);
  return check.getFullYear() === y && check.getMonth() === m - 1 && check.getDate() === d;
}

export function computeCurrentAge(
  birthMode: BirthMode,
  birthDate: string,
  baseAge: number | null,
  createdYear: number,
  now: Date = new Date()
): number {
  const currentYear = now.getFullYear();

  if (birthMode === 'age') {
    const safeBase = Number.isFinite(baseAge) && baseAge !== null ? baseAge : 0;
    const diff = Math.max(0, currentYear - createdYear);
    return safeBase + diff;
  }

  if (!birthDate) return 0;

  const parts = birthDate.split('-').map((p) => Number(p));
  const y = parts[0];
  const m = parts[1] || 1;
  const d = parts[2] || 1;

  if (!Number.isFinite(y) || y < 1900 || y > currentYear) return 0;

  let age = currentYear - y;
  const currentMonth = now.getMonth() + 1;
  const currentDay = now.getDate();

  if (currentMonth < m || (currentMonth === m && currentDay < d)) {
    age -= 1;
  }

  return Math.max(0, age);
}

export function formatBirthLabel(
  passport: Pick<PassportData, 'birthMode' | 'birthDate' | 'baseAge' | 'createdYear'>
): string {
  if (passport.birthMode === 'age') {
    return `Записано у ${passport.createdYear} р.`;
  }

  if (!passport.birthDate) return '—';
  const parts = passport.birthDate.split('-');
  if (parts.length === 3) {
    return `${parts[2]}.${parts[1]}.${parts[0]}`;
  }
  if (parts.length === 2) {
    return `${parts[1]}.${parts[0]}`;
  }
  return passport.birthDate;
}

export function formatCountdown(msRemaining: number): string {
  const totalSec = Math.max(0, Math.floor(msRemaining / 1000));
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;

  if (days > 0) return `${days} дн ${pad2(hours)}:${pad2(mins)}:${pad2(secs)}`;
  return `${pad2(hours)}:${pad2(mins)}:${pad2(secs)}`;
}

export function generateTxId(prefix = 'tx'): string {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `${prefix}_${ts}_${rand}`;
}

export function generateClientSecret(): string {
  const arr = new Uint8Array(12);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function formatAgeUkrainian(age: number): string {
  const mod100 = age % 100;
  const mod10 = age % 10;
  if (mod100 >= 11 && mod100 <= 14) return `${age} років`;
  if (mod10 === 1) return `${age} рік`;
  if (mod10 >= 2 && mod10 <= 4) return `${age} роки`;
  return `${age} років`;
}

export function formatDateTimeUk(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString('uk-UA', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function isValidPassportId(val: string | number): boolean {
  const num = Number(val);
  return Number.isInteger(num) && num >= MIN_PASSPORT_ID;
}

export function findSmallestFreeId(
  usedIds: Iterable<number>,
  minId: number = MIN_PASSPORT_ID
): number {
  const used = new Set(usedIds);
  let candidate = minId;
  while (used.has(candidate)) {
    candidate += 1;
  }
  return candidate;
}

export function findNearestFreeId(
  desiredId: number | null | undefined,
  usedIds: Iterable<number>,
  minId: number = MIN_PASSPORT_ID
): number {
  const used = new Set(usedIds);
  if (
    desiredId === null ||
    desiredId === undefined ||
    !Number.isInteger(desiredId) ||
    desiredId < minId
  ) {
    return findSmallestFreeId(used, minId);
  }
  if (!used.has(desiredId)) {
    return desiredId;
  }
  for (let delta = 1; ; delta += 1) {
    const lower = desiredId - delta;
    if (lower >= minId && !used.has(lower)) {
      return lower;
    }
    const upper = desiredId + delta;
    if (!used.has(upper)) {
      return upper;
    }
  }
}
