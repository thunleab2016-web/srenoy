import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Edit3,
  Plus,
  Send,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import type { InspectionRequest, TeacherSelfEval89, UserSession } from '../types';
import { apiDelete, apiPost } from '../utils/api';
import { KH_MONTHS, getTodayYMDLocal, toKhmerNum } from '../utils/khmer';
import { useUi } from './UiFeedback';
import {
  INSPECTION_GROUPS,
  INSPECTION_GROUP_SCIENCE,
  suggestInspectionGroupBySubject,
} from '../utils/inspectionGroups';
import { findMatchingSelfEval89ForRequest } from '../utils/inspectionTool89';

interface InspectionRequestsSectionProps {
  user: UserSession;
  requests: InspectionRequest[];
  selfEvaluations89?: TeacherSelfEval89[];
  onReload: () => void;
  onPullSuccess?: () => void;
  onOpenSelfEval?: () => void;
  defaultSubject?: string;
  defaultGradeClass?: string;
  compactHeader?: boolean;
}

function normalizeNameKey(val?: string | null): string {
  return String(val || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

function formatKhmerDate(dateStr?: string): string {
  if (!dateStr) return '—';
  const m = String(dateStr).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return dateStr;
  const monthIdx = parseInt(m[2], 10) - 1;
  return `${toKhmerNum(parseInt(m[3], 10))} ${KH_MONTHS[monthIdx] || m[2]} ${toKhmerNum(
    parseInt(m[1], 10)
  )}`;
}

export const InspectionRequestsSection: React.FC<InspectionRequestsSectionProps> = ({
  user,
  requests,
  selfEvaluations89 = [],
  onReload,
  onPullSuccess,
  onOpenSelfEval,
  defaultSubject = '',
  defaultGradeClass = '',
  compactHeader = false,
}) => {
  const { notify, confirmAction } = useUi();
  const isPrivileged = Boolean(user.isAdmin || user.canTechInspect || user.canInspect);
  const userNameKey = useMemo(() => normalizeNameKey(user.nameKh), [user.nameKh]);

  const [editingId, setEditingId] = useState('');
  const [gradeClass, setGradeClass] = useState(
    defaultGradeClass || user.assignedClasses?.[0] || user.teachingClasses?.[0] || ''
  );
  const [subject, setSubject] = useState(defaultSubject || '');
  const [preferredDate, setPreferredDate] = useState(getTodayYMDLocal);
  const [preferredTimeSlot, setPreferredTimeSlot] = useState('08:00 - 09:00');
  const [lessonTopic, setLessonTopic] = useState('');
  const [purpose, setPurpose] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const [statusFilter, setStatusFilter] = useState<
    'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'READY_TO_PULL'
  >('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Review Modal state
  const [reviewTarget, setReviewTarget] = useState<{
    req: InspectionRequest;
    decision: 'APPROVED' | 'REJECTED';
  } | null>(null);
  const [reviewNoteDraft, setReviewNoteDraft] = useState('');
  const [reviewing, setReviewing] = useState(false);

  // Pull-to-plan Modal state
  const [pullTarget, setPullTarget] = useState<InspectionRequest | null>(null);
  const [pullDate, setPullDate] = useState('');
  const [pullWeek, setPullWeek] = useState('1');
  const [pullTimeSlot, setPullTimeSlot] = useState('08:00 - 09:00');
  const [pullGroup, setPullGroup] = useState<string>(INSPECTION_GROUP_SCIENCE);
  const [pullNote, setPullNote] = useState('');
  const [pulling, setPulling] = useState(false);

  const resetForm = () => {
    setEditingId('');
    setGradeClass(defaultGradeClass || user.assignedClasses?.[0] || user.teachingClasses?.[0] || '');
    setSubject(defaultSubject || '');
    setPreferredDate(getTodayYMDLocal());
    setPreferredTimeSlot('08:00 - 09:00');
    setLessonTopic('');
    setPurpose('');
    setNote('');
  };

  const handleEditRequest = (reqItem: InspectionRequest) => {
    setEditingId(reqItem.id);
    setGradeClass(reqItem.gradeClass || '');
    setSubject(reqItem.subject || '');
    setPreferredDate(reqItem.preferredDate || getTodayYMDLocal());
    setPreferredTimeSlot(reqItem.preferredTimeSlot || '08:00 - 09:00');
    setLessonTopic(reqItem.lessonTopic || '');
    setPurpose(reqItem.purpose || '');
    setNote(reqItem.note || '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const matchedSelfEval89 = useMemo(
    () =>
      findMatchingSelfEval89ForRequest(
        selfEvaluations89,
        user.nameKh,
        preferredDate,
        getTodayYMDLocal()
      ),
    [selfEvaluations89, user.nameKh, preferredDate]
  );
  const canSubmitRequest = Boolean(editingId || matchedSelfEval89);

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId && !matchedSelfEval89) {
      notify(
        'សូមធ្វើ «ស្វ័យវាយតម្លៃការងារគ្រូបង្រៀន (៨៩ សូចនាករ)» រួចរាល់ជាមុនសិន ទើបអាចស្នើសុំអធិការកិច្ចបាន!',
        'warning'
      );
      return;
    }
    if (!gradeClass.trim() || !subject.trim()) {
      notify('សូមបញ្ចូលថ្នាក់ទី និងមុខវិជ្ជាស្នើសុំអធិការកិច្ច!', 'warning');
      return;
    }
    setSaving(true);
    try {
      const res = await apiPost<{
        success: boolean;
        message?: string;
        request?: InspectionRequest;
      }>('/api/tech-inspect/requests', {
        id: editingId || undefined,
        gradeClass: gradeClass.trim(),
        subject: subject.trim(),
        preferredDate,
        preferredTimeSlot: preferredTimeSlot.trim(),
        lessonTopic: lessonTopic.trim(),
        purpose: purpose.trim(),
        note: note.trim(),
      });
      if (res?.success) {
        notify(res.message || 'បានបញ្ជូនសំណើសុំអធិការកិច្ចដោយជោគជ័យ!', 'success');
        resetForm();
        onReload();
      } else {
        notify(res?.message || 'មិនអាចបញ្ជូនសំណើសុំអធិការកិច្ចបានទេ!', 'error');
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'មានបញ្ហាក្នុងការបញ្ជូនសំណើ!', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRequest = async (reqItem: InspectionRequest) => {
    if (!(await confirmAction('តើអ្នកពិតជាចង់លុបសំណើសុំអធិការកិច្ឆនេះមែនទេ?'))) return;
    try {
      const res = await apiDelete<{ success: boolean; message?: string }>(
        `/api/tech-inspect/requests/${reqItem.id}`
      );
      if (res?.success) {
        if (editingId === reqItem.id) resetForm();
        notify(res.message || 'បានលុបសំណើ!', 'info');
        onReload();
      } else {
        notify(res?.message || 'មិនអាចលុបសំណើបានទេ!', 'error');
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'មានបញ្ហាក្នុងការលុបសំណើ!', 'error');
    }
  };

  const openReviewModal = (reqItem: InspectionRequest, decision: 'APPROVED' | 'REJECTED') => {
    setReviewTarget({ req: reqItem, decision });
    setReviewNoteDraft(
      decision === 'APPROVED'
        ? reqItem.reviewNote || 'ឯកភាពតាមសំណើ និងត្រៀមដាក់ក្នុងផែនការអធិការកិច្ច'
        : ''
    );
  };

  const handleConfirmReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewTarget) return;
    if (reviewTarget.decision === 'REJECTED' && !reviewNoteDraft.trim()) {
      notify('សូមបញ្ចូលមូលហេតុ/មតិត្រឡប់ ពេលបដិសេធសំណើ!', 'warning');
      return;
    }
    setReviewing(true);
    try {
      const res = await apiPost<{ success: boolean; message?: string }>(
        `/api/tech-inspect/requests/${reviewTarget.req.id}/review`,
        {
          decision: reviewTarget.decision,
          reviewNote: reviewNoteDraft.trim(),
        }
      );
      if (res?.success) {
        notify(res.message || 'បានពិនិត្យសំណើជោគជ័យ!', 'success');
        setReviewTarget(null);
        setReviewNoteDraft('');
        onReload();
      } else {
        notify(res?.message || 'មិនអាចរក្សាទុកការសម្រេចបានទេ!', 'error');
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'មានបញ្ហាក្នុងការពិនិត្យសំណើ!', 'error');
    } finally {
      setReviewing(false);
    }
  };

  const openPullModal = (reqItem: InspectionRequest) => {
    const dt = reqItem.preferredDate || getTodayYMDLocal();
    const dayNum = parseInt(dt.split('-')[2] || '1', 10) || 1;
    const wk = Math.min(4, Math.max(1, Math.ceil(dayNum / 7)));
    setPullTarget(reqItem);
    setPullDate(dt);
    setPullWeek(String(wk));
    setPullTimeSlot(reqItem.preferredTimeSlot || '08:00 - 09:00');
    setPullGroup(suggestInspectionGroupBySubject(reqItem.subject));
    setPullNote(
      [
        reqItem.lessonTopic ? `មេរៀន៖ ${reqItem.lessonTopic}` : '',
        reqItem.purpose || reqItem.note || '',
      ]
        .filter(Boolean)
        .join(' · ')
    );
  };

  const handleConfirmPullToPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pullTarget) return;
    setPulling(true);
    try {
      const res = await apiPost<{ success: boolean; message?: string }>(
        `/api/tech-inspect/requests/${pullTarget.id}/pull-to-plan`,
        {
          date: pullDate,
          weekNum: parseInt(pullWeek, 10) || 1,
          timeSlot: pullTimeSlot.trim(),
          inspectGroup: pullGroup.trim(),
          note: pullNote.trim(),
        }
      );
      if (res?.success) {
        notify(res.message || 'បានទាញសំណើដាក់ក្នុងផែនការជោគជ័យ!', 'success');
        setPullTarget(null);
        onReload();
        onPullSuccess?.();
      } else {
        notify(res?.message || 'មិនអាចទាញដាក់ក្នុងផែនការបានទេ!', 'error');
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'មានបញ្ហាក្នុងការទាញដាក់ក្នុងផែនការ!', 'error');
    } finally {
      setPulling(false);
    }
  };

  const stats = useMemo(() => {
    const pending = requests.filter((r) => r.status === 'PENDING').length;
    const approvedReady = requests.filter(
      (r) => r.status === 'APPROVED' && !r.linkedPlanId
    ).length;
    const pulled = requests.filter((r) => Boolean(r.linkedPlanId)).length;
    const rejected = requests.filter((r) => r.status === 'REJECTED').length;
    return { total: requests.length, pending, approvedReady, pulled, rejected };
  }, [requests]);

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return requests
      .filter((r) => {
        if (statusFilter === 'PENDING' && r.status !== 'PENDING') return false;
        if (statusFilter === 'APPROVED' && r.status !== 'APPROVED') return false;
        if (statusFilter === 'REJECTED' && r.status !== 'REJECTED') return false;
        if (statusFilter === 'READY_TO_PULL' && (r.status !== 'APPROVED' || Boolean(r.linkedPlanId)))
          return false;
        if (q) {
          const hay = [
            r.teacherName,
            r.gradeClass,
            r.subject,
            r.lessonTopic,
            r.purpose,
            r.reviewNote,
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  }, [requests, statusFilter, searchQuery]);

  return (
    <div className="space-y-4">
      {/* Submission Form */}
      <form
        onSubmit={handleSubmitRequest}
        className="bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 space-y-3 text-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-700 pb-2.5">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Send className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
              <span>
                {editingId ? 'កែប្រែសំណើសុំអធិការកិច្ច' : 'ស្នើសុំអធិការកិច្ចថ្នាក់រៀន'}
              </span>
            </h3>
            {!compactHeader && (
              <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                បុគ្គលិក/គ្រូបង្រៀនអាចបញ្ជូនសំណើសុំចុះអធិការកិច្ច ដើម្បីរង់ចាំគណៈអធិការកិច្ចពិនិត្យ និងទាញដាក់ក្នុងផែនការ។
              </p>
            )}
          </div>
          <span className="text-[11px] font-bold text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 px-2.5 py-1 rounded-lg">
            អ្នកស្នើសុំ៖ {user.nameKh}
          </span>
        </div>

        {/* Self-evaluation 89 prerequisite gate */}
        {!editingId && !matchedSelfEval89 && (
          <div className="rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 p-3 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-start gap-2 text-amber-900 dark:text-amber-200">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <div className="font-extrabold">
                  តម្រូវឱ្យធ្វើ «ស្វ័យវាយតម្លៃការងារគ្រូបង្រៀន (៨៩ សូចនាករ)» ជាមុនសិន
                </div>
                <p className="text-[11px] text-amber-800 dark:text-amber-300 mt-0.5">
                  សូមបំពេញស្វ័យវាយតម្លៃការងារផ្ទាល់ខ្លួនតាមសូចនាករទាំង ៨៩ សម្រាប់ខែនេះ (ឬខែដែលស្នើសុំ) ឱ្យរួចរាល់ជាមុន ទើបអាចបញ្ជូនសំណើសុំអធិការកិច្ចបាន។
                </p>
              </div>
            </div>
            {onOpenSelfEval && (
              <button
                type="button"
                onClick={onOpenSelfEval}
                className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold whitespace-nowrap shrink-0"
              >
                ទៅធ្វើស្វ័យវាយតម្លៃ (៨៩ សូចនាករ) →
              </button>
            )}
          </div>
        )}

        {!editingId && matchedSelfEval89 && (
          <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-emerald-900 dark:text-emerald-200">
            <div className="flex items-center gap-1.5 font-bold">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                បានធ្វើស្វ័យវាយតម្លៃ ៨៩ សូចនាកររួចរាល់៖ {matchedSelfEval89.subject} · ថ្នាក់ទី{' '}
                {matchedSelfEval89.gradeClass} ({toKhmerNum(matchedSelfEval89.totalScore)}/៨៩ ពិន្ទុ ·{' '}
                {matchedSelfEval89.ratingLevel})
              </span>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              មុខវិជ្ជា *
            </label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="ឧ. គណិតវិទ្យា / រូបវិទ្យា..."
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              required
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              ថ្នាក់ទី *
            </label>
            <input
              type="text"
              value={gradeClass}
              onChange={(e) => setGradeClass(e.target.value)}
              placeholder="ឧ. 10A / 8B"
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              required
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              កាលបរិច្ឆេទស្នើសុំ *
            </label>
            <input
              type="date"
              value={preferredDate}
              onChange={(e) => setPreferredDate(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono-num"
              required
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              ម៉ោងស្នើសុំ
            </label>
            <input
              type="text"
              value={preferredTimeSlot}
              onChange={(e) => setPreferredTimeSlot(e.target.value)}
              placeholder="08:00 - 09:00"
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono-num"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              មេរៀន / ប្រធានបទបង្រៀន
            </label>
            <input
              type="text"
              value={lessonTopic}
              onChange={(e) => setLessonTopic(e.target.value)}
              placeholder="ឧ. ជំពូកទី ២ មេរៀនទី ៣..."
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              គោលបំណង / កំណត់សម្គាល់បន្ថែម
            </label>
            <input
              type="text"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder="ឧ. ស្នើសុំចុះអធិការកិច្ចបច្ចេកទេសប្រចាំខែ..."
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <span>សរុប៖ {toKhmerNum(stats.total)}</span>
            <span>·</span>
            <span className="text-amber-700 dark:text-amber-400 font-semibold">
              រង់ចាំពិនិត្យ៖ {toKhmerNum(stats.pending)}
            </span>
            <span>·</span>
            <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
              យល់ព្រមរួច (រង់ចាំដាក់ផែនការ)៖ {toKhmerNum(stats.approvedReady)}
            </span>
            <span>·</span>
            <span className="text-blue-700 dark:text-blue-400 font-semibold">
              បានដាក់ផែនការ៖ {toKhmerNum(stats.pulled)}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold"
              >
                បោះបង់
              </button>
            )}
            <button
              type="submit"
              disabled={saving || !canSubmitRequest}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>
                {saving
                  ? 'កំពុងបញ្ជូន...'
                  : editingId
                  ? 'រក្សាទុកការកែប្រែ'
                  : 'បញ្ជូនសំណើសុំអធិការកិច្ច'}
              </span>
            </button>
          </div>
        </div>
      </form>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'ALL', label: `ទាំងអស់ (${toKhmerNum(stats.total)})` },
            { id: 'PENDING', label: `រង់ចាំពិនិត្យ (${toKhmerNum(stats.pending)})` },
            ...(isPrivileged
              ? [
                  {
                    id: 'READY_TO_PULL',
                    label: `រង់ចាំទាញដាក់ផែនការ (${toKhmerNum(stats.approvedReady)})`,
                  },
                ]
              : []),
            { id: 'APPROVED', label: 'បានយល់ព្រម' },
            { id: 'REJECTED', label: `បានបដិសេធ (${toKhmerNum(stats.rejected)})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id as typeof statusFilter)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                statusFilter === tab.id
                  ? 'bg-teal-700 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="ស្វែងរកឈ្មោះគ្រូ ថ្នាក់ មុខវិជ្ជា..."
          className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100 w-52"
        />
      </div>

      {/* Request List */}
      {filteredRequests.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center space-y-1.5">
          <Clock className="w-7 h-7 text-slate-300 dark:text-slate-600 mx-auto" />
          <div className="text-sm font-bold text-slate-700 dark:text-slate-300">
            មិនមានសំណើសុំអធិការកិច្ចត្រូវនឹងលក្ខខណ្ឌទេ
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            អ្នកអាចបំពេញទម្រង់ខាងលើ ដើម្បីបញ្ជូនសំណើសុំចុះអធិការកិច្ចថ្នាក់រៀនបានភ្លាមៗ។
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredRequests.map((reqItem) => {
            const isOwner = normalizeNameKey(reqItem.teacherName) === userNameKey;
            const canEditOrDeleteOwner = isOwner && reqItem.status === 'PENDING' && !reqItem.linkedPlanId;
            const canPrivilegedDelete = isPrivileged && !reqItem.linkedPlanId;
            const canReview = isPrivileged && !reqItem.linkedPlanId;
            const canPull =
              isPrivileged && reqItem.status === 'APPROVED' && !reqItem.linkedPlanId;

            return (
              <article
                key={reqItem.id}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-2.5"
              >
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                        {reqItem.subject} · ថ្នាក់ទី {reqItem.gradeClass}
                      </span>
                      <span className="text-xs font-bold text-teal-700 dark:text-teal-400">
                        ({reqItem.teacherName})
                      </span>
                      {reqItem.status === 'PENDING' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[11px] font-bold">
                          <Clock className="w-3 h-3" /> រង់ចាំពិនិត្យ
                        </span>
                      )}
                      {reqItem.status === 'APPROVED' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 text-[11px] font-bold">
                          <CheckCircle2 className="w-3 h-3" /> បានយល់ព្រម
                        </span>
                      )}
                      {reqItem.status === 'REJECTED' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 text-[11px] font-bold">
                          <XCircle className="w-3 h-3" /> បានបដិសេធ
                        </span>
                      )}
                      {reqItem.linkedPlanId && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 text-[11px] font-bold">
                          <CalendarPlus className="w-3 h-3" /> បានទាញដាក់ក្នុងផែនការរួច
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                      <span>កាលបរិច្ឆេទស្នើសុំ៖ {formatKhmerDate(reqItem.preferredDate)}</span>
                      {reqItem.preferredTimeSlot && (
                        <>
                          <span>·</span>
                          <span>ម៉ោង៖ {reqItem.preferredTimeSlot}</span>
                        </>
                      )}
                      {reqItem.lessonTopic && (
                        <>
                          <span>·</span>
                          <span>មេរៀន៖ {reqItem.lessonTopic}</span>
                        </>
                      )}
                      {reqItem.selfEval89Score !== undefined && (
                        <>
                          <span>·</span>
                          <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                            ស្វ័យវាយតម្លៃ ៨៩៖ {toKhmerNum(reqItem.selfEval89Score)}/៨៩ ពិន្ទុ
                          </span>
                        </>
                      )}
                    </div>

                    {(reqItem.purpose || reqItem.note) && (
                      <div className="text-xs text-slate-700 dark:text-slate-300">
                        <span className="font-semibold">គោលបំណង៖ </span>
                        {[reqItem.purpose, reqItem.note].filter(Boolean).join(' · ')}
                      </div>
                    )}

                    {(reqItem.reviewedBy || reqItem.reviewNote) && (
                      <div className="text-xs rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-slate-700 dark:text-slate-300">
                        <span className="font-bold">មតិគណៈអធិការកិច្ច ({reqItem.reviewedBy || 'Admin'})៖ </span>
                        <span>{reqItem.reviewNote || '—'}</span>
                        {reqItem.pulledToPlanBy && (
                          <span className="ml-2 text-blue-700 dark:text-blue-300 font-semibold">
                            · ដាក់ផែនការដោយ {reqItem.pulledToPlanBy}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {canPull && (
                      <button
                        type="button"
                        onClick={() => openPullModal(reqItem)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs whitespace-nowrap"
                      >
                        <CalendarPlus className="w-3.5 h-3.5" />
                        <span>ទាញដាក់ក្នុងផែនការអធិការកិច្ច</span>
                      </button>
                    )}

                    {canReview && reqItem.status !== 'APPROVED' && (
                      <button
                        type="button"
                        onClick={() => openReviewModal(reqItem, 'APPROVED')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold whitespace-nowrap"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>យល់ព្រម</span>
                      </button>
                    )}

                    {canReview && reqItem.status !== 'REJECTED' && (
                      <button
                        type="button"
                        onClick={() => openReviewModal(reqItem, 'REJECTED')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold whitespace-nowrap"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>បដិសេធ</span>
                      </button>
                    )}

                    {canEditOrDeleteOwner && (
                      <button
                        type="button"
                        onClick={() => handleEditRequest(reqItem)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold whitespace-nowrap"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>កែ</span>
                      </button>
                    )}

                    {(canEditOrDeleteOwner || canPrivilegedDelete) && (
                      <button
                        type="button"
                        onClick={() => handleDeleteRequest(reqItem)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-bold whitespace-nowrap"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>លុប</span>
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* REVIEW MODAL */}
      {reviewTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3">
          <form
            onSubmit={handleConfirmReview}
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl max-w-md w-full p-5 space-y-3 text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
              <h4 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                {reviewTarget.decision === 'APPROVED'
                  ? '✅ បញ្ជាក់យល់ព្រមសំណើសុំអធិការកិច្ច'
                  : '❌ បញ្ជាក់បដិសេធសំណើសុំអធិការកិច្ច'}
              </h4>
              <button
                type="button"
                onClick={() => setReviewTarget(null)}
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-slate-600 dark:text-slate-300">
              គ្រូបង្រៀន៖ <strong>{reviewTarget.req.teacherName}</strong> · ថ្នាក់ទី{' '}
              <strong>{reviewTarget.req.gradeClass}</strong> · {reviewTarget.req.subject}
            </div>
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                {reviewTarget.decision === 'REJECTED'
                  ? 'មូលហេតុបដិសេធ *'
                  : 'មតិ/កំណត់សម្គាល់គណៈអធិការកិច្ច'}
              </label>
              <textarea
                rows={3}
                value={reviewNoteDraft}
                onChange={(e) => setReviewNoteDraft(e.target.value)}
                placeholder="សរសេរមតិត្រឡប់..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                required={reviewTarget.decision === 'REJECTED'}
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setReviewTarget(null)}
                className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-600 font-bold"
              >
                បោះបង់
              </button>
              <button
                type="submit"
                disabled={reviewing}
                className={`px-4 py-1.5 rounded-xl text-white font-bold disabled:opacity-60 ${
                  reviewTarget.decision === 'APPROVED'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                {reviewing
                  ? 'កំពុងរក្សាទុក...'
                  : reviewTarget.decision === 'APPROVED'
                  ? 'យល់ព្រមសំណើ'
                  : 'បដិសេធសំណើ'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* PULL-TO-PLAN MODAL */}
      {pullTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3">
          <form
            onSubmit={handleConfirmPullToPlan}
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl max-w-lg w-full p-5 space-y-3 text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
              <h4 className="text-sm font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <CalendarPlus className="w-4 h-4 text-blue-600" />
                <span>ទាញដាក់ក្នុងផែនការអធិការកិច្ច</span>
              </h4>
              <button
                type="button"
                onClick={() => setPullTarget(null)}
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 p-3 space-y-0.5 text-slate-800 dark:text-slate-200">
              <div>
                គ្រូបង្រៀន៖ <strong>{pullTarget.teacherName}</strong> · ថ្នាក់ទី{' '}
                <strong>{pullTarget.gradeClass}</strong> · {pullTarget.subject}
              </div>
              {pullTarget.lessonTopic && <div>មេរៀន៖ {pullTarget.lessonTopic}</div>}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  កាលបរិច្ឆេទផែនការ *
                </label>
                <input
                  type="date"
                  value={pullDate}
                  onChange={(e) => setPullDate(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 font-mono-num"
                  required
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  សប្ដាហ៍ទី
                </label>
                <select
                  value={pullWeek}
                  onChange={(e) => setPullWeek(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800"
                >
                  <option value="1">សប្ដាហ៍ទី ១</option>
                  <option value="2">សប្ដាហ៍ទី ២</option>
                  <option value="3">សប្ដាហ៍ទី ៣</option>
                  <option value="4">សប្ដាហ៍ទី ៤</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  ម៉ោងអធិការកិច្ច
                </label>
                <input
                  type="text"
                  value={pullTimeSlot}
                  onChange={(e) => setPullTimeSlot(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 font-mono-num"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  ក្រុមអធិការកិច្ច
                </label>
                <select
                  value={pullGroup}
                  onChange={(e) => setPullGroup(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 font-semibold"
                >
                  {INSPECTION_GROUPS.map((grp) => (
                    <option key={grp} value={grp}>
                      {grp}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                កំណត់សម្គាល់ក្នុងផែនការ
              </label>
              <input
                type="text"
                value={pullNote}
                onChange={(e) => setPullNote(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800"
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPullTarget(null)}
                className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-600 font-bold"
              >
                បោះបង់
              </button>
              <button
                type="submit"
                disabled={pulling}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold"
              >
                <CalendarPlus className="w-3.5 h-3.5" />
                <span>{pulling ? 'កំពុងទាញដាក់ផែនការ...' : 'បញ្ជាក់ទាញដាក់ក្នុងផែនការ'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
