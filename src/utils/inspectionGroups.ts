export const INSPECTION_GROUP_SCIENCE = 'ក្រុមផ្នែកវិទ្យាសាស្ត្រពិត' as const;
export const INSPECTION_GROUP_SOCIAL = 'ក្រុមផ្នែកវិទ្យាសាស្ត្រសង្គម' as const;

export const INSPECTION_GROUPS = [
  INSPECTION_GROUP_SCIENCE,
  INSPECTION_GROUP_SOCIAL,
] as const;

export type InspectionGroupName = (typeof INSPECTION_GROUPS)[number];

function canonicalizeKhmerScienceWord(text: string): string {
  return String(text || '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    // Normalize Khmer subscript variants: វិទ្យាសាស្រ្ដ / វិទ្យាសាស្រ្ត / វិទ្យាសាស្ត្រ
    .replace(/សាស[្រ្ដ្ត]+/g, 'សាស្ត្រ');
}

export function normalizeInspectionGroup(raw?: string | null): string {
  const cleaned = canonicalizeKhmerScienceWord(String(raw || ''));
  if (!cleaned) return '';
  const compact = cleaned.replace(/\s+/g, '');
  if (
    compact === INSPECTION_GROUP_SCIENCE ||
    compact.includes('វិទ្យាសាស្ត្រពិត')
  ) {
    return INSPECTION_GROUP_SCIENCE;
  }
  if (
    compact === INSPECTION_GROUP_SOCIAL ||
    compact.includes('វិទ្យាសាស្ត្រសង្គម')
  ) {
    return INSPECTION_GROUP_SOCIAL;
  }
  return cleaned;
}

export function matchesInspectionGroupFilter(
  itemGroup?: string | null,
  filterGroup?: string | null
): boolean {
  const f = String(filterGroup || '').trim();
  if (!f || f === 'ALL') return true;
  const normFilter = normalizeInspectionGroup(f);
  const normItem = normalizeInspectionGroup(itemGroup);
  return Boolean(normItem) && normItem === normFilter;
}

export function suggestInspectionGroupBySubject(subject?: string | null): InspectionGroupName {
  const s = canonicalizeKhmerScienceWord(String(subject || '')).toLowerCase();
  if (!s) return INSPECTION_GROUP_SCIENCE;

  if (
    /ខ្មែរ|ប្រវត្តិ|ភូមិ|សីលធម៌|ពលរដ្ឋ|អង់គ្លេស|បារាំង|សេដ្ឋកិច្ច|សង្គម|កីឡា|អប់រំកាយ|គេហ|វិជ្ជាជីវៈ|english|french|khmer|history|geography|social/.test(
      s
    )
  ) {
    return INSPECTION_GROUP_SOCIAL;
  }
  if (
    /គណិត|រូបវិទ្យា|គីមី|ជីវវិទ្យា|ផែនដី|វិទ្យាសាស្ត្រ|កុំព្យូទ័រ|បច្ចេកវិទ្យា|រូប|គីមី|ជីវ|math|physics|chemistry|biology|earth|science|ict|computer/.test(
      s
    )
  ) {
    return INSPECTION_GROUP_SCIENCE;
  }
  return INSPECTION_GROUP_SCIENCE;
}
