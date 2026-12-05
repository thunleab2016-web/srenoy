import type {
  StaffSelfInspectionRating,
  StaffSelfInspectionScore,
} from '../types.ts';

export interface StaffSelfInspectionIndicatorDef {
  index: number;
  khNo: string;
  category: string;
  title: string;
  description: string;
}

export const STAFF_SELF_INSPECTION_MAX_SCORE = 20;

export const STAFF_SELF_INSPECTION_ITEMS: StaffSelfInspectionIndicatorDef[] = [
  {
    index: 1,
    khNo: '១',
    category: 'វិន័យ និងវត្តមាន',
    title: 'វត្តមាន និងការគោរពពេលវេលាបំពេញការងារ',
    description: 'ចុះវត្តមានចូល-ចេញទៀងទាត់ គោរពម៉ោងបង្រៀន/ការងារ និងមិនអវត្តមានគ្មានច្បាប់',
  },
  {
    index: 2,
    khNo: '២',
    category: 'រដ្ឋបាល និងផែនការ',
    title: 'ការរៀបចំឯកសាររដ្ឋបាលប្រចាំខែ និងផែនការបង្រៀន/ការងារ',
    description: 'មានកិច្ចតែងការបង្រៀន ផែនការប្រចាំខែ និងកំណត់ត្រាតាមដានការងារត្រឹមត្រូវ',
  },
  {
    index: 3,
    khNo: '៣',
    category: 'គុណភាពបង្រៀន/ការងារ',
    title: 'គុណភាពនៃការបង្រៀន ឬការអនុវត្តភារកិច្ចស្នូលប្រចាំថ្ងៃ',
    description: 'ប្រើប្រាស់វិធីសាស្ត្រសកម្ម សម្ភារៈឧបទេស ឬបំពេញការងារជំនាញមានប្រសិទ្ធភាព',
  },
  {
    index: 4,
    khNo: '៤',
    category: 'ការតាមដានសិស្ស',
    title: 'ការតាមដាន ជួយគាំទ្រសិស្ស និងការវាយតម្លៃលទ្ធផលសិក្សា',
    description: 'តាមដានវត្តមានសិស្ស ដាក់ពិន្ទុទៀងទាត់ និងជួយបំប៉នសិស្សរៀនយឺត',
  },
  {
    index: 5,
    khNo: '៥',
    category: 'ឌីជីថល និង ICT',
    title: 'ការប្រើប្រាស់ប្រព័ន្ធឌីជីថលសាលា និងបច្ចេកវិទ្យា ICT',
    description: 'បញ្ចូលទិន្នន័យសិស្ស ពិន្ទុ របាយការណ៍ ឬប្រើឧបករណ៍ ICT ក្នុងប្រព័ន្ធទាន់ពេល',
  },
  {
    index: 6,
    khNo: '៦',
    category: 'ក្រមសីលធម៌វិជ្ជាជីវៈ',
    title: 'សីលធម៌វិជ្ជាជីវៈ ឥរិយាបថ និងការស្លៀកពាក់សមរម្យ',
    description: 'ប្រកាន់ខ្ជាប់ក្រមសីលធម៌គ្រូបង្រៀន ពាក្យសម្ដីសមរម្យ និងបទបញ្ជាផ្ទៃក្នុងសាលា',
  },
  {
    index: 7,
    khNo: '៧',
    category: 'សហប្រតិបត្តិការ',
    title: 'កិច្ចសហការក្រុមការងារ និងការចូលរួមសកម្មភាពសាលា',
    description: 'ចូលរួមប្រជុំបច្ចេកទេស កិច្ចប្រជុំទូទៅ និងសហការល្អជាមួយសហការី',
  },
  {
    index: 8,
    khNo: '៨',
    category: 'បរិស្ថាន និងទ្រព្យសម្បត្តិ',
    title: 'ការថែរក្សាបរិស្ថាន អនាម័យ សុវត្ថិភាព និងទ្រព្យសម្បត្តិរដ្ឋ',
    description: 'ថែរក្សាសោភ័ណភាពថ្នាក់រៀន/ការិយាល័យ និងសម្ភារៈសិក្សាឱ្យគង់វង្ស',
  },
  {
    index: 9,
    khNo: '៩',
    category: 'ការឆ្លើយតបអនុសាសន៍',
    title: 'ការទទួលយក និងអនុវត្តតាមអនុសាសន៍កែលម្អ',
    description: 'អនុវត្តការកែលម្អតាមមតិណែនាំរបស់គណៈគ្រប់គ្រង និងក្រុមអធិការកិច្ច',
  },
  {
    index: 10,
    khNo: '១០',
    category: 'ការអភិវឌ្ឍសមត្ថភាព',
    title: 'ការស្វ័យសិក្សា និងការអភិវឌ្ឍវិជ្ជាជីវៈប្រចាំខែ (PLC)',
    description: 'ស្រាវជ្រាវឯកសារថ្មីៗ ចូលរួម PLC ឬចែករំលែកបទពិសោធជាមួយក្រុមបច្ចេកទេស',
  },
];

export function computeRatingLevel(totalScore: number): StaffSelfInspectionRating {
  if (totalScore >= 18) return 'ល្អប្រសើរ';
  if (totalScore >= 15) return 'ល្អ';
  if (totalScore >= 10) return 'មធ្យម';
  return 'ត្រូវកែលម្អ';
}

export function normalizeSelfInspectionScores(
  rawScores: unknown
): { valid: boolean; scores: StaffSelfInspectionScore[]; totalScore: number; ratingLevel: StaffSelfInspectionRating } {
  const byIdx = new Map<number, { score: 0 | 1 | 2; note: string }>();
  if (Array.isArray(rawScores)) {
    for (const entry of rawScores) {
      if (!entry || typeof entry !== 'object') continue;
      const idx = Number((entry as any).index);
      const rawVal = Number((entry as any).score);
      if (!Number.isInteger(idx) || idx < 1 || idx > STAFF_SELF_INSPECTION_ITEMS.length) continue;
      if (rawVal !== 0 && rawVal !== 1 && rawVal !== 2) {
        return {
          valid: false,
          scores: [],
          totalScore: 0,
          ratingLevel: 'ត្រូវកែលម្អ',
        };
      }
      const note = String((entry as any).note || '')
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
        .trim()
        .slice(0, 300);
      byIdx.set(idx, { score: rawVal as 0 | 1 | 2, note });
    }
  }

  if (byIdx.size !== STAFF_SELF_INSPECTION_ITEMS.length) {
    return {
      valid: false,
      scores: [],
      totalScore: 0,
      ratingLevel: 'ត្រូវកែលម្អ',
    };
  }

  const scores: StaffSelfInspectionScore[] = STAFF_SELF_INSPECTION_ITEMS.map((item) => {
    const picked = byIdx.get(item.index)!;
    return {
      index: item.index,
      score: picked.score,
      note: picked.note,
    };
  });

  const totalScore = scores.reduce((sum, s) => sum + s.score, 0);
  return {
    valid: true,
    scores,
    totalScore,
    ratingLevel: computeRatingLevel(totalScore),
  };
}

export function isValidCalendarYmd(raw: unknown): raw is string {
  const s = String(raw || '').trim();
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return false;
  const yr = Number(m[1]);
  const mo = Number(m[2]);
  const dy = Number(m[3]);
  if (yr < 2020 || yr > 2100 || mo < 1 || mo > 12 || dy < 1 || dy > 31) return false;
  const dt = new Date(Date.UTC(yr, mo - 1, dy));
  return (
    dt.getUTCFullYear() === yr &&
    dt.getUTCMonth() === mo - 1 &&
    dt.getUTCDate() === dy
  );
}
