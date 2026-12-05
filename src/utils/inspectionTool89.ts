import type {
  InspectionEvaluation,
  InspectionIndicatorScore,
  StaffSelfInspectionRating,
  TeacherSelfEval89,
} from '../types';

export interface InspectionToolStep {
  stepNum: number;
  title: string;
  items: string[];
}

export interface InspectionToolSection {
  sec: number;
  title: string;
  shortTitle?: string;
  pointsLabel: string;
  items: string[];
  steps?: InspectionToolStep[];
}

export const TI_89_SECTIONS: InspectionToolSection[] = [
  {
    sec: 1,
    title: 'I. ការរៀបចំថ្នាក់រៀន',
    pointsLabel: '(៨ ពិន្ទុ)',
    items: [
      'បរិយាកាសថ្នាក់រៀន',
      'ការរៀបចំបង្គុយសិស្ស',
      'មានតារាងទាំង៩',
      'មានបិទតាំងរូបមន្ត រូបភាព ពាក្យស្លោក',
      'ការតុបតែងថ្នាក់រៀនឆ្លើយតបទៅនឹងកម្រិតថ្នាក់',
      'ការតុបតែងថ្នាក់រៀនបម្រើឱ្យខ្លឹមសារមេរៀន',
      'អនាម័យថ្នាក់រៀន',
      'អនាម័យសិស្ស',
    ],
  },
  {
    sec: 2,
    title: 'II. វិន័យក្នុងថ្នាក់រៀន',
    pointsLabel: '(៦ពិន្ទុ)',
    items: [
      'ការគោរពតាមបទបញ្ជាផ្ទៃក្នុង',
      'សិស្សចេញនិងចូលតាមម៉ោងកំណត់',
      'គ្រូចេញនិងចូលតាមម៉ោងកំណត់',
      'សណ្ដាប់ធ្នាប់ពេលបង្រៀននិងរៀន',
      'សិស្សអនុវត្តតាមការណែនាំ',
      'ការគ្រប់គ្រងថ្នាក់រៀន',
    ],
  },
  {
    sec: 3,
    title: 'III. ឯកសាររដ្ឋបាលគ្រូ',
    pointsLabel: '(១៥ ពិន្ទុ)',
    items: [
      'សៀវភៅហៅឈ្មោះសិស្ស',
      'សៀវភៅសម្រង់ពិន្ទុសិស្ស',
      'សៀវភៅ/បញ្ជីសារពើភណ្ឌ',
      'សៀវភៅតាមដានការសិក្សាសិស្ស',
      'សៀវភៅប្រជុំបច្ចេកទេស',
      'សៀវភៅអនុសាសន៍',
      'សៀវភៅប្រជុំ',
      'សៀវភៅកិច្ចតែងការបង្រៀន',
      'សៀវភៅសម្រង់អត្ថបទ/វេន (វេនសម្រាប់បឋមសិក្សា)',
      'សៀវភៅសេវាបង្រៀន',
      'សៀវភៅប្រគល់-ទទួលសម្ភារៈ',
      'សៀវភៅកំណត់ត្រាគ្រូ (ឧត្ដមានុវត្តន៍ / បញ្ហាប្រឈម)',
      'សៀវភៅទំនាក់ទំនងជាមួយមាតាបិតាសិស្ស',
      'សៀវភៅសិក្ខាគារិក',
      'សៀវភៅផែនការបង្រៀន',
    ],
  },
  {
    sec: 4,
    title: 'IV. កិច្ចតែងការបង្រៀន',
    pointsLabel: '(១០ពិន្ទុ)',
    items: [
      'មានកិច្ចតែងការបង្រៀន (សរសេរដៃ វាយកុំព្យូទ័រ ថតចម្លង)',
      'កំណត់វត្ថុបំណងមេរៀនច្បាស់លាស់',
      'បានធ្វើបច្ចុប្បន្នកម្មលើកិច្ចតែងការបង្រៀន',
      'បានចុះទិដ្ឋាការលើកិច្ចតែងការបង្រៀន',
      'បានប្រើកិច្ចតែងការក្នុងម៉ោងបង្រៀន',
      'មានកំណត់ពេលវេលាតាមជំហាននីមួយៗ',
      'បានកំណត់ពីសម្ភារៈឧបទេសដែលត្រូវប្រើ',
      'បានកំណត់ពីវិធីសាស្ត្របង្រៀនដែលត្រូវប្រើ',
      'មានបីកូឡោន និងប្រាំជំហាន',
      'ខ្លឹមសារមេរៀនផ្សារភ្ជាប់ទៅនឹងជីវភាពរស់នៅ',
    ],
  },
  {
    sec: 5,
    title: 'V. ការប្រើសៀវភៅសិក្សាគោល',
    pointsLabel: '(៥ពិន្ទុ)',
    items: [
      'សិស្សមានសៀវភៅសិក្សាគោលគ្រប់គ្នា',
      'សិស្សបានប្រើសៀវភៅសិក្សាគោលក្នុងម៉ោងសិក្សាគ្រប់គ្នា',
      'គ្រូបានណែនាំពីរបៀបប្រើសៀវភៅសិក្សាគោល',
      'សិស្សដឹងពីរបៀបប្រើសៀវភៅសិក្សាគោល',
      'សៀវភៅសិក្សាគោលមានការថែទាំបានល្អ',
    ],
  },
  {
    sec: 6,
    title: 'VI. ការប្រើសម្ភារៈឧបទេស',
    pointsLabel: '(៧ពិន្ទុ)',
    items: [
      'មានសម្ភារៈសំបូរបែប',
      'បានប្រើសម្ភារៈក្នុងម៉ោងបង្រៀន',
      'ការប្រើសម្ភារៈឧបទេសឆ្លើយតបទៅនឹងខ្លឹមសារមេរៀន',
      'សម្ភារៈឧបទេសមានទំហំសមស្របសម្រាប់ការបង្រៀន',
      'មានភាពច្នៃប្រឌិតខ្ពស់ក្នុងការប្រើសម្ភារៈឧបទេស',
      'សម្ភារៈឧបទេសផ្សារភ្ជាប់ទៅនឹងជីវភាពរស់នៅ',
      'សិស្សចេះប្រើសម្ភារៈឧបទេសក្នុងការដោះស្រាយលំហាត់',
    ],
  },
  {
    sec: 7,
    title: 'VII. ដំណើរការបង្រៀន',
    pointsLabel: '(២៧ពិន្ទុ)',
    steps: [
      {
        stepNum: 1,
        title: 'ជំហានទី១',
        items: [
          'ពិនិត្យវត្តមានសិស្ស',
          'ពង្រឹងវិន័យ',
          'ពិនិត្យអនាម័យថ្នាក់រៀន',
          'ការប្រើពេលវេលាសមស្រប',
        ],
      },
      {
        stepNum: 2,
        title: 'ជំហានទី២',
        items: [
          'កែកិច្ចការផ្ទះ (ការប្រើសន្លឹកកិច្ចការស្វ័យសិក្សា)',
          'រំឭកមេរៀនចាស់',
          'សំណួរភ្ជាប់មេរៀនថ្មី',
          'ការប្រើពេលវេលាសមស្រប',
        ],
      },
      {
        stepNum: 3,
        title: 'ជំហានទី៣',
        items: [
          'បង្ហាញចំណងជើងមេរៀនថ្មី',
          'លំនាំនៃការបង្រៀន',
          'បរិយាកាសរៀនសូត្រ',
          'មានអន្តរកម្មរវាងគ្រូ និងសិស្ស',
          'មានអន្តរកម្មរវាងសិស្ស និងសិស្ស',
          'ផ្ដល់ឱកាសឱ្យសិស្សបានចូលរួមគ្រប់គ្នា',
          'សិស្សបានធ្វើសកម្មភាព (បុគ្គល,ដៃគូ, ក្រុមតូច,ក្រុមធំ)',
          'ប្រើកាយវិការ ពាក្យសំដីសមរម្យជាមួយសិស្ស',
          'គ្រូប្រតិបត្តិចំពោះសិស្សដោយការគោរព',
          'ការប្រើក្ដារខៀន',
          'ការបកស្រាយខ្លឹមសារមេរៀន',
          'ការយកចិត្តទុកដាក់ចំពោះសិស្ស',
          'ការប្រើពេលវេលាសមស្រប',
        ],
      },
      {
        stepNum: 4,
        title: 'ជំហានទី៤',
        items: [
          'ការវាយតម្លៃលទ្ធផលសិក្សា',
          'ការប្រើពេលវេលាសមស្រប',
        ],
      },
      {
        stepNum: 5,
        title: 'ជំហានទី៥',
        items: [
          'កិច្ចការផ្ទះ(ការប្រើសន្លឹកកិច្ចការស្វ័យសិក្សា)',
          'កិច្ចការផ្ទះ(គ្រូដាក់សំណួរ/លំហាត់)',
          'បណ្ដាំផ្ញើ',
          'ការប្រើពេលវេលាសមស្រប',
        ],
      },
    ],
    items: [
      'ពិនិត្យវត្តមានសិស្ស',
      'ពង្រឹងវិន័យ',
      'ពិនិត្យអនាម័យថ្នាក់រៀន',
      'ការប្រើពេលវេលាសមស្រប',
      'កែកិច្ចការផ្ទះ (ការប្រើសន្លឹកកិច្ចការស្វ័យសិក្សា)',
      'រំឭកមេរៀនចាស់',
      'សំណួរភ្ជាប់មេរៀនថ្មី',
      'ការប្រើពេលវេលាសមស្រប',
      'បង្ហាញចំណងជើងមេរៀនថ្មី',
      'លំនាំនៃការបង្រៀន',
      'បរិយាកាសរៀនសូត្រ',
      'មានអន្តរកម្មរវាងគ្រូ និងសិស្ស',
      'មានអន្តរកម្មរវាងសិស្ស និងសិស្ស',
      'ផ្ដល់ឱកាសឱ្យសិស្សបានចូលរួមគ្រប់គ្នា',
      'សិស្សបានធ្វើសកម្មភាព (បុគ្គល,ដៃគូ, ក្រុមតូច,ក្រុមធំ)',
      'ប្រើកាយវិការ ពាក្យសំដីសមរម្យជាមួយសិស្ស',
      'គ្រូប្រតិបត្តិចំពោះសិស្សដោយការគោរព',
      'ការប្រើក្ដារខៀន',
      'ការបកស្រាយខ្លឹមសារមេរៀន',
      'ការយកចិត្តទុកដាក់ចំពោះសិស្ស',
      'ការប្រើពេលវេលាសមស្រប',
      'ការវាយតម្លៃលទ្ធផលសិក្សា',
      'ការប្រើពេលវេលាសមស្រប',
      'កិច្ចការផ្ទះ(ការប្រើសន្លឹកកិច្ចការស្វ័យសិក្សា)',
      'កិច្ចការផ្ទះ(គ្រូដាក់សំណួរ/លំហាត់)',
      'បណ្ដាំផ្ញើ',
      'ការប្រើពេលវេលាសមស្រប',
    ],
  },
  {
    sec: 8,
    title: 'VIII. សម្រេចវត្ថុបំណង',
    pointsLabel: '(៦ពិន្ទុ)',
    items: [
      'សិស្សភាគច្រើនយល់ខ្លឹមសារមេរៀន',
      'សិស្សអាចបកស្រាយខ្លឹមសារមេរៀនបាន',
      'សិស្សអាចដោះស្រាយបានបញ្ហាដែលគ្រូដាក់ឱ្យ',
      'សិស្សអាចផ្សារភ្ជាប់ខ្លឹមសារមេរៀនទៅនឹងជីវភាពរស់នៅ',
      'សិស្សអាចចែករំលែកខ្លឹមសារមេរៀនបាន',
      'សិស្សអាចបង្កើតសំណួរ និងបញ្ហាឱ្យគ្នាដោះស្រាយ',
    ],
  },
  {
    sec: 9,
    title: 'IX. កិច្ចការផ្ទះ',
    pointsLabel: '(៥ពិន្ទុ)',
    items: [
      'បានដាក់កិច្ចការផ្ទះឱ្យសិស្សធ្វើក្នុងម៉ោងបង្រៀន',
      'ខ្លឹមសារកិច្ចការផ្ទះសមស្របទៅនឹងសមត្ថភាពសិស្ស',
      'ខ្លឹមសារកិច្ចការផ្ទះបានផ្សារភ្ជាប់ទៅនឹងជីវភាពរស់នៅ',
      'ខ្លឹមសារកិច្ចការផ្ទះឆ្លើយតបទៅនឹងខ្លឹមសារមេរៀន',
      'ប្រើសន្លឹកកិច្ចការស្វ័យសិក្សា',
    ],
  },
];

export const TI_89_TOTAL_SCORE = 89;

export function getSectionCommentKey(sec: number, stepNum?: number): string {
  return stepNum ? `sec-${sec}-${stepNum}` : `sec-${sec}`;
}

export function getEvalMaxScore(ev?: Partial<InspectionEvaluation> | null): number {
  if (ev?.maxScore && Number(ev.maxScore) > 0) return Number(ev.maxScore);
  const len = ev?.indicators?.length || 0;
  if (len === 45) return 45;
  return TI_89_TOTAL_SCORE;
}

export function computeSelfEval89RatingLevel(
  totalScore: number,
  maxScore = TI_89_TOTAL_SCORE
): StaffSelfInspectionRating {
  const pct = maxScore > 0 ? (Number(totalScore || 0) / maxScore) * 100 : 0;
  if (pct >= 85) return 'ល្អប្រសើរ';
  if (pct >= 70) return 'ល្អ';
  if (pct >= 50) return 'មធ្យម';
  return 'ត្រូវកែលម្អ';
}

function sanitizeCommentText(raw: unknown, maxLen = 1000): string {
  return String(raw ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
}

export function normalizeTeacherSelfEval89Indicators(
  rawIndicators: unknown,
  rawSectionComments?: unknown
): {
  valid: boolean;
  indicators: InspectionIndicatorScore[];
  sectionComments: Record<string, string>;
  totalScore: number;
  maxScore: number;
  ratingLevel: StaffSelfInspectionRating;
} {
  if (!Array.isArray(rawIndicators) || rawIndicators.length < TI_89_TOTAL_SCORE) {
    return {
      valid: false,
      indicators: [],
      sectionComments: {},
      totalScore: 0,
      maxScore: TI_89_TOTAL_SCORE,
      ratingLevel: 'ត្រូវកែលម្អ',
    };
  }

  const lookup = new Map<string, { score: 'GOOD' | 'IMPROVE'; comment: string }>();
  for (const entry of rawIndicators) {
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as Record<string, unknown>;
    const sec = Number(item.section);
    const idx = Number(item.index);
    const rawScore = String(item.score || '').trim().toUpperCase();
    if (!Number.isInteger(sec) || !Number.isInteger(idx)) continue;
    if (rawScore !== 'GOOD' && rawScore !== 'IMPROVE') continue;
    lookup.set(`${sec}-${idx}`, {
      score: rawScore as 'GOOD' | 'IMPROVE',
      comment: sanitizeCommentText(item.comment, 500),
    });
  }

  const validSectionCommentKeys = new Set<string>();
  const indicators: InspectionIndicatorScore[] = [];
  let totalScore = 0;

  for (const sec of TI_89_SECTIONS) {
    if (sec.sec === 7 && sec.steps) {
      let runningIdx = 0;
      for (const st of sec.steps) {
        validSectionCommentKeys.add(getSectionCommentKey(7, st.stepNum));
        for (const lbl of st.items) {
          const idx = runningIdx++;
          const found = lookup.get(`7-${idx}`);
          if (!found) {
            return {
              valid: false,
              indicators: [],
              sectionComments: {},
              totalScore: 0,
              maxScore: TI_89_TOTAL_SCORE,
              ratingLevel: 'ត្រូវកែលម្អ',
            };
          }
          if (found.score === 'GOOD') totalScore += 1;
          indicators.push({
            section: 7,
            step: st.stepNum,
            index: idx,
            label: lbl,
            score: found.score,
            comment: found.comment,
          });
        }
      }
    } else {
      validSectionCommentKeys.add(getSectionCommentKey(sec.sec));
      for (let idx = 0; idx < sec.items.length; idx++) {
        const found = lookup.get(`${sec.sec}-${idx}`);
        if (!found) {
          return {
            valid: false,
            indicators: [],
            sectionComments: {},
            totalScore: 0,
            maxScore: TI_89_TOTAL_SCORE,
            ratingLevel: 'ត្រូវកែលម្អ',
          };
        }
        if (found.score === 'GOOD') totalScore += 1;
        indicators.push({
          section: sec.sec,
          index: idx,
          label: sec.items[idx],
          score: found.score,
          comment: found.comment,
        });
      }
    }
  }

  const sectionComments: Record<string, string> = {};
  if (rawSectionComments && typeof rawSectionComments === 'object' && !Array.isArray(rawSectionComments)) {
    for (const [k, v] of Object.entries(rawSectionComments as Record<string, unknown>)) {
      if (validSectionCommentKeys.has(k)) {
        const cleaned = sanitizeCommentText(v, 1000);
        if (cleaned) sectionComments[k] = cleaned;
      }
    }
  }

  return {
    valid: indicators.length === TI_89_TOTAL_SCORE,
    indicators,
    sectionComments,
    totalScore,
    maxScore: TI_89_TOTAL_SCORE,
    ratingLevel: computeSelfEval89RatingLevel(totalScore, TI_89_TOTAL_SCORE),
  };
}

function normalizeStaffKey(raw?: string | null): string {
  return String(raw || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

export function findMatchingSelfEval89ForRequest(
  list: TeacherSelfEval89[] | undefined,
  staffName: string,
  preferredDate?: string,
  currentYmd?: string
): TeacherSelfEval89 | null {
  const key = normalizeStaffKey(staffName);
  if (!key || !Array.isArray(list) || list.length === 0) return null;

  const refDate =
    currentYmd && /^\d{4}-\d{2}-\d{2}$/.test(currentYmd)
      ? currentYmd
      : new Date().toISOString().slice(0, 10);
  const curYear = Number(refDate.slice(0, 4));
  const curMonth = Number(refDate.slice(5, 7));

  const prefMatch = String(preferredDate || '').match(/^(\d{4})-(\d{2})-\d{2}$/);
  const prefYear = prefMatch ? Number(prefMatch[1]) : 0;
  const prefMonth = prefMatch ? Number(prefMatch[2]) : 0;

  const matching = list
    .filter((item) => {
      if (normalizeStaffKey(item.staffName) !== key) return false;
      const y = Number(item.year);
      const m = Number(item.month);
      const matchesCurrent = y === curYear && m === curMonth;
      const matchesPreferred = Boolean(prefYear && prefMonth && y === prefYear && m === prefMonth);
      return matchesCurrent || matchesPreferred;
    })
    .sort((a, b) =>
      String(b.updatedAt || b.createdAt || b.date || '').localeCompare(
        String(a.updatedAt || a.createdAt || a.date || '')
      )
    );

  return matching[0] || null;
}

