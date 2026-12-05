export const STUDENT_STATUS_KEYS = [
  'សិស្សថ្មី',
  'ឡើងថ្នាក់',
  'ផ្ទេរចូល',
  'ផ្ទេរចេញ',
  'ចូលរៀនឡើងវិញ',
  'ត្រួតថ្នាក់',
  'បោះបង់',
] as const;

export type StudentStatusKey = (typeof STUDENT_STATUS_KEYS)[number];

export const STUDENT_STATUS_LABELS: Record<StudentStatusKey, string> = {
  សិស្សថ្មី: 'សិស្សថ្មី',
  ឡើងថ្នាក់: 'សិស្សឡើងថ្នាក់',
  ផ្ទេរចូល: 'សិស្សផ្ទេរចូល',
  ផ្ទេរចេញ: 'សិស្សផ្ទេរចេញ',
  ចូលរៀនឡើងវិញ: 'សិស្សចូលរៀនឡើងវិញ',
  ត្រួតថ្នាក់: 'សិស្សត្រួតថ្នាក់',
  បោះបង់: 'សិស្សបោះបង់',
};

function compactStatusToken(raw?: string): string {
  return String(raw || '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\u17c1\u17b8/g, '\u17be')
    .replace(/\s+/g, '')
    .trim()
    .toLowerCase();
}

const GENERIC_ACTIVE_TOKENS = new Set([
  'កំពុងរៀន',
  'កំពុងសិក្សា',
  'រៀនជាក់ស្ដែង',
  'រៀនជាក់ស្តែង',
  'សកម្ម',
  'ធម្មតា',
  'active',
  'studying',
  'enrolled',
  'normal',
]);

const EMPTY_PLACEHOLDER_TOKENS = new Set([
  '',
  '-',
  '--',
  '0',
  'none',
  'null',
  'n/a',
  '#n/a',
  'គ្មាន',
  'មិនមាន',
]);

/**
 * Parse a cell value from Google Sheets / Excel / UI input into one of the 7 canonical StudentStatusKeys.
 * Returns undefined for blank cells, placeholders, or generic active-only labels like "កំពុងសិក្សា".
 */
export function parseStudentStatusFromCell(raw?: string): StudentStatusKey | undefined {
  const v = compactStatusToken(raw);
  if (EMPTY_PLACEHOLDER_TOKENS.has(v) || GENERIC_ACTIVE_TOKENS.has(v)) {
    return undefined;
  }

  // 1. Dropout (check first before other rules)
  if (
    v.includes('បោះបង់') ||
    v.includes('ឈប់រៀន') ||
    v.includes('លាឈប់') ||
    v.includes('dropout') ||
    v.includes('dropped')
  ) {
    return 'បោះបង់';
  }

  // 2. Transfer out
  if (
    v.includes('ផ្ទេរចេញ') ||
    v.includes('ប្ដូរចេញ') ||
    v.includes('ប្តូរចេញ') ||
    v.includes('ផ្លាស់ចេញ') ||
    v.includes('transferout') ||
    v.includes('transferredout')
  ) {
    return 'ផ្ទេរចេញ';
  }

  // 3. Transfer in
  if (
    v.includes('ផ្ទេរចូល') ||
    v.includes('ប្ដូរចូល') ||
    v.includes('ប្តូរចូល') ||
    v.includes('ផ្លាស់ចូល') ||
    v.includes('transferin') ||
    v.includes('transferredin')
  ) {
    return 'ផ្ទេរចូល';
  }

  // 4. Re-entry (MUST come before promotion & new because it contains ឡើង / ចូល)
  if (
    v.includes('ចូលរៀនឡើងវិញ') ||
    v.includes('ចូលរៀនវិញ') ||
    v.includes('ចូលឡើងវិញ') ||
    v.includes('សិស្សឡើងវិញ') ||
    v.includes('រៀនឡើងវិញ') ||
    v.includes('reenroll') ||
    v.includes('re-enroll') ||
    v.includes('reentry') ||
    v.includes('re-entry')
  ) {
    return 'ចូលរៀនឡើងវិញ';
  }

  // 5. Repeater
  if (
    v.includes('ត្រួតថ្នាក់') ||
    v.includes('សិស្សត្រួត') ||
    v.includes('រៀនត្រួត') ||
    v === 'ត្រួត' ||
    v.includes('repeat')
  ) {
    return 'ត្រួតថ្នាក់';
  }

  // 6. New student
  if (
    v.includes('សិស្សថ្មី') ||
    v.includes('សិស្សចូលថ្មី') ||
    v.includes('ចូលថ្មី') ||
    v.includes('ចុះឈ្មោះថ្មី') ||
    v.includes('ទើបចូល') ||
    v === 'ថ្មី' ||
    v === 'new' ||
    v.includes('newstudent') ||
    v.includes('newentry')
  ) {
    return 'សិស្សថ្មី';
  }

  // 7. Promoted student
  if (
    v.includes('ឡើងថ្នាក់') ||
    v.includes('សិស្សឡើង') ||
    v === 'ឡើង' ||
    v.includes('promot')
  ) {
    return 'ឡើងថ្នាក់';
  }

  return undefined;
}

export function normalizeStudentStatus(raw?: string): StudentStatusKey {
  return parseStudentStatusFromCell(raw) || 'ឡើងថ្នាក់';
}

export function getStudentStatusLabel(raw?: string): string {
  return STUDENT_STATUS_LABELS[normalizeStudentStatus(raw)];
}
