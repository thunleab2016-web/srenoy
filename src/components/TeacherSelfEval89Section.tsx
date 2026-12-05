import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Download,
  Eye,
  MessageSquare,
  Printer,
  RotateCcw,
  Save,
  Send,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type {
  Employee,
  InspectionEvaluation,
  InspectionIndicatorScore,
  OrgInfo,
  TeacherSelfEval89,
  UserSession,
} from '../types';
import { apiDelete, apiPost } from '../utils/api';
import { exportObjectsToExcel } from '../utils/export';
import {
  KH_MONTHS,
  getParentOrgWithDistrict,
  getTodayYMDLocal,
  toKhmerNum,
} from '../utils/khmer';
import {
  INSPECTION_GROUPS,
  INSPECTION_GROUP_SCIENCE,
  suggestInspectionGroupBySubject,
} from '../utils/inspectionGroups';
import {
  TI_89_SECTIONS,
  TI_89_TOTAL_SCORE,
  computeSelfEval89RatingLevel,
  getSectionCommentKey,
} from '../utils/inspectionTool89';
import { InspectionTool89PrintSheet } from './InspectionTool89PrintSheet';
import type { SafeStaffRosterItem } from './StaffMonthlySelfInspectionSection';
import { useUi } from './UiFeedback';

interface TeacherSelfEval89SectionProps {
  user: UserSession;
  orgInfo: OrgInfo;
  records: TeacherSelfEval89[];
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

function createDefault89Map(): Record<string, { score: 'GOOD' | 'IMPROVE'; comment: string }> {
  const m: Record<string, { score: 'GOOD' | 'IMPROVE'; comment: string }> = {};
  TI_89_SECTIONS.forEach((sec) => {
    if (sec.sec === 7 && sec.steps) {
      let runningIdx = 0;
      sec.steps.forEach((st) => {
        st.items.forEach(() => {
          m[`7-${runningIdx++}`] = { score: 'GOOD', comment: '' };
        });
      });
    } else {
      sec.items.forEach((_, idx) => {
        m[`${sec.sec}-${idx}`] = { score: 'GOOD', comment: '' };
      });
    }
  });
  return m;
}

function toPrintEvaluation(rec: TeacherSelfEval89): InspectionEvaluation {
  const recParts = [
    rec.strengths ? `ចំណុចខ្លាំង៖ ${rec.strengths}` : '',
    rec.challenges ? `បញ្ហាប្រឈម៖ ${rec.challenges}` : '',
    rec.improvementPlan ? `ផែនការកែលម្អ៖ ${rec.improvementPlan}` : '',
    rec.reviewNote ? `មតិគណៈអធិការកិច្ច៖ ${rec.reviewNote}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  return {
    id: rec.id,
    date: rec.date,
    duration: rec.duration || '៥០ នាទី',
    startTime: rec.startTime || '08:00',
    endTime: rec.endTime || '08:50',
    gradeClass: rec.gradeClass,
    totalStudents: rec.totalStudents || 0,
    femaleStudents: rec.femaleStudents || 0,
    absentStudents: rec.absentStudents || 0,
    absentFemale: rec.absentFemale || 0,
    subject: rec.subject,
    chapter: rec.chapter || '',
    lessonNum: rec.lessonNum || '',
    lessonTitle: rec.lessonTitle || '',
    teacherName: rec.staffName,
    gender: rec.gender || '',
    phone: rec.phone || '',
    teachingExperience: rec.teachingExperience || '',
    inspectorName: rec.reviewedBy || '',
    inspectGroup: rec.inspectGroup || INSPECTION_GROUP_SCIENCE,
    indicators: rec.indicators || [],
    sectionComments: rec.sectionComments || {},
    totalScore: rec.totalScore,
    maxScore: rec.maxScore || TI_89_TOTAL_SCORE,
    recommendations: recParts,
    teacherComment: rec.improvementPlan || '',
  };
}

export const TeacherSelfEval89Section: React.FC<TeacherSelfEval89SectionProps> = ({
  user,
  orgInfo,
  records,
  staffRoster = [],
  onReload,
  onGoToRequests,
}) => {
  const { notify, confirmAction } = useUi();
  const isPrivileged = Boolean(user.isAdmin || user.canTechInspect || user.canInspect);
  const userNameKey = useMemo(() => normalizeNameKey(user.nameKh), [user.nameKh]);
  const parentOrgLine = useMemo(() => getParentOrgWithDistrict(orgInfo), [orgInfo]);

  const ownRosterInfo = useMemo(
    () => staffRoster.find((s) => normalizeNameKey(s.nameKh) === userNameKey),
    [staffRoster, userNameKey]
  );

  const defaultGradeClass =
    user.assignedClasses?.[0] || user.teachingClasses?.[0] || ownRosterInfo?.homeroomClass || '';
  const defaultSubject = ownRosterInfo?.subject || '';

  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());
  const [fillDate, setFillDate] = useState<string>(getTodayYMDLocal);
  const [editingId, setEditingId] = useState<string>('');

  const [gradeClass, setGradeClass] = useState<string>(defaultGradeClass);
  const [subject, setSubject] = useState<string>(defaultSubject);
  const [inspectGroup, setInspectGroup] = useState<string>(() =>
    defaultSubject ? suggestInspectionGroupBySubject(defaultSubject) : INSPECTION_GROUP_SCIENCE
  );
  const [chapter, setChapter] = useState('');
  const [lessonNum, setLessonNum] = useState('');
  const [lessonTitle, setLessonTitle] = useState('');
  const [duration, setDuration] = useState('៥០ នាទី');
  const [startTime, setStartTime] = useState('08:00');
  const [endTime, setEndTime] = useState('08:50');
  const [totalStudents, setTotalStudents] = useState('');
  const [femaleStudents, setFemaleStudents] = useState('');
  const [absentStudents, setAbsentStudents] = useState('');
  const [absentFemale, setAbsentFemale] = useState('');
  const [teachingExperience, setTeachingExperience] = useState('');
  const [phone, setPhone] = useState(user.phone || '');

  const [scoresMap, setScoresMap] = useState(createDefault89Map);
  const [sectionComments, setSectionComments] = useState<Record<string, string>>({});
  const [collapsedSecs, setCollapsedSecs] = useState<Record<number, boolean>>({});
  const [strengths, setStrengths] = useState('');
  const [challenges, setChallenges] = useState('');
  const [improvementPlan, setImprovementPlan] = useState('');
  const [saving, setSaving] = useState(false);

  const [adminSubTab, setAdminSubTab] = useState<'form' | 'submitted' | 'missing'>(
    isPrivileged && userNameKey === 'admin' ? 'submitted' : 'form'
  );
  const [rosterSearch, setRosterSearch] = useState('');
  const [inspectingRecord, setInspectingRecord] = useState<TeacherSelfEval89 | null>(null);
  const [ackNoteDraft, setAckNoteDraft] = useState('');
  const [acknowledging, setAcknowledging] = useState(false);
  const [printRecord, setPrintRecord] = useState<TeacherSelfEval89 | null>(null);
  const printRef = useRef<HTMLDivElement>(null);

  const liveTotalScore = useMemo(
    () =>
      Object.values(scoresMap).reduce(
        (sum, entry) => sum + (entry.score === 'GOOD' ? 1 : 0),
        0
      ),
    [scoresMap]
  );
  const liveRatingLevel = useMemo(
    () => computeSelfEval89RatingLevel(liveTotalScore, TI_89_TOTAL_SCORE),
    [liveTotalScore]
  );
  const livePercent = useMemo(
    () => Math.round((liveTotalScore / TI_89_TOTAL_SCORE) * 100),
    [liveTotalScore]
  );

  const ownHistoryRecords = useMemo(
    () =>
      records
        .filter((r) => normalizeNameKey(r.staffName) === userNameKey)
        .sort((a, b) =>
          String(b.updatedAt || b.createdAt || b.date).localeCompare(
            String(a.updatedAt || a.createdAt || a.date)
          )
        ),
    [records, userNameKey]
  );

  const ownSelectedMonthRecords = useMemo(
    () =>
      ownHistoryRecords.filter(
        (r) => Number(r.month) === selectedMonth && Number(r.year) === selectedYear
      ),
    [ownHistoryRecords, selectedMonth, selectedYear]
  );

  const buildIndicatorsPayload = (): InspectionIndicatorScore[] => {
    const indicators: InspectionIndicatorScore[] = [];
    TI_89_SECTIONS.forEach((sec) => {
      if (sec.sec === 7 && sec.steps) {
        let runningIdx = 0;
        sec.steps.forEach((st) => {
          const sKey = getSectionCommentKey(7, st.stepNum);
          st.items.forEach((lbl) => {
            const idx = runningIdx++;
            const cur = scoresMap[`7-${idx}`] || { score: 'GOOD', comment: '' };
            indicators.push({
              section: 7,
              step: st.stepNum,
              index: idx,
              label: lbl,
              score: cur.score,
              comment: cur.comment || sectionComments[sKey] || '',
            });
          });
        });
      } else {
        const sKey = getSectionCommentKey(sec.sec);
        sec.items.forEach((lbl, idx) => {
          const cur = scoresMap[`${sec.sec}-${idx}`] || { score: 'GOOD', comment: '' };
          indicators.push({
            section: sec.sec,
            index: idx,
            label: lbl,
            score: cur.score,
            comment: cur.comment || sectionComments[sKey] || '',
          });
        });
      }
    });
    return indicators;
  };

  const buildPreviewRecord = (): TeacherSelfEval89 => {
    const existing = editingId ? records.find((r) => r.id === editingId) : undefined;
    return {
      id: editingId || 'PREVIEW',
      staffName: existing?.staffName || user.nameKh,
      gender: existing?.gender || user.gender || '',
      duty: existing?.duty || user.duty || 'គ្រូបង្រៀន/បុគ្គលិក',
      phone: phone || user.phone || '',
      teachingExperience,
      month: selectedMonth,
      year: selectedYear,
      date: fillDate,
      duration: duration || '៥០ នាទី',
      startTime,
      endTime,
      gradeClass: gradeClass.trim(),
      subject: subject.trim(),
      chapter: chapter.trim(),
      lessonNum: lessonNum.trim(),
      lessonTitle: lessonTitle.trim(),
      totalStudents: Number(totalStudents) || 0,
      femaleStudents: Number(femaleStudents) || 0,
      absentStudents: Number(absentStudents) || 0,
      absentFemale: Number(absentFemale) || 0,
      inspectGroup,
      indicators: buildIndicatorsPayload(),
      sectionComments,
      totalScore: liveTotalScore,
      maxScore: TI_89_TOTAL_SCORE,
      ratingLevel: liveRatingLevel,
      strengths: strengths.trim(),
      challenges: challenges.trim(),
      improvementPlan: improvementPlan.trim(),
      acknowledged: existing?.acknowledged || false,
      reviewNote: existing?.reviewNote || '',
      reviewedBy: existing?.reviewedBy || '',
      reviewedAt: existing?.reviewedAt || '',
      createdAt: existing?.createdAt || '',
      updatedAt: existing?.updatedAt || '',
    };
  };

  const resetForm = () => {
    setEditingId('');
    setFillDate(getTodayYMDLocal());
    setGradeClass(defaultGradeClass);
    setSubject(defaultSubject);
    setInspectGroup(
      defaultSubject ? suggestInspectionGroupBySubject(defaultSubject) : INSPECTION_GROUP_SCIENCE
    );
    setChapter('');
    setLessonNum('');
    setLessonTitle('');
    setDuration('៥០ នាទី');
    setStartTime('08:00');
    setEndTime('08:50');
    setTotalStudents('');
    setFemaleStudents('');
    setAbsentStudents('');
    setAbsentFemale('');
    setTeachingExperience('');
    setPhone(user.phone || '');
    setScoresMap(createDefault89Map());
    setSectionComments({});
    setStrengths('');
    setChallenges('');
    setImprovementPlan('');
  };

  const loadRecordIntoForm = (rec: TeacherSelfEval89) => {
    setEditingId(rec.id);
    setSelectedMonth(Number(rec.month) || now.getMonth() + 1);
    setSelectedYear(Number(rec.year) || now.getFullYear());
    setFillDate(rec.date || getTodayYMDLocal());
    setGradeClass(rec.gradeClass || '');
    setSubject(rec.subject || '');
    setInspectGroup(rec.inspectGroup || INSPECTION_GROUP_SCIENCE);
    setChapter(rec.chapter || '');
    setLessonNum(rec.lessonNum || '');
    setLessonTitle(rec.lessonTitle || '');
    setDuration(rec.duration || '៥០ នាទី');
    setStartTime(rec.startTime || '08:00');
    setEndTime(rec.endTime || '08:50');
    setTotalStudents(rec.totalStudents !== undefined ? String(rec.totalStudents) : '');
    setFemaleStudents(rec.femaleStudents !== undefined ? String(rec.femaleStudents) : '');
    setAbsentStudents(rec.absentStudents !== undefined ? String(rec.absentStudents) : '');
    setAbsentFemale(rec.absentFemale !== undefined ? String(rec.absentFemale) : '');
    setTeachingExperience(rec.teachingExperience || '');
    setPhone(rec.phone || user.phone || '');

    const freshMap = createDefault89Map();
    const freshComments: Record<string, string> = { ...(rec.sectionComments || {}) };
    (rec.indicators || []).forEach((ind) => {
      const k = `${ind.section}-${ind.index}`;
      if (freshMap[k]) {
        freshMap[k] = {
          score: ind.score === 'IMPROVE' ? 'IMPROVE' : 'GOOD',
          comment: ind.comment || '',
        };
      }
    });
    setScoresMap(freshMap);
    setSectionComments(freshComments);
    setStrengths(rec.strengths || '');
    setChallenges(rec.challenges || '');
    setImprovementPlan(rec.improvementPlan || '');
    setAdminSubTab('form');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gradeClass.trim() || !subject.trim()) {
      notify('សូមបញ្ចូលថ្នាក់ទី និងមុខវិជ្ជាបង្រៀនជាមុនសិន!', 'warning');
      return;
    }
    setSaving(true);
    try {
      const res = await apiPost<{
        success: boolean;
        message?: string;
        record?: TeacherSelfEval89;
      }>('/api/tech-inspect/teacher-self-eval-89', {
        id: editingId || undefined,
        month: selectedMonth,
        year: selectedYear,
        date: fillDate,
        duration: duration.trim() || '៥០ នាទី',
        startTime,
        endTime,
        gradeClass: gradeClass.trim(),
        subject: subject.trim(),
        chapter: chapter.trim(),
        lessonNum: lessonNum.trim(),
        lessonTitle: lessonTitle.trim(),
        totalStudents: Number(totalStudents) || 0,
        femaleStudents: Number(femaleStudents) || 0,
        absentStudents: Number(absentStudents) || 0,
        absentFemale: Number(absentFemale) || 0,
        teachingExperience: teachingExperience.trim(),
        phone: phone.trim(),
        inspectGroup,
        indicators: buildIndicatorsPayload(),
        sectionComments,
        strengths: strengths.trim(),
        challenges: challenges.trim(),
        improvementPlan: improvementPlan.trim(),
      });
      if (res?.success) {
        notify(
          res.message || 'បានរក្សាទុកស្វ័យវាយតម្លៃការងារគ្រូបង្រៀន (៨៩ សូចនាករ) ជោគជ័យ!',
          'success'
        );
        if (res.record?.id) setEditingId(res.record.id);
        onReload();
      } else {
        notify(res?.message || 'មិនអាចរក្សាទុកស្វ័យវាយតម្លៃ ៨៩ សូចនាករបានទេ!', 'error');
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'មានបញ្ហាក្នុងការរក្សាទុក!', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (rec: TeacherSelfEval89) => {
    if (!(await confirmAction('តើអ្នកពិតជាចង់លុបកំណត់ត្រាស្វ័យវាយតម្លៃ ៨៩ សូចនាករនេះមែនទេ?')))
      return;
    try {
      const res = await apiDelete<{ success: boolean; message?: string }>(
        `/api/tech-inspect/teacher-self-eval-89/${rec.id}`
      );
      if (res?.success) {
        notify(res.message || 'បានលុបកំណត់ត្រាស្វ័យវាយតម្លៃ!', 'info');
        if (editingId === rec.id) resetForm();
        if (inspectingRecord?.id === rec.id) setInspectingRecord(null);
        onReload();
      } else {
        notify(res?.message || 'មិនអាចលុបកំណត់ត្រាបានទេ!', 'error');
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
        record?: TeacherSelfEval89;
      }>(`/api/tech-inspect/teacher-self-eval-89/${inspectingRecord.id}/acknowledge`, {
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

  const exportSingleExcel = (rec: TeacherSelfEval89) => {
    const rows = TI_89_SECTIONS.flatMap((sec) => {
      if (sec.sec === 7 && sec.steps) {
        let runningIdx = 0;
        return sec.steps.flatMap((st) =>
          st.items.map((lbl, iIdx) => {
            const gIdx = runningIdx++;
            const m = (rec.indicators || []).find((x) => x.section === 7 && x.index === gIdx);
            const cKey = getSectionCommentKey(7, st.stepNum);
            return {
              ផ្នែក: `${sec.title} - ${st.title}`,
              សូចនាករ: `${iIdx + 1}. ${lbl}`,
              លទ្ធផល: m?.score === 'IMPROVE' ? 'កែលម្អ' : 'ល្អ',
              យោបល់: rec.sectionComments?.[cKey] || m?.comment || '',
            };
          })
        );
      }
      const cKey = getSectionCommentKey(sec.sec);
      return sec.items.map((lbl, idx) => {
        const m = (rec.indicators || []).find((x) => x.section === sec.sec && x.index === idx);
        return {
          ផ្នែក: sec.title,
          សូចនាករ: `${idx + 1}. ${lbl}`,
          លទ្ធផល: m?.score === 'IMPROVE' ? 'កែលម្អ' : 'ល្អ',
          យោបល់: rec.sectionComments?.[cKey] || m?.comment || '',
        };
      });
    });
    exportObjectsToExcel(
      rows,
      'SelfEval89',
      `ស្វ័យវាយតម្លៃ_៨៩សូចនាករ_${rec.staffName}_${rec.month}_${rec.year}.xlsx`
    );
  };

  // Privileged roster filtering for selected month/year
  const monthRecords = useMemo(
    () =>
      records
        .filter((r) => Number(r.month) === selectedMonth && Number(r.year) === selectedYear)
        .sort((a, b) =>
          String(b.updatedAt || b.createdAt || '').localeCompare(
            String(a.updatedAt || a.createdAt || '')
          )
        ),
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
      [r.staffName, r.subject, r.gradeClass, r.ratingLevel].join(' ').toLowerCase().includes(q)
    );
  }, [monthRecords, rosterSearch]);

  const filteredMissing = useMemo(() => {
    const q = rosterSearch.trim().toLowerCase();
    if (!q) return missingStaff;
    return missingStaff.filter((e) =>
      [e.nameKh, e.duty, e.subject].join(' ').toLowerCase().includes(q)
    );
  }, [missingStaff, rosterSearch]);

  const exportRosterSummaryExcel = () => {
    const rows = [
      ...monthRecords.map((r, idx) => ({
        'ល.រ': idx + 1,
        ឈ្មោះគ្រូបង្រៀន: r.staffName,
        មុខវិជ្ជា: r.subject,
        ថ្នាក់ទី: r.gradeClass,
        ស្ថានភាព: 'បានដាក់ស្នើ',
        ពិន្ទុ: `${r.totalScore}/${r.maxScore}`,
        កម្រិត: r.ratingLevel,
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
        ឈ្មោះគ្រូបង្រៀន: e.nameKh,
        មុខវិជ្ជា: e.subject || '',
        ថ្នាក់ទី: e.homeroomClass || '',
        ស្ថានភាព: 'មិនទាន់ដាក់ស្នើ',
        ពិន្ទុ: '—',
        កម្រិត: '—',
        កាលបរិច្ឆេទ: '—',
        ចំណុចខ្លាំង: '',
        បញ្ហាប្រឈម: '',
        ផែនការកែលម្អ: '',
        មតិទទួលស្គាល់: '',
      })),
    ];
    exportObjectsToExcel(
      rows,
      'SelfEval89Roster',
      `តាមដានស្វ័យវាយតម្លៃ_៨៩សូចនាករ_${selectedMonth}_${selectedYear}.xlsx`
    );
  };

  const setSectionAllScore = (secNum: number, scoreVal: 'GOOD' | 'IMPROVE') => {
    const sec = TI_89_SECTIONS.find((s) => s.sec === secNum);
    if (!sec) return;
    setScoresMap((prev) => {
      const next = { ...prev };
      if (sec.sec === 7 && sec.steps) {
        let runningIdx = 0;
        sec.steps.forEach((st) => {
          st.items.forEach(() => {
            const k = `7-${runningIdx++}`;
            next[k] = { ...(next[k] || { comment: '' }), score: scoreVal };
          });
        });
      } else {
        sec.items.forEach((_, idx) => {
          const k = `${sec.sec}-${idx}`;
          next[k] = { ...(next[k] || { comment: '' }), score: scoreVal };
        });
      }
      return next;
    });
  };

  const countSectionGood = (secNum: number): { good: number; total: number } => {
    const sec = TI_89_SECTIONS.find((s) => s.sec === secNum);
    if (!sec) return { good: 0, total: 0 };
    const total = sec.items.length;
    let good = 0;
    for (let i = 0; i < total; i++) {
      if (scoresMap[`${secNum}-${i}`]?.score !== 'IMPROVE') good += 1;
    }
    return { good, total };
  };

  return (
    <div className="space-y-4">
      {/* Header & Month/Year Selector */}
      <div className="bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm md:text-base font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Award className="w-5 h-5 text-teal-600 dark:text-teal-400 shrink-0" />
              <span>ស្វ័យវាយតម្លៃការងារគ្រូបង្រៀន (៨៩ សូចនាករ)</span>
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              គ្រូបង្រៀន/បុគ្គលិកវាយតម្លៃការបង្រៀន និងឯកសាររដ្ឋបាលផ្ទាល់ខ្លួនតាមសូចនាករទាំង ៨៩ មុននឹងអាចស្នើសុំអធិការកិច្ចថ្នាក់រៀនបាន។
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
                  placeholder="ស្វែងរកឈ្មោះគ្រូ មុខវិជ្ជា..."
                  className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs w-48"
                />
                <button
                  type="button"
                  onClick={exportRosterSummaryExcel}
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

      {/* VIEW 1: 89-INDICATOR SELF-EVALUATION FORM */}
      {(!isPrivileged || adminSubTab === 'form') && (
        <form onSubmit={handleSave} className="space-y-4">
          {ownSelectedMonthRecords.length > 0 && onGoToRequests && (
            <div className="rounded-2xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-emerald-900 dark:text-emerald-200 font-bold">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  អ្នកបានបំពេញស្វ័យវាយតម្លៃ ៨៩ សូចនាករសម្រាប់ខែ{KH_MONTHS[selectedMonth - 1]} រួចហើយ — ឥឡូវនេះអាចស្នើសុំអធិការកិច្ចថ្នាក់រៀនបាន។
                </span>
              </div>
              <button
                type="button"
                onClick={onGoToRequests}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold whitespace-nowrap"
              >
                <Send className="w-3.5 h-3.5" />
                <span>ស្នើសុំអធិការកិច្ចឥឡូវនេះ →</span>
              </button>
            </div>
          )}

          {/* Top Summary & Actions */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <div>
                <span className="text-slate-500 dark:text-slate-400">គ្រូបង្រៀន៖ </span>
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
                ពិន្ទុ៖ {toKhmerNum(liveTotalScore)} / ៨៩ ({toKhmerNum(livePercent)}%)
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
                onClick={() => setScoresMap(createDefault89Map())}
                className="px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-bold"
              >
                ល្អទាំង ៨៩
              </button>
              <button
                type="button"
                onClick={() => setPrintRecord(buildPreviewRecord())}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-bold"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>ទម្រង់ A4</span>
              </button>
              <button
                type="button"
                onClick={() => exportSingleExcel(buildPreviewRecord())}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Excel</span>
              </button>
            </div>
          </div>

          {/* Teaching / Class Metadata */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                ថ្នាក់ទី *
              </label>
              <input
                type="text"
                value={gradeClass}
                onChange={(e) => setGradeClass(e.target.value)}
                placeholder="ឧ. 10A / 8B"
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800"
                required
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                មុខវិជ្ជា *
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => {
                  const val = e.target.value;
                  setSubject(val);
                  if (val.trim()) setInspectGroup(suggestInspectionGroupBySubject(val));
                }}
                placeholder="ឧ. គណិតវិទ្យា / ភាសាខ្មែរ"
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800"
                required
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                ក្រុមអធិការកិច្ច
              </label>
              <select
                value={inspectGroup}
                onChange={(e) => setInspectGroup(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 font-semibold"
              >
                {INSPECTION_GROUPS.map((grp) => (
                  <option key={grp} value={grp}>
                    {grp}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                រយៈពេលបង្រៀន
              </label>
              <input
                type="text"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-600 dark:text-slate-400 mb-1">
                ជំពូកទី
              </label>
              <input
                type="text"
                value={chapter}
                onChange={(e) => setChapter(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 dark:text-slate-400 mb-1">
                មេរៀនទី
              </label>
              <input
                type="text"
                value={lessonNum}
                onChange={(e) => setLessonNum(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800"
              />
            </div>
            <div className="col-span-2">
              <label className="block font-semibold text-slate-600 dark:text-slate-400 mb-1">
                ចំណងជើងមេរៀន
              </label>
              <input
                type="text"
                value={lessonTitle}
                onChange={(e) => setLessonTitle(e.target.value)}
                placeholder="បញ្ចូលចំណងជើងមេរៀន..."
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-600 dark:text-slate-400 mb-1">
                សិស្សសរុប
              </label>
              <input
                type="number"
                min={0}
                value={totalStudents}
                onChange={(e) => setTotalStudents(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 font-mono-num"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 dark:text-slate-400 mb-1">
                សិស្សស្រី
              </label>
              <input
                type="number"
                min={0}
                value={femaleStudents}
                onChange={(e) => setFemaleStudents(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 font-mono-num"
              />
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  អវត្តមាន
                </label>
                <input
                  type="number"
                  min={0}
                  value={absentStudents}
                  onChange={(e) => setAbsentStudents(e.target.value)}
                  className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 font-mono-num"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  ស្រី
                </label>
                <input
                  type="number"
                  min={0}
                  value={absentFemale}
                  onChange={(e) => setAbsentFemale(e.target.value)}
                  className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 font-mono-num"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  ពីម៉ោង
                </label>
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 font-mono-num"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  ដល់ម៉ោង
                </label>
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 font-mono-num"
                />
              </div>
            </div>
          </div>

          {/* 9 Sections Interactive 89 Indicators */}
          <div className="space-y-3">
            {TI_89_SECTIONS.map((sec) => {
              const secStats = countSectionGood(sec.sec);
              const isCollapsed = Boolean(collapsedSecs[sec.sec]);

              return (
                <div
                  key={sec.sec}
                  className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 text-xs">
                    <button
                      type="button"
                      onClick={() =>
                        setCollapsedSecs((prev) => ({ ...prev, [sec.sec]: !prev[sec.sec] }))
                      }
                      className="flex items-center gap-2 font-extrabold text-slate-900 dark:text-slate-100 text-left"
                    >
                      {isCollapsed ? (
                        <ChevronDown className="w-4 h-4 text-slate-500" />
                      ) : (
                        <ChevronUp className="w-4 h-4 text-slate-500" />
                      )}
                      <span>
                        {sec.title}{' '}
                        <span className="font-semibold text-teal-700 dark:text-teal-400">
                          {sec.pointsLabel}
                        </span>
                      </span>
                    </button>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                        ល្អ {toKhmerNum(secStats.good)}/{toKhmerNum(secStats.total)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSectionAllScore(sec.sec, 'GOOD')}
                        className="px-2 py-1 rounded-lg border border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-300 bg-white dark:bg-slate-900 text-[11px] font-bold"
                      >
                        ល្អទាំងអស់
                      </button>
                    </div>
                  </div>

                  {!isCollapsed && (
                    <div className="p-3 space-y-3 text-xs">
                      {sec.sec === 7 && sec.steps ? (
                        (() => {
                          let runningIdx = 0;
                          return sec.steps.map((st) => {
                            const cKey = getSectionCommentKey(7, st.stepNum);
                            return (
                              <div
                                key={cKey}
                                className="rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden"
                              >
                                <div className="px-3 py-2 bg-emerald-50/70 dark:bg-emerald-950/30 font-extrabold text-emerald-900 dark:text-emerald-200 border-b border-slate-200 dark:border-slate-700">
                                  {st.title}
                                </div>
                                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                                  {st.items.map((lbl, iIdx) => {
                                    const gIdx = runningIdx++;
                                    const k = `7-${gIdx}`;
                                    const cur = scoresMap[k] || { score: 'GOOD' as const, comment: '' };
                                    return (
                                      <div
                                        key={k}
                                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3 py-2"
                                      >
                                        <span className="text-slate-800 dark:text-slate-200">
                                          {toKhmerNum(iIdx + 1)}. {lbl}
                                        </span>
                                        <div className="flex items-center gap-1.5 shrink-0">
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setScoresMap((prev) => ({
                                                ...prev,
                                                [k]: { ...cur, score: 'GOOD' },
                                              }))
                                            }
                                            className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold ${
                                              cur.score === 'GOOD'
                                                ? 'bg-emerald-600 text-white border-emerald-600'
                                                : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300'
                                            }`}
                                          >
                                            ល្អ (១)
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setScoresMap((prev) => ({
                                                ...prev,
                                                [k]: { ...cur, score: 'IMPROVE' },
                                              }))
                                            }
                                            className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold ${
                                              cur.score === 'IMPROVE'
                                                ? 'bg-amber-500 text-white border-amber-500'
                                                : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300'
                                            }`}
                                          >
                                            កែលម្អ (០)
                                          </button>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                                <div className="p-2.5 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-700">
                                  <input
                                    type="text"
                                    value={sectionComments[cKey] || ''}
                                    onChange={(e) =>
                                      setSectionComments((prev) => ({
                                        ...prev,
                                        [cKey]: e.target.value,
                                      }))
                                    }
                                    placeholder={`យោបល់ / ចំណុចត្រូវកែលម្អសម្រាប់ ${st.title}...`}
                                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                                  />
                                </div>
                              </div>
                            );
                          });
                        })()
                      ) : (
                        <>
                          <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
                            {sec.items.map((lbl, idx) => {
                              const k = `${sec.sec}-${idx}`;
                              const cur = scoresMap[k] || { score: 'GOOD' as const, comment: '' };
                              return (
                                <div
                                  key={k}
                                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3 py-2"
                                >
                                  <span className="text-slate-800 dark:text-slate-200">
                                    {toKhmerNum(idx + 1)}. {lbl}
                                  </span>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setScoresMap((prev) => ({
                                          ...prev,
                                          [k]: { ...cur, score: 'GOOD' },
                                        }))
                                      }
                                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold ${
                                        cur.score === 'GOOD'
                                          ? 'bg-emerald-600 text-white border-emerald-600'
                                          : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300'
                                      }`}
                                    >
                                      ល្អ (១)
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setScoresMap((prev) => ({
                                          ...prev,
                                          [k]: { ...cur, score: 'IMPROVE' },
                                        }))
                                      }
                                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold ${
                                        cur.score === 'IMPROVE'
                                          ? 'bg-amber-500 text-white border-amber-500'
                                          : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300'
                                      }`}
                                    >
                                      កែលម្អ (០)
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                          <input
                            type="text"
                            value={sectionComments[getSectionCommentKey(sec.sec)] || ''}
                            onChange={(e) =>
                              setSectionComments((prev) => ({
                                ...prev,
                                [getSectionCommentKey(sec.sec)]: e.target.value,
                              }))
                            }
                            placeholder={`យោបល់ / ភ័ស្តុតាងសម្រាប់ ${sec.title}...`}
                            className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                          />
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Reflection Fields */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-1.5">
              <label className="block font-extrabold text-emerald-800 dark:text-emerald-300">
                ១. ចំណុចខ្លាំងក្នុងការបង្រៀន
              </label>
              <textarea
                rows={3}
                value={strengths}
                onChange={(e) => setStrengths(e.target.value)}
                placeholder="សរសេរចំណុចខ្លាំង..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-1.5">
              <label className="block font-extrabold text-amber-800 dark:text-amber-300">
                ២. បញ្ហាប្រឈម / ចំណុចត្រូវកែលម្អ
              </label>
              <textarea
                rows={3}
                value={challenges}
                onChange={(e) => setChallenges(e.target.value)}
                placeholder="សរសេរបញ្ហាប្រឈម..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-1.5">
              <label className="block font-extrabold text-blue-800 dark:text-blue-300">
                ៣. ផែនការកែលម្អបន្ទាប់
              </label>
              <textarea
                rows={3}
                value={improvementPlan}
                onChange={(e) => setImprovementPlan(e.target.value)}
                placeholder="សរសេរផែនការកែលម្អ..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-bold"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>បង្កើតថ្មី / កំណត់លំនាំដើម</span>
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
                  : editingId
                  ? 'ធ្វើបច្ចុប្បន្នភាពស្វ័យវាយតម្លៃ (៨៩ សូចនាករ)'
                  : 'ដាក់ស្នើស្វ័យវាយតម្លៃ (៨៩ សូចនាករ)'}
              </span>
            </button>
          </div>

          {/* Own History List */}
          {ownHistoryRecords.length > 0 && (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-2.5">
              <div className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                ប្រវត្តិស្វ័យវាយតម្លៃ ៨៩ សូចនាកររបស់ខ្ញុំ ({toKhmerNum(ownHistoryRecords.length)})
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {ownHistoryRecords.map((rec) => (
                  <div
                    key={rec.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="font-bold text-slate-900 dark:text-slate-100">
                        {rec.subject} · ថ្នាក់ទី {rec.gradeClass} ·{' '}
                        <span className="text-teal-700 dark:text-teal-400 tabular-nums">
                          {toKhmerNum(rec.totalScore)}/{toKhmerNum(rec.maxScore)} ពិន្ទុ ({rec.ratingLevel})
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        ខែ{KH_MONTHS[(Number(rec.month) || 1) - 1]} ឆ្នាំ{toKhmerNum(rec.year)} ·{' '}
                        {rec.acknowledged
                          ? `✅ ទទួលស្គាល់ដោយ ${rec.reviewedBy || 'Admin'}`
                          : '⏳ រង់ចាំការទទួលស្គាល់'}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => loadRecordIntoForm(rec)}
                        className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 font-bold"
                      >
                        មើល/កែ
                      </button>
                      <button
                        type="button"
                        onClick={() => setPrintRecord(rec)}
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700"
                        title="ទម្រង់ A4"
                      >
                        <Printer className="w-3.5 h-3.5" />
                      </button>
                      {!rec.acknowledged && (
                        <button
                          type="button"
                          onClick={() => handleDelete(rec)}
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
              មិនទាន់មានគ្រូបង្រៀនដាក់ស្នើស្វ័យវាយតម្លៃ ៨៩ សូចនាករសម្រាប់ខែ
              {KH_MONTHS[selectedMonth - 1]} ឆ្នាំ{toKhmerNum(selectedYear)} នៅឡើយទេ។
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
                    <th className="py-2.5 px-3 text-center w-10">ល.រ</th>
                    <th className="py-2.5 px-3 text-left">គ្រូបង្រៀន</th>
                    <th className="py-2.5 px-3 text-left">មុខវិជ្ជា / ថ្នាក់</th>
                    <th className="py-2.5 px-3 text-center">ពិន្ទុ (៨៩)</th>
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
                        {[rec.subject, rec.gradeClass ? `ថ្នាក់ទី ${rec.gradeClass}` : '']
                          .filter(Boolean)
                          .join(' · ')}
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
                            onClick={() => setPrintRecord(rec)}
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
              🎉 បុគ្គលិកទាំងអស់បានដាក់ស្នើស្វ័យវាយតម្លៃ ៨៩ សូចនាករសម្រាប់ខែ
              {KH_MONTHS[selectedMonth - 1]} ឆ្នាំ{toKhmerNum(selectedYear)} រួចរាល់អស់ហើយ!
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

      {/* REVIEW / ACKNOWLEDGE MODAL */}
      {inspectingRecord && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden text-xs">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/70">
              <div>
                <h4 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                  ស្វ័យវាយតម្លៃ ៨៩ សូចនាករ — {inspectingRecord.staffName}
                </h4>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {inspectingRecord.subject} · ថ្នាក់ទី {inspectingRecord.gradeClass} · ពិន្ទុ{' '}
                  <strong>
                    {toKhmerNum(inspectingRecord.totalScore)}/{toKhmerNum(inspectingRecord.maxScore)}
                  </strong>{' '}
                  ({inspectingRecord.ratingLevel})
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => exportSingleExcel(inspectingRecord)}
                  className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold"
                >
                  Excel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = inspectingRecord;
                    setInspectingRecord(null);
                    setPrintRecord(target);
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
              {/* Summary per section */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {TI_89_SECTIONS.map((sec) => {
                  const secItems = (inspectingRecord.indicators || []).filter(
                    (ind) => ind.section === sec.sec
                  );
                  const good = secItems.filter((ind) => ind.score === 'GOOD').length;
                  const imp = secItems.length - good;
                  return (
                    <div
                      key={sec.sec}
                      className="rounded-xl border border-slate-200 dark:border-slate-700 p-2.5"
                    >
                      <div className="font-bold text-slate-900 dark:text-slate-100">{sec.title}</div>
                      <div className="text-[11px] mt-0.5 tabular-nums">
                        <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                          ល្អ {toKhmerNum(good)}/{toKhmerNum(secItems.length)}
                        </span>
                        {imp > 0 && (
                          <span className="text-amber-700 dark:text-amber-400 font-bold ml-2">
                            · កែលម្អ {toKhmerNum(imp)}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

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
                      onClick={() => handleDelete(inspectingRecord)}
                      className="px-3 py-1.5 rounded-xl text-rose-600 hover:bg-rose-50 font-bold"
                    >
                      លុបកំណត់ត្រា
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

      {/* OFFICIAL A4 PRINT MODAL */}
      {printRecord && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 flex items-center justify-center p-3 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[94vh] flex flex-col overflow-hidden text-slate-900">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 bg-slate-50 print:hidden">
              <div className="text-xs font-extrabold">
                ទម្រង់បោះពុម្ព A4 — ស្វ័យវាយតម្លៃការងារគ្រូបង្រៀន (៨៩ សូចនាករ)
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
                  onClick={() => setPrintRecord(null)}
                  className="p-1.5 rounded-lg hover:bg-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div ref={printRef} className="print-target p-6 overflow-y-auto">
              <InspectionTool89PrintSheet
                record={toPrintEvaluation(printRecord)}
                orgInfo={orgInfo}
                parentOrgLine={parentOrgLine}
                documentTitle="កំណត់ត្រាស្វ័យវាយតម្លៃការងារគ្រូបង្រៀន (៨៩ សូចនាករ)"
                observerLabel="ហត្ថលេខា និងឈ្មោះគណៈអធិការកិច្ចទទួលស្គាល់"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
