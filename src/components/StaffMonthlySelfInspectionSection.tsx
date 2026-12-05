import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  ClipboardList,
  Download,
  Eye,
  MessageSquare,
  Printer,
  RotateCcw,
  Save,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type {
  Employee,
  OrgInfo,
  StaffSelfInspection,
  StaffSelfInspectionScore,
  TeacherSelfEval89,
  UserSession,
} from '../types';
import { apiDelete, apiPost } from '../utils/api';
import { exportObjectsToExcel } from '../utils/export';
import {
  KH_MONTHS,
  getKhmerFormattedDates,
  getParentOrgWithDistrict,
  getTodayYMDLocal,
  toKhmerNum,
} from '../utils/khmer';
import {
  STAFF_SELF_INSPECTION_ITEMS,
  STAFF_SELF_INSPECTION_MAX_SCORE,
  computeRatingLevel,
} from '../utils/staffSelfInspection';
import { TeacherSelfEval89Section } from './TeacherSelfEval89Section';
import { useUi } from './UiFeedback';

export interface SafeStaffRosterItem {
  id: string;
  nameKh: string;
  gender?: string;
  duty?: string;
  subject?: string;
  homeroomClass?: string;
}

interface StaffMonthlySelfInspectionSectionProps {
  user: UserSession;
  orgInfo: OrgInfo;
  records: StaffSelfInspection[];
  records89?: TeacherSelfEval89[];
  staffRoster?: SafeStaffRosterItem[] | Employee[];
  onReload: () => void;
  onGoToRequests?: () => void;
}

function normalizeNameKey(val?: string | null): string {
  return String(val || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

function buildDefaultScoreRecord(): Record<number, { score: 0 | 1 | 2; note: string }> {
  const m: Record<number, { score: 0 | 1 | 2; note: string }> = {};
  STAFF_SELF_INSPECTION_ITEMS.forEach((it) => {
    m[it.index] = { score: 2, note: '' };
  });
  return m;
}

function ratingBadgeClass(rating: string): string {
  if (rating === 'ល្អប្រសើរ') {
    return 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700';
  }
  if (rating === 'ល្អ') {
    return 'bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border-blue-300 dark:border-blue-700';
  }
  if (rating === 'មធ្យម') {
    return 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-700';
  }
  return 'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border-rose-300 dark:border-rose-700';
}

export const StaffMonthlySelfInspectionSection: React.FC<
  StaffMonthlySelfInspectionSectionProps
> = ({
  user,
  orgInfo,
  records,
  records89 = [],
  staffRoster = [],
  onReload,
  onGoToRequests,
}) => {
  const { notify, confirmAction } = useUi();
  const [evalMode, setEvalMode] = useState<'89' | '10'>('89');
  const isPrivileged = Boolean(user.isAdmin || user.canTechInspect || user.canInspect);
  const userNameKey = useMemo(() => normalizeNameKey(user.nameKh), [user.nameKh]);
  const parentOrgLine = useMemo(() => getParentOrgWithDistrict(orgInfo), [orgInfo]);

  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());
  const [fillDate, setFillDate] = useState<string>(getTodayYMDLocal);
  const [editingId, setEditingId] = useState<string>('');
  const [scoreMap, setScoreMap] = useState<
    Record<number, { score: 0 | 1 | 2; note: string }>
  >(buildDefaultScoreRecord);
  const [strengths, setStrengths] = useState('');
  const [challenges, setChallenges] = useState('');
  const [improvementPlan, setImprovementPlan] = useState('');
  const [saving, setSaving] = useState(false);

  // Admin/Inspector tracking view state
  const [adminSubTab, setAdminSubTab] = useState<'form' | 'submitted' | 'missing'>(
    isPrivileged && userNameKey === 'admin' ? 'submitted' : 'form'
  );
  const [rosterSearch, setRosterSearch] = useState('');
  const [inspectingRecord, setInspectingRecord] = useState<StaffSelfInspection | null>(null);
  const [ackNoteDraft, setAckNoteDraft] = useState('');
  const [acknowledging, setAcknowledging] = useState(false);
  const [showPrintModal, setShowPrintModal] = useState<StaffSelfInspection | null>(null);
  const printRef = useRef<HTMLDivElement>(null);

  const ownRecordForMonth = useMemo(
    () =>
      records.find(
        (r) =>
          normalizeNameKey(r.staffName) === userNameKey &&
          Number(r.month) === selectedMonth &&
          Number(r.year) === selectedYear
      ) || null,
    [records, userNameKey, selectedMonth, selectedYear]
  );

  // Hydrate own form whenever selectedMonth / selectedYear / ownRecordForMonth changes
  useEffect(() => {
    if (ownRecordForMonth) {
      setEditingId(ownRecordForMonth.id);
      setFillDate(ownRecordForMonth.date || getTodayYMDLocal());
      const nextMap = buildDefaultScoreRecord();
      (ownRecordForMonth.scores || []).forEach((s) => {
        if (nextMap[s.index] && (s.score === 0 || s.score === 1 || s.score === 2)) {
          nextMap[s.index] = { score: s.score, note: s.note || '' };
        }
      });
      setScoreMap(nextMap);
      setStrengths(ownRecordForMonth.strengths || '');
      setChallenges(ownRecordForMonth.challenges || '');
      setImprovementPlan(ownRecordForMonth.improvementPlan || '');
    } else {
      setEditingId('');
      setFillDate(getTodayYMDLocal());
      setScoreMap(buildDefaultScoreRecord());
      setStrengths('');
      setChallenges('');
      setImprovementPlan('');
    }
  }, [ownRecordForMonth, selectedMonth, selectedYear]);

  const liveTotalScore = useMemo(
    () => Object.values(scoreMap).reduce((sum, item) => sum + Number(item.score || 0), 0),
    [scoreMap]
  );
  const liveRatingLevel = useMemo(() => computeRatingLevel(liveTotalScore), [liveTotalScore]);

  const handleSaveSelfInspection = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const scores: StaffSelfInspectionScore[] = STAFF_SELF_INSPECTION_ITEMS.map((it) => {
        const cur = scoreMap[it.index] || { score: 2 as const, note: '' };
        return {
          index: it.index,
          score: cur.score,
          note: cur.note.trim(),
        };
      });
      const res = await apiPost<{
        success: boolean;
        message?: string;
        record?: StaffSelfInspection;
      }>('/api/tech-inspect/staff-self-inspections', {
        id: editingId || undefined,
        month: selectedMonth,
        year: selectedYear,
        date: fillDate,
        scores,
        strengths: strengths.trim(),
        challenges: challenges.trim(),
        improvementPlan: improvementPlan.trim(),
      });
      if (res?.success) {
        notify(res.message || 'បានរក្សាទុកប័ណ្ណស្វ័យវាយតម្លៃការងារគ្រូបង្រៀនជោគជ័យ!', 'success');
        onReload();
      } else {
        notify(res?.message || 'មិនអាចរក្សាទុកប័ណ្ណស្វ័យវាយតម្លៃបានទេ!', 'error');
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'មានបញ្ហាក្នុងការរក្សាទុក!', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRecord = async (rec: StaffSelfInspection) => {
    if (!(await confirmAction('តើអ្នកពិតជាចង់លុបប័ណ្ណស្វ័យវាយតម្លៃនេះមែនទេ?'))) return;
    try {
      const res = await apiDelete<{ success: boolean; message?: string }>(
        `/api/tech-inspect/staff-self-inspections/${rec.id}`
      );
      if (res?.success) {
        notify(res.message || 'បានលុបប័ណ្ណស្វ័យវាយតម្លៃ!', 'info');
        if (inspectingRecord?.id === rec.id) setInspectingRecord(null);
        onReload();
      } else {
        notify(res?.message || 'មិនអាចលុបប័ណ្ណបានទេ!', 'error');
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'មានបញ្ហាក្នុងការលុប!', 'error');
    }
  };

  const handleAcknowledge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inspectingRecord) return;
    setAcknowledging(true);
    try {
      const res = await apiPost<{
        success: boolean;
        message?: string;
        record?: StaffSelfInspection;
      }>(`/api/tech-inspect/staff-self-inspections/${inspectingRecord.id}/acknowledge`, {
        reviewNote: ackNoteDraft.trim(),
      });
      if (res?.success && res.record) {
        notify(res.message || 'បានផ្ដល់មតិទទួលស្គាល់ជោគជ័យ!', 'success');
        setInspectingRecord(res.record);
        onReload();
      } else {
        notify(res?.message || 'មិនអាចផ្ដល់មតិទទួលស្គាល់បានទេ!', 'error');
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'មានបញ្ហាក្នុងការផ្ដល់មតិទទួលស្គាល់!', 'error');
    } finally {
      setAcknowledging(false);
    }
  };

  const buildPreviewObjectForSelf = (): StaffSelfInspection => ({
    id: editingId || 'PREVIEW',
    staffName: user.nameKh,
    gender: user.gender || '',
    duty: user.duty || 'បុគ្គលិក/គ្រូបង្រៀន',
    subject: staffRoster.find((s) => normalizeNameKey(s.nameKh) === userNameKey)?.subject || '',
    month: selectedMonth,
    year: selectedYear,
    date: fillDate,
    scores: STAFF_SELF_INSPECTION_ITEMS.map((it) => ({
      index: it.index,
      score: scoreMap[it.index]?.score ?? 2,
      note: scoreMap[it.index]?.note || '',
    })),
    totalScore: liveTotalScore,
    maxScore: STAFF_SELF_INSPECTION_MAX_SCORE,
    ratingLevel: liveRatingLevel,
    strengths,
    challenges,
    improvementPlan,
    acknowledged: ownRecordForMonth?.acknowledged || false,
    reviewNote: ownRecordForMonth?.reviewNote || '',
    reviewedBy: ownRecordForMonth?.reviewedBy || '',
    reviewedAt: ownRecordForMonth?.reviewedAt || '',
    createdAt: ownRecordForMonth?.createdAt || '',
    updatedAt: ownRecordForMonth?.updatedAt || '',
  });

  const exportSingleRecordExcel = (rec: StaffSelfInspection) => {
    const rows: Record<string, string | number>[] = STAFF_SELF_INSPECTION_ITEMS.map((it) => {
      const sc = (rec.scores || []).find((s) => s.index === it.index);
      const val = sc?.score ?? 0;
      return {
        'ល.រ': it.khNo,
        ផ្នែក: it.category,
        សូចនាករ: it.title,
        'ពិន្ទុ (០-២)': val,
        អធិប្បាយ: sc?.note || '',
      };
    });
    rows.push({
      'ល.រ': '',
      ផ្នែក: 'សរុប',
      សូចនាករ: `កម្រិត៖ ${rec.ratingLevel}`,
      'ពិន្ទុ (០-២)': rec.totalScore,
      អធិប្បាយ: `/${rec.maxScore} ពិន្ទុ · ចំណុចខ្លាំង៖ ${rec.strengths || '—'} · បញ្ហាប្រឈម៖ ${
        rec.challenges || '—'
      } · ផែនការកែលម្អ៖ ${rec.improvementPlan || '—'}`,
    });
    exportObjectsToExcel(
      rows,
      'TeacherSelfEvaluation',
      `ស្វ័យវាយតម្លៃការងារគ្រូបង្រៀន_${rec.staffName}_ខែ${rec.month}_${rec.year}.xlsx`
    );
  };

  // Monthly submissions & missing roster for Privileged view
  const monthRecords = useMemo(
    () =>
      records
        .filter((r) => Number(r.month) === selectedMonth && Number(r.year) === selectedYear)
        .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''))),
    [records, selectedMonth, selectedYear]
  );

  const submittedNameKeys = useMemo(
    () => new Set(monthRecords.map((r) => normalizeNameKey(r.staffName))),
    [monthRecords]
  );

  const activeRoster = useMemo(
    () =>
      (staffRoster || []).filter(
        (e) =>
          Boolean(e?.nameKh) &&
          normalizeNameKey(e.nameKh) !== 'admin' &&
          !('isDenied' in e && (e as Employee).isDenied)
      ),
    [staffRoster]
  );

  const missingStaff = useMemo(
    () => activeRoster.filter((e) => !submittedNameKeys.has(normalizeNameKey(e.nameKh))),
    [activeRoster, submittedNameKeys]
  );

  const filteredSubmitted = useMemo(() => {
    const q = rosterSearch.trim().toLowerCase();
    if (!q) return monthRecords;
    return monthRecords.filter((r) =>
      [r.staffName, r.duty, r.subject, r.ratingLevel].join(' ').toLowerCase().includes(q)
    );
  }, [monthRecords, rosterSearch]);

  const filteredMissing = useMemo(() => {
    const q = rosterSearch.trim().toLowerCase();
    if (!q) return missingStaff;
    return missingStaff.filter((e) =>
      [e.nameKh, e.duty, e.subject].join(' ').toLowerCase().includes(q)
    );
  }, [missingStaff, rosterSearch]);

  const exportMonthlySummaryExcel = () => {
    const rows = [
      ...monthRecords.map((r, idx) => ({
        'ល.រ': idx + 1,
        ឈ្មោះបុគ្គលិក: r.staffName,
        តួនាទី: r.duty || '',
        មុខវិជ្ជា: r.subject || '',
        ស្ថានភាព: 'បានដាក់ស្នើ',
        ពិន្ទុ: `${r.totalScore}/${r.maxScore}`,
        កម្រិតវាយតម្លៃ: r.ratingLevel,
        កាលបរិច្ឆេទ: r.date,
        ចំណុចខ្លាំង: r.strengths || '',
        បញ្ហាប្រឈម: r.challenges || '',
        ផែនការកែលម្អ: r.improvementPlan || '',
        មតិទទួលស្គាល់: r.acknowledged
          ? `${r.reviewedBy || 'Admin'}: ${r.reviewNote || 'ទទួលស្គាល់'}`
          : 'មិនទាន់ទទួលស្គាល់',
      })),
      ...missingStaff.map((e, idx) => ({
        'ល.រ': monthRecords.length + idx + 1,
        ឈ្មោះបុគ្គលិក: e.nameKh,
        តួនាទី: e.duty || '',
        មុខវិជ្ជា: e.subject || '',
        ស្ថានភាព: 'មិនទាន់ដាក់ស្នើ',
        ពិន្ទុ: '—',
        កម្រិតវាយតម្លៃ: '—',
        កាលបរិច្ឆេទ: '—',
        ចំណុចខ្លាំង: '',
        បញ្ហាប្រឈម: '',
        ផែនការកែលម្អ: '',
        មតិទទួលស្គាល់: '',
      })),
    ];
    exportObjectsToExcel(
      rows,
      'TeacherSelfEvalRoster',
      `តាមដានស្វ័យវាយតម្លៃការងារគ្រូបង្រៀន_${selectedMonth}_${selectedYear}.xlsx`
    );
  };

  const ownHistoryRecords = useMemo(
    () =>
      records
        .filter((r) => normalizeNameKey(r.staffName) === userNameKey)
        .sort(
          (a, b) =>
            Number(b.year) * 100 + Number(b.month) - (Number(a.year) * 100 + Number(a.month))
        ),
    [records, userNameKey]
  );

  return (
    <div className="space-y-4">
      {/* Mode Switcher: 89-Indicator Self-Evaluation vs 10-Indicator Monthly Evaluation */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-2 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setEvalMode('89')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold transition-colors ${
            evalMode === '89'
              ? 'bg-teal-700 text-white shadow-xs'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
          }`}
        >
          <ClipboardList className="w-4 h-4 shrink-0" />
          <span>១. ស្វ័យវាយតម្លៃតាមសូចនាករទាំង ៨៩ ({toKhmerNum(records89.length)})</span>
        </button>
        <button
          type="button"
          onClick={() => setEvalMode('10')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold transition-colors ${
            evalMode === '10'
              ? 'bg-teal-700 text-white shadow-xs'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
          }`}
        >
          <Award className="w-4 h-4 shrink-0" />
          <span>
            ២. ស្វ័យវាយតម្លៃការងារគ្រូបង្រៀន — ១០ សូចនាករ / ២០ ពិន្ទុ ({toKhmerNum(records.length)})
          </span>
        </button>
      </div>

      {evalMode === '89' ? (
        <TeacherSelfEval89Section
          user={user}
          orgInfo={orgInfo}
          records={records89}
          staffRoster={staffRoster}
          onReload={onReload}
          onGoToRequests={onGoToRequests}
        />
      ) : (
        <>
      {/* Month / Year Bar & Role Switcher */}
      <div className="bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm md:text-base font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Award className="w-5 h-5 text-teal-600 dark:text-teal-400 shrink-0" />
              <span>ស្វ័យវាយតម្លៃការងារគ្រូបង្រៀន (១០ សូចនាករ / ២០ ពិន្ទុ)</span>
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              គ្រូបង្រៀន និងបុគ្គលិកទាំងអស់វាយតម្លៃការអនុវត្តការងារប្រចាំខែដោយខ្លួនឯង រួមទាំងចំណុចខ្លាំង បញ្ហាប្រឈម និងផែនការកែលម្អ។
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(Number(e.target.value))}
              className="px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 font-semibold"
            >
              {KH_MONTHS.map((mName, idx) => (
                <option key={mName} value={idx + 1}>
                  ខែ{mName}
                </option>
              ))}
            </select>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 font-semibold tabular-nums"
            >
              {[now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].map((y) => (
                <option key={y} value={y}>
                  ឆ្នាំ {toKhmerNum(y)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {isPrivileged && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-700">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setAdminSubTab('form')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold ${
                  adminSubTab === 'form'
                    ? 'bg-teal-700 text-white'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                }`}
              >
                <ClipboardList className="w-3.5 h-3.5" />
                <span>ប័ណ្ណផ្ទាល់ខ្លួនរបស់ខ្ញុំ</span>
              </button>
              <button
                type="button"
                onClick={() => setAdminSubTab('submitted')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold ${
                  adminSubTab === 'submitted'
                    ? 'bg-teal-700 text-white'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>បានដាក់ស្នើ ({toKhmerNum(monthRecords.length)})</span>
              </button>
              <button
                type="button"
                onClick={() => setAdminSubTab('missing')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold ${
                  adminSubTab === 'missing'
                    ? 'bg-amber-600 text-white'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>មិនទាន់ដាក់ស្នើ ({toKhmerNum(missingStaff.length)})</span>
              </button>
            </div>

            {adminSubTab !== 'form' && (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={rosterSearch}
                  onChange={(e) => setRosterSearch(e.target.value)}
                  placeholder="ស្វែងរកឈ្មោះបុគ្គលិក..."
                  className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs w-44"
                />
                <button
                  type="button"
                  onClick={exportMonthlySummaryExcel}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>ទាញចេញបញ្ជី Excel</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* VIEW 1: SELF-INSPECTION FORM (ALL STAFF) */}
      {(!isPrivileged || adminSubTab === 'form') && (
        <form onSubmit={handleSaveSelfInspection} className="space-y-4">
          {/* Summary Banner */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <div>
                <span className="text-slate-500 dark:text-slate-400">បុគ្គលិក៖ </span>
                <strong className="text-slate-900 dark:text-slate-100">{user.nameKh}</strong>
              </div>
              <div>
                <label className="text-slate-500 dark:text-slate-400 mr-1.5">កាលបរិច្ឆេទ៖</label>
                <input
                  type="date"
                  value={fillDate}
                  onChange={(e) => setFillDate(e.target.value)}
                  className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 font-mono-num"
                  required
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-extrabold tabular-nums">
                ពិន្ទុសរុប៖ {toKhmerNum(liveTotalScore)} / ២០ ពិន្ទុ
              </div>
              <div
                className={`px-3 py-1.5 rounded-xl border text-xs font-extrabold ${ratingBadgeClass(
                  liveRatingLevel
                )}`}
              >
                កម្រិត៖ {liveRatingLevel}
              </div>
              <button
                type="button"
                onClick={() => setShowPrintModal(buildPreviewObjectForSelf())}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-bold"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>ទម្រង់ A4</span>
              </button>
              <button
                type="button"
                onClick={() => exportSingleRecordExcel(buildPreviewObjectForSelf())}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Excel</span>
              </button>
            </div>
          </div>

          {ownRecordForMonth?.acknowledged && (
            <div className="rounded-2xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 p-3.5 text-xs text-emerald-900 dark:text-emerald-200 flex items-start gap-2">
              <MessageSquare className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <div className="font-extrabold">
                  បានទទួលស្គាល់ដោយ {ownRecordForMonth.reviewedBy || 'គណៈអធិការកិច្ច'} (
                  {ownRecordForMonth.reviewedAt || '—'})
                </div>
                {ownRecordForMonth.reviewNote && (
                  <div className="mt-0.5">មតិទទួលស្គាល់៖ {ownRecordForMonth.reviewNote}</div>
                )}
              </div>
            </div>
          )}

          {/* 10 Indicators Table */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100">
                    <th className="py-2.5 px-3 text-center w-12">ល.រ</th>
                    <th className="py-2.5 px-3 text-left min-w-[260px]">សូចនាករស្វ័យវាយតម្លៃ</th>
                    <th className="py-2.5 px-3 text-center whitespace-nowrap w-56">
                      ដាក់ពិន្ទុ (០ - ២)
                    </th>
                    <th className="py-2.5 px-3 text-left min-w-[180px]">ភ័ស្តុតាង / កំណត់សម្គាល់</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {STAFF_SELF_INSPECTION_ITEMS.map((item) => {
                    const cur = scoreMap[item.index] || { score: 2 as const, note: '' };
                    return (
                      <tr
                        key={item.index}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 align-top"
                      >
                        <td className="py-3 px-3 text-center font-bold text-slate-700 dark:text-slate-300">
                          {item.khNo}
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-bold text-slate-900 dark:text-slate-100">
                            {item.title}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            {item.category} · {item.description}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center justify-center gap-1.5">
                            {[
                              { val: 2 as const, label: '២ (ល្អ)', active: 'bg-emerald-600 text-white border-emerald-600' },
                              { val: 1 as const, label: '១ (មធ្យម)', active: 'bg-amber-500 text-white border-amber-500' },
                              { val: 0 as const, label: '០ (កែលម្អ)', active: 'bg-rose-600 text-white border-rose-600' },
                            ].map((opt) => (
                              <button
                                key={opt.val}
                                type="button"
                                onClick={() =>
                                  setScoreMap((prev) => ({
                                    ...prev,
                                    [item.index]: { ...cur, score: opt.val },
                                  }))
                                }
                                className={`px-2 py-1 rounded-lg border text-[11px] font-bold whitespace-nowrap transition-colors ${
                                  cur.score === opt.val
                                    ? opt.active
                                    : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300'
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <input
                            type="text"
                            value={cur.note}
                            onChange={(e) =>
                              setScoreMap((prev) => ({
                                ...prev,
                                [item.index]: { ...cur, note: e.target.value },
                              }))
                            }
                            placeholder="កំណត់សម្គាល់..."
                            className="w-full px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Strengths, Challenges, Improvement Plan */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-1.5">
              <label className="block font-extrabold text-emerald-800 dark:text-emerald-300">
                ១. ចំណុចខ្លាំងប្រចាំខែ
              </label>
              <textarea
                rows={4}
                value={strengths}
                onChange={(e) => setStrengths(e.target.value)}
                placeholder="សរសេរចំណុចខ្លាំងដែលសម្រេចបាន..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-1.5">
              <label className="block font-extrabold text-amber-800 dark:text-amber-300">
                ២. បញ្ហាប្រឈម / ចំណុចខ្វះខាត
              </label>
              <textarea
                rows={4}
                value={challenges}
                onChange={(e) => setChallenges(e.target.value)}
                placeholder="សរសេរបញ្ហាប្រឈមដែលជួបប្រទះ..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-1.5">
              <label className="block font-extrabold text-blue-800 dark:text-blue-300">
                ៣. ផែនការកែលម្អបន្ទាប់
              </label>
              <textarea
                rows={4}
                value={improvementPlan}
                onChange={(e) => setImprovementPlan(e.target.value)}
                placeholder="សរសេរវិធានការកែលម្អសម្រាប់ខែបន្ទាប់..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setScoreMap(buildDefaultScoreRecord());
                setStrengths('');
                setChallenges('');
                setImprovementPlan('');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-bold"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>កំណត់លំនាំដើម</span>
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-xs font-extrabold shadow-xs"
            >
              <Save className="w-4 h-4" />
              <span>
                {saving
                  ? 'កំពុងរក្សាទុក...'
                  : ownRecordForMonth
                  ? 'ធ្វើបច្ចុប្បន្នភាពស្វ័យវាយតម្លៃការងារគ្រូបង្រៀន'
                  : 'ដាក់ស្នើស្វ័យវាយតម្លៃការងារគ្រូបង្រៀន'}
              </span>
            </button>
          </div>

          {/* Own History List */}
          {ownHistoryRecords.length > 0 && (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-2.5">
              <div className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                ប្រវត្តិស្វ័យវាយតម្លៃការងារគ្រូបង្រៀនរបស់ខ្ញុំ ({toKhmerNum(ownHistoryRecords.length)})
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {ownHistoryRecords.map((rec) => (
                  <div
                    key={rec.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="font-bold text-slate-900 dark:text-slate-100">
                        ខែ{KH_MONTHS[(Number(rec.month) || 1) - 1]} ឆ្នាំ{toKhmerNum(rec.year)} ·{' '}
                        <span className="text-teal-700 dark:text-teal-400">
                          {toKhmerNum(rec.totalScore)}/{toKhmerNum(rec.maxScore)} ពិន្ទុ ({rec.ratingLevel})
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {rec.acknowledged
                          ? `✅ ទទួលស្គាល់ដោយ ${rec.reviewedBy || 'Admin'}`
                          : '⏳ រង់ចាំការទទួលស្គាល់'}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedMonth(rec.month);
                          setSelectedYear(rec.year);
                        }}
                        className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 font-bold"
                      >
                        មើល
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowPrintModal(rec)}
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700"
                        title="ទម្រង់ A4"
                      >
                        <Printer className="w-3.5 h-3.5" />
                      </button>
                      {!rec.acknowledged && (
                        <button
                          type="button"
                          onClick={() => handleDeleteRecord(rec)}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                          title="លុប"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </form>
      )}

      {/* VIEW 2: PRIVILEGED SUBMITTED STAFF LIST */}
      {isPrivileged && adminSubTab === 'submitted' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          {filteredSubmitted.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
              មិនទាន់មានបុគ្គលិកដាក់ស្នើស្វ័យវាយតម្លៃការងារគ្រូបង្រៀនសម្រាប់ខែ{KH_MONTHS[selectedMonth - 1]} ឆ្នាំ
              {toKhmerNum(selectedYear)} នៅឡើយទេ។
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
                    <th className="py-2.5 px-3 text-center w-10">ល.រ</th>
                    <th className="py-2.5 px-3 text-left">បុគ្គលិក / គ្រូបង្រៀន</th>
                    <th className="py-2.5 px-3 text-left">តួនាទី / មុខវិជ្ជា</th>
                    <th className="py-2.5 px-3 text-center">ពិន្ទុ</th>
                    <th className="py-2.5 px-3 text-center">កម្រិត</th>
                    <th className="py-2.5 px-3 text-center">កាលបរិច្ឆេទ</th>
                    <th className="py-2.5 px-3 text-left">ស្ថានភាពទទួលស្គាល់</th>
                    <th className="py-2.5 px-3 text-center">សកម្មភាព</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredSubmitted.map((rec, idx) => (
                    <tr key={rec.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-3 text-center tabular-nums">
                        {toKhmerNum(idx + 1)}
                      </td>
                      <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-slate-100">
                        {rec.staffName}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400">
                        {[rec.duty, rec.subject].filter(Boolean).join(' · ') || '—'}
                      </td>
                      <td className="py-2.5 px-3 text-center font-extrabold tabular-nums">
                        {toKhmerNum(rec.totalScore)}/{toKhmerNum(rec.maxScore)}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-lg border text-[11px] font-bold ${ratingBadgeClass(
                            rec.ratingLevel
                          )}`}
                        >
                          {rec.ratingLevel}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono-num">{rec.date}</td>
                      <td className="py-2.5 px-3">
                        {rec.acknowledged ? (
                          <div className="text-emerald-700 dark:text-emerald-400 font-semibold">
                            ✅ ទទួលស្គាល់ ({rec.reviewedBy || 'Admin'})
                            {rec.reviewNote && (
                              <div className="text-[11px] text-slate-500 line-clamp-1">
                                {rec.reviewNote}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-amber-700 dark:text-amber-400 font-semibold">
                            ⏳ រង់ចាំមតិទទួលស្គាល់
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setInspectingRecord(rec);
                              setAckNoteDraft(rec.reviewNote || 'បានពិនិត្យ និងទទួលស្គាល់');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-[11px] font-bold whitespace-nowrap"
                          >
                            <Eye className="w-3 h-3" />
                            <span>ពិនិត្យ / ទទួលស្គាល់</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowPrintModal(rec)}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700"
                            title="ទម្រង់ A4"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* VIEW 3: PRIVILEGED MISSING STAFF LIST */}
      {isPrivileged && adminSubTab === 'missing' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          {filteredMissing.length === 0 ? (
            <div className="p-8 text-center text-xs text-emerald-700 dark:text-emerald-400 font-bold">
              🎉 បុគ្គលិកទាំងអស់បានដាក់ស្នើស្វ័យវាយតម្លៃការងារគ្រូបង្រៀនប្រចាំខែ{KH_MONTHS[selectedMonth - 1]}{' '}
              ឆ្នាំ{toKhmerNum(selectedYear)} រួចរាល់អស់ហើយ!
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-amber-50 dark:bg-amber-950/30 border-b border-amber-200 dark:border-amber-900">
                    <th className="py-2.5 px-3 text-center w-10">ល.រ</th>
                    <th className="py-2.5 px-3 text-left">គោត្តនាម-នាម</th>
                    <th className="py-2.5 px-3 text-left">តួនាទី</th>
                    <th className="py-2.5 px-3 text-left">មុខវិជ្ជា / បន្ទុក</th>
                    <th className="py-2.5 px-3 text-center">ស្ថានភាព</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredMissing.map((emp, idx) => (
                    <tr key={emp.id || emp.nameKh}>
                      <td className="py-2 px-3 text-center tabular-nums">{toKhmerNum(idx + 1)}</td>
                      <td className="py-2 px-3 font-bold text-slate-900 dark:text-slate-100">
                        {emp.nameKh}
                      </td>
                      <td className="py-2 px-3 text-slate-600 dark:text-slate-400">
                        {emp.duty || '—'}
                      </td>
                      <td className="py-2 px-3 text-slate-600 dark:text-slate-400">
                        {[emp.subject, emp.homeroomClass ? `បន្ទុក ${emp.homeroomClass}` : '']
                          .filter(Boolean)
                          .join(' · ') || '—'}
                      </td>
                      <td className="py-2 px-3 text-center">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[11px] font-bold">
                          <Users className="w-3 h-3" /> មិនទាន់ដាក់ស្នើ
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* REVIEW / ACKNOWLEDGE DETAIL MODAL */}
      {inspectingRecord && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden text-xs">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/70">
              <div>
                <h4 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                  ប័ណ្ណស្វ័យវាយតម្លៃការងារគ្រូបង្រៀន — {inspectingRecord.staffName}
                </h4>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  ខែ{KH_MONTHS[(Number(inspectingRecord.month) || 1) - 1]} ឆ្នាំ
                  {toKhmerNum(inspectingRecord.year)} · ពិន្ទុ{' '}
                  <strong>
                    {toKhmerNum(inspectingRecord.totalScore)}/{toKhmerNum(inspectingRecord.maxScore)}
                  </strong>{' '}
                  ({inspectingRecord.ratingLevel})
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => exportSingleRecordExcel(inspectingRecord)}
                  className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold"
                >
                  Excel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = inspectingRecord;
                    setInspectingRecord(null);
                    setShowPrintModal(target);
                  }}
                  className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-600 font-bold"
                >
                  A4
                </button>
                <button
                  type="button"
                  onClick={() => setInspectingRecord(null)}
                  className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              <table className="w-full text-xs border-collapse border border-slate-200 dark:border-slate-700">
                <thead>
                  <tr className="bg-slate-100 dark:bg-slate-800">
                    <th className="border border-slate-200 dark:border-slate-700 p-2 w-10">ល.រ</th>
                    <th className="border border-slate-200 dark:border-slate-700 p-2 text-left">
                      សូចនាករ
                    </th>
                    <th className="border border-slate-200 dark:border-slate-700 p-2 w-20">ពិន្ទុ</th>
                    <th className="border border-slate-200 dark:border-slate-700 p-2 text-left">
                      កំណត់សម្គាល់
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {STAFF_SELF_INSPECTION_ITEMS.map((it) => {
                    const sc = (inspectingRecord.scores || []).find((s) => s.index === it.index);
                    return (
                      <tr key={it.index}>
                        <td className="border border-slate-200 dark:border-slate-700 p-2 text-center font-bold">
                          {it.khNo}
                        </td>
                        <td className="border border-slate-200 dark:border-slate-700 p-2">
                          {it.title}
                        </td>
                        <td className="border border-slate-200 dark:border-slate-700 p-2 text-center font-extrabold">
                          {toKhmerNum(sc?.score ?? 0)} / ២
                        </td>
                        <td className="border border-slate-200 dark:border-slate-700 p-2 text-slate-600 dark:text-slate-300">
                          {sc?.note || '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 p-3">
                  <div className="font-bold text-emerald-800 dark:text-emerald-300 mb-1">
                    ចំណុចខ្លាំង
                  </div>
                  <div className="whitespace-pre-wrap">{inspectingRecord.strengths || '—'}</div>
                </div>
                <div className="rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-3">
                  <div className="font-bold text-amber-800 dark:text-amber-300 mb-1">
                    បញ្ហាប្រឈម
                  </div>
                  <div className="whitespace-pre-wrap">{inspectingRecord.challenges || '—'}</div>
                </div>
                <div className="rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 p-3">
                  <div className="font-bold text-blue-800 dark:text-blue-300 mb-1">
                    ផែនការកែលម្អ
                  </div>
                  <div className="whitespace-pre-wrap">
                    {inspectingRecord.improvementPlan || '—'}
                  </div>
                </div>
              </div>

              {isPrivileged && (
                <form
                  onSubmit={handleAcknowledge}
                  className="rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50/50 dark:bg-teal-950/30 p-3.5 space-y-2"
                >
                  <label className="block font-extrabold text-teal-900 dark:text-teal-200">
                    មតិទទួលស្គាល់ពីគណៈគ្រប់គ្រង / គណៈអធិការកិច្ច
                  </label>
                  <textarea
                    rows={2}
                    value={ackNoteDraft}
                    onChange={(e) => setAckNoteDraft(e.target.value)}
                    placeholder="សរសេរមតិទទួលស្គាល់ ឬអនុសាសន៍..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => handleDeleteRecord(inspectingRecord)}
                      className="px-3 py-1.5 rounded-xl text-rose-600 hover:bg-rose-50 font-bold"
                    >
                      លុបប័ណ្ណ
                    </button>
                    <button
                      type="submit"
                      disabled={acknowledging}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white font-bold"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>
                        {acknowledging ? 'កំពុងរក្សាទុក...' : 'រក្សាទុកមតិទទួលស្គាល់'}
                      </span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}

      {/* A4 PRINT MODAL */}
      {showPrintModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 flex items-center justify-center p-3 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[94vh] flex flex-col overflow-hidden text-slate-900">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 bg-slate-50 print:hidden">
              <div className="text-xs font-extrabold">
                ទម្រង់បោះពុម្ព A4 — ប័ណ្ណស្វ័យវាយតម្លៃការងារគ្រូបង្រៀន
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>បោះពុម្ព / Save PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowPrintModal(null)}
                  className="p-1.5 rounded-lg hover:bg-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div ref={printRef} className="print-target p-6 md:p-8 overflow-y-auto space-y-4 text-[12px]">
              <div className="text-center font-muol text-xs space-y-0.5">
                <div>ព្រះរាជាណាចក្រកម្ពុជា</div>
                <div>ជាតិ សាសនា ព្រះមហាក្សត្រ</div>
              </div>
              <div className="text-[11.5px] font-semibold leading-relaxed">
                <div>មន្ទីរអប់រំ យុវជន និងកីឡា {orgInfo.province}</div>
                <div>{parentOrgLine}</div>
                <div>{orgInfo.orgName}</div>
              </div>
              <div className="text-center font-muol text-sm pt-1">
                ប័ណ្ណស្វ័យវាយតម្លៃការងារគ្រូបង្រៀន {KH_MONTHS[(Number(showPrintModal.month) || 1) - 1]}{' '}
                ឆ្នាំ{toKhmerNum(showPrintModal.year)}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 border border-slate-300 rounded-lg p-2.5 text-[11.5px]">
                <div>
                  គោត្តនាម-នាម៖ <strong>{showPrintModal.staffName}</strong>
                </div>
                <div>តួនាទី៖ {showPrintModal.duty || 'បុគ្គលិក/គ្រូបង្រៀន'}</div>
                <div>មុខវិជ្ជា៖ {showPrintModal.subject || '—'}</div>
                <div>
                  ពិន្ទុសរុប៖{' '}
                  <strong>
                    {toKhmerNum(showPrintModal.totalScore)}/{toKhmerNum(showPrintModal.maxScore)} (
                    {showPrintModal.ratingLevel})
                  </strong>
                </div>
              </div>

              <table className="official-table text-[11px]">
                <thead>
                  <tr>
                    <th className="w-10">ល.រ</th>
                    <th>សូចនាករស្វ័យវាយតម្លៃការងារគ្រូបង្រៀន (១០ សូចនាករ)</th>
                    <th className="w-20">ពិន្ទុ (០-២)</th>
                    <th className="w-48">ភ័ស្តុតាង / កំណត់សម្គាល់</th>
                  </tr>
                </thead>
                <tbody>
                  {STAFF_SELF_INSPECTION_ITEMS.map((it) => {
                    const sc = (showPrintModal.scores || []).find((s) => s.index === it.index);
                    return (
                      <tr key={it.index}>
                        <td className="text-center font-bold">{it.khNo}</td>
                        <td>
                          <div className="font-semibold">{it.title}</div>
                          <div className="text-[10px] text-slate-600">{it.description}</div>
                        </td>
                        <td className="text-center font-bold">{toKhmerNum(sc?.score ?? 0)}</td>
                        <td>{sc?.note || ''}</td>
                      </tr>
                    );
                  })}
                  <tr>
                    <td colSpan={2} className="text-right font-bold">
                      ពិន្ទុសរុប និងកម្រិតវាយតម្លៃ
                    </td>
                    <td className="text-center font-bold">
                      {toKhmerNum(showPrintModal.totalScore)}/{toKhmerNum(showPrintModal.maxScore)}
                    </td>
                    <td className="font-bold">{showPrintModal.ratingLevel}</td>
                  </tr>
                </tbody>
              </table>

              <div className="grid grid-cols-1 gap-2 text-[11.5px]">
                <div className="border border-slate-300 rounded p-2">
                  <strong>១. ចំណុចខ្លាំង៖</strong> {showPrintModal.strengths || '—'}
                </div>
                <div className="border border-slate-300 rounded p-2">
                  <strong>២. បញ្ហាប្រឈម៖</strong> {showPrintModal.challenges || '—'}
                </div>
                <div className="border border-slate-300 rounded p-2">
                  <strong>៣. ផែនការកែលម្អ៖</strong> {showPrintModal.improvementPlan || '—'}
                </div>
                {showPrintModal.acknowledged && (
                  <div className="border border-slate-300 rounded p-2">
                    <strong>៤. មតិទទួលស្គាល់ ({showPrintModal.reviewedBy || 'គណៈគ្រប់គ្រង'})៖</strong>{' '}
                    {showPrintModal.reviewNote || 'បានពិនិត្យ និងទទួលស្គាល់'}
                  </div>
                )}
              </div>

              <div className="flex justify-between items-start pt-3 text-[11px]">
                <div className="text-center min-w-[220px] space-y-1">
                  <div>បានឃើញ និងទទួលស្គាល់</div>
                  <div className="font-bold">គណៈគ្រប់គ្រង / គណៈអធិការកិច្ច</div>
                  <div className="h-12" />
                  <div>{showPrintModal.reviewedBy || ''}</div>
                </div>
                <div className="text-center min-w-[240px] space-y-1">
                  <div>
                    {
                      getKhmerFormattedDates(
                        showPrintModal.date || getTodayYMDLocal(),
                        orgInfo.placeShort
                      ).lunarLine
                    }
                  </div>
                  <div>
                    {
                      getKhmerFormattedDates(
                        showPrintModal.date || getTodayYMDLocal(),
                        orgInfo.placeShort
                      ).solarLine
                    }
                  </div>
                  <div className="font-bold">ហត្ថលេខាសាមីខ្លួន</div>
                  <div className="h-12" />
                  <div className="font-bold">{showPrintModal.staffName}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
        </>
      )}
    </div>
  );
};
