import React, { useState } from 'react';
import { CheckCircle2, Eye, EyeOff, KeyRound, ShieldCheck } from 'lucide-react';
import { apiPost, setApiSessionToken } from '../utils/api';
import { useUi } from './UiFeedback';

interface ChangePasswordFormProps {
  userName: string;
  compact?: boolean;
  onChanged?: () => void;
}

export function ChangePasswordForm({
  userName,
  compact = false,
  onChanged,
}: ChangePasswordFormProps) {
  const { notify } = useUi();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMsg('');
    setErrorMsg('');

    const cur = currentPassword.trim();
    const next = newPassword.trim();
    const conf = confirmPassword.trim();

    if (!cur) {
      const msg = 'សូមបញ្ចូលលេខសម្ងាត់បច្ចុប្បន្នរបស់អ្នកជាមុនសិន!';
      setErrorMsg(msg);
      notify(msg, 'warning');
      return;
    }
    if (next.length < 4 || next.length > 64) {
      const msg = 'លេខសម្ងាត់ថ្មីត្រូវមានយ៉ាងតិច ៤ តួអក្សរ និងមិនលើស ៦៤ តួអក្សរ!';
      setErrorMsg(msg);
      notify(msg, 'warning');
      return;
    }
    if (next !== conf) {
      const msg = 'ការបញ្ជាក់លេខសម្ងាត់ថ្មីមិនត្រូវគ្នាទេ!';
      setErrorMsg(msg);
      notify(msg, 'warning');
      return;
    }
    if (next === cur) {
      const msg = 'លេខសម្ងាត់ថ្មីត្រូវតែខុសពីលេខសម្ងាត់បច្ចុប្បន្ន!';
      setErrorMsg(msg);
      notify(msg, 'warning');
      return;
    }

    setSaving(true);
    try {
      const res = await apiPost<{
        success: boolean;
        message?: string;
        authToken?: string;
      }>('/api/auth/change-password', {
        currentPassword: cur,
        newPassword: next,
        confirmPassword: conf,
      });

      if (!res?.success) {
        const msg = res?.message || 'មិនអាចផ្លាស់ប្ដូរលេខសម្ងាត់បានទេ!';
        setErrorMsg(msg);
        notify(msg, 'error');
        return;
      }

      if (res.authToken) {
        setApiSessionToken(res.authToken);
        try {
          sessionStorage.setItem('sraenoy_v6_token', res.authToken);
        } catch {
          // ignore sessionStorage write failures
        }
      }

      const okMsg = res.message || 'បានផ្លាស់ប្ដូរលេខសម្ងាត់ផ្ទាល់ខ្លួនដោយជោគជ័យ!';
      setSuccessMsg(okMsg);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      notify(okMsg, 'success');
      onChanged?.();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'មានបញ្ហាក្នុងការផ្លាស់ប្ដូរលេខសម្ងាត់!';
      setErrorMsg(msg);
      notify(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={`rounded-2xl border border-slate-200 bg-white ${
        compact ? 'p-4 space-y-3' : 'p-4 sm:p-5 space-y-4'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
            <KeyRound className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              ផ្លាស់ប្ដូរលេខសម្ងាត់ផ្ទាល់ខ្លួន
            </h3>
            <p className="text-[11px] text-slate-500">
              គណនី៖ <span className="font-bold text-slate-700">{userName}</span> · លេខសម្ងាត់ថ្មីយ៉ាងតិច ៤ តួអក្សរ
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 shrink-0">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>សុវត្ថិភាពផ្ទាល់ខ្លួន</span>
        </span>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800">
          {errorMsg}
        </div>
      )}

      {successMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      <div className={`grid grid-cols-1 ${compact ? 'sm:grid-cols-3' : 'md:grid-cols-3'} gap-3 text-xs`}>
        <div>
          <label className="block font-bold text-slate-700 mb-1">
            លេខសម្ងាត់បច្ចុប្បន្ន *
          </label>
          <div className="relative">
            <input
              type={showCurrent ? 'text' : 'password'}
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              autoComplete="current-password"
              placeholder="បញ្ចូលលេខសម្ងាត់ចាស់..."
              className="w-full px-3 py-2 pr-9 rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-blue-600"
            />
            <button
              type="button"
              onClick={() => setShowCurrent((v) => !v)}
              aria-label={showCurrent ? 'លាក់លេខសម្ងាត់បច្ចុប្បន្ន' : 'បង្ហាញលេខសម្ងាត់បច្ចុប្បន្ន'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
            >
              {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div>
          <label className="block font-bold text-slate-700 mb-1">
            លេខសម្ងាត់ថ្មី *
          </label>
          <div className="relative">
            <input
              type={showNew ? 'text' : 'password'}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              autoComplete="new-password"
              placeholder="យ៉ាងតិច ៤ តួអក្សរ..."
              className="w-full px-3 py-2 pr-9 rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-blue-600"
            />
            <button
              type="button"
              onClick={() => setShowNew((v) => !v)}
              aria-label={showNew ? 'លាក់លេខសម្ងាត់ថ្មី' : 'បង្ហាញលេខសម្ងាត់ថ្មី'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
            >
              {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div>
          <label className="block font-bold text-slate-700 mb-1">
            បញ្ជាក់លេខសម្ងាត់ថ្មី *
          </label>
          <div className="relative">
            <input
              type={showConfirm ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              placeholder="វាយលេខសម្ងាត់ថ្មីម្ដងទៀត..."
              className="w-full px-3 py-2 pr-9 rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-blue-600"
            />
            <button
              type="button"
              onClick={() => setShowConfirm((v) => !v)}
              aria-label={showConfirm ? 'លាក់ការបញ្ជាក់លេខសម្ងាត់' : 'បង្ហាញការបញ្ជាក់លេខសម្ងាត់'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
            >
              {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <p className="text-[11px] text-slate-500">
          បុគ្គលិកម្នាក់ៗអាចកែលេខសម្ងាត់ផ្ទាល់ខ្លួនបានគ្រប់ពេលដោយផ្ទៀងផ្ទាត់លេខសម្ងាត់បច្ចុប្បន្ន។
        </p>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-xs font-bold whitespace-nowrap shrink-0 transition-colors"
        >
          <KeyRound className="w-3.5 h-3.5" />
          <span>{saving ? 'កំពុងរក្សាទុក...' : 'រក្សាទុកលេខសម្ងាត់ថ្មី'}</span>
        </button>
      </div>
    </form>
  );
}
