import React, { useEffect, useMemo, useState } from 'react';
import {
  MapPin,
  Calendar,
  Clock,
  FileText,
  Plane,
  School,
  GraduationCap,
  Award,
  BookOpen,
  Package,
  FileBarChart2,
  Lightbulb,
  IdCard,
  BarChart3,
  CalendarClock,
  Shield,
  Database,
  FileSpreadsheet,
  Presentation,
  QrCode,
  LayoutGrid,
  X,
  RefreshCw,
  LogOut,
  Megaphone,
  Mail,
  Settings,
  Bell,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Moon,
  Sun,
  Users,
  Landmark,
  Fingerprint,
  KeyRound,
} from 'lucide-react';
import type { StudentScopeStats, UserSession } from '../types';
import type { WorkspaceTabDef } from './UnifiedHeader';
import { toKhmerNum } from '../utils/khmer';
import {
  toKhmerAcademicYear,
  type AcademicYear,
} from '../utils/academicYear';
import { useTheme } from '../utils/theme';
import { PWAInstallButton } from './PwaControls';
import {
  WORKSPACE_NAV_GROUPS,
  WORKSPACE_SIDEBAR_ORDER,
  getParentGroupForTab,
} from '../utils/workspaceNavigation';

interface MobileNavBarProps {
  user: UserSession;
  studentStats?: StudentScopeStats | null;
  activeTab: string;
  tabs: WorkspaceTabDef[];
  menuOpen: boolean;
  onSetMenuOpen: (open: boolean) => void;
  onSelectTab: (tabId: string) => void;
  onOpenQrScan: () => void;
  onRefreshGps: () => void;
  onManualSync: () => void;
  syncing: boolean;
  gps: { lat: number | null; lon: number | null; distIn: number | null };
  unreadBellCount: number;
  onOpenNotifications: () => void;
  onOpenAnnouncement: () => void;
  onOpenDirectInfo: () => void;
  onOpenAdminSettings: () => void;
  onOpenChangePassword?: () => void;
  onOpenBiometricSecurity?: () => void;
  onLogout: () => void;
  academicYear: AcademicYear;
}

export const TAB_META: Record<
  string,
  {
    shortLabel: string;
    group: 'daily' | 'operations' | 'admin';
    icon: React.ComponentType<{ className?: string }>;
    tint: string;
  }
> = {
  attendance: { shortLabel: 'ចុះវត្តមាន', group: 'daily', icon: MapPin, tint: 'bg-blue-50 text-blue-700' },
  announcements: { shortLabel: 'ប្រកាស & ប្រតិទិន', group: 'daily', icon: Megaphone, tint: 'bg-amber-50 text-amber-700' },
  schedule: { shortLabel: 'កាលវិភាគ', group: 'daily', icon: Calendar, tint: 'bg-indigo-50 text-indigo-700' },
  workhours: { shortLabel: 'ម៉ោងធ្វើការ', group: 'daily', icon: Clock, tint: 'bg-cyan-50 text-cyan-700' },
  leave: { shortLabel: 'សុំច្បាប់', group: 'daily', icon: FileText, tint: 'bg-purple-50 text-purple-700' },
  mission: { shortLabel: 'បេសកកម្ម', group: 'daily', icon: Plane, tint: 'bg-sky-50 text-sky-700' },
  homeroom: { shortLabel: 'គ្រូបន្ទុកថ្នាក់', group: 'operations', icon: School, tint: 'bg-emerald-50 text-emerald-700' },
  youthcouncil: { shortLabel: 'ក្រុមប្រឹក្សាកុមារ-យុវជន', group: 'operations', icon: Users, tint: 'bg-blue-50 text-blue-700' },
  secschool: { shortLabel: 'តារាង SEC_School', group: 'admin', icon: FileSpreadsheet, tint: 'bg-blue-50 text-blue-700' },
  scholarship: { shortLabel: 'សិស្សអាហារូបករណ៍', group: 'operations', icon: Award, tint: 'bg-amber-50 text-amber-700' },
  library: { shortLabel: 'គ្រប់គ្រងបណ្ណាល័យ', group: 'operations', icon: BookOpen, tint: 'bg-teal-50 text-teal-700' },
  techinspect: { shortLabel: 'បច្ចេកទេស/អធិការកិច្ច', group: 'operations', icon: GraduationCap, tint: 'bg-teal-50 text-teal-700' },
  teacherinspect: { shortLabel: 'កំណត់ត្រាអធិការកិច្ច', group: 'operations', icon: ClipboardCheck, tint: 'bg-teal-50 text-teal-700' },
  requests: { shortLabel: 'ស្នើសុំថវិកា / សម្ភារៈ', group: 'operations', icon: Package, tint: 'bg-amber-50 text-amber-700' },
  finance: { shortLabel: 'គណនេយ្យ & ហិរញ្ញវត្ថុ', group: 'operations', icon: Landmark, tint: 'bg-emerald-50 text-emerald-700' },
  stateproperty: { shortLabel: 'ទ្រព្យសម្បត្តិរដ្ឋ', group: 'admin', icon: Package, tint: 'bg-blue-50 text-blue-800' },
  reports: { shortLabel: 'រាយការណ៍', group: 'operations', icon: FileBarChart2, tint: 'bg-slate-100 text-slate-700' },
  suggestions: { shortLabel: 'សំណូមពរ', group: 'operations', icon: Lightbulb, tint: 'bg-yellow-50 text-yellow-700' },
  infor: { shortLabel: 'ព័ត៌មានបុគ្គលិក', group: 'operations', icon: IdCard, tint: 'bg-indigo-50 text-indigo-700' },
  gsheets: { shortLabel: 'Google Sheets', group: 'operations', icon: FileSpreadsheet, tint: 'bg-emerald-50 text-emerald-700' },
  gslides: { shortLabel: 'Google Slides', group: 'operations', icon: Presentation, tint: 'bg-amber-50 text-amber-700' },
  attreport: { shortLabel: 'របាយការណ៍វត្តមាន', group: 'admin', icon: BarChart3, tint: 'bg-emerald-50 text-emerald-800' },
  meetings: { shortLabel: 'កំណត់ប្រជុំ', group: 'admin', icon: CalendarClock, tint: 'bg-fuchsia-50 text-fuchsia-700' },
  usagelogs: { shortLabel: 'តាមដានការប្រើប្រាស់', group: 'admin', icon: Shield, tint: 'bg-slate-100 text-slate-800' },
  masterdata: { shortLabel: 'Master Data', group: 'admin', icon: Database, tint: 'bg-blue-50 text-blue-800' },
};

export function MobileNavBar({
  user,
  studentStats,
  activeTab,
  tabs,
  menuOpen,
  onSetMenuOpen,
  onSelectTab,
  onOpenQrScan,
  onRefreshGps,
  onManualSync,
  syncing,
  gps,
  unreadBellCount,
  onOpenNotifications,
  onOpenAnnouncement,
  onOpenDirectInfo,
  onOpenAdminSettings,
  onOpenChangePassword,
  onOpenBiometricSecurity,
  onLogout,
  academicYear,
}: MobileNavBarProps) {
  const { isDark, toggleTheme } = useTheme();

  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>(() => {
    const parent = getParentGroupForTab(activeTab);
    return parent ? { [parent.id]: true } : { group_attendance_ops: true };
  });

  useEffect(() => {
    if (!menuOpen) return;
    const parent = getParentGroupForTab(activeTab);
    if (parent) {
      setExpandedGroups((prev) => (prev[parent.id] ? prev : { ...prev, [parent.id]: true }));
    }
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [menuOpen, activeTab]);

  const isSuperAdmin = Boolean(user.isSuperAdmin || user.nameKh === 'Admin');

  const visibleTabs = tabs.filter((t) => {
    if (t.superAdminOnly && !isSuperAdmin) return false;
    if (t.adminOnly && !user.isAdmin) return false;
    if (t.permission && !t.permission(user)) return false;
    return true;
  });

  const drawerEntries = useMemo(() => {
    const map = new Map<string, WorkspaceTabDef>();
    for (const t of visibleTabs) map.set(t.id, t);

    const groupIcons: Record<string, { icon: React.ComponentType<{ className?: string }>; tint: string }> = {
      group_attendance_ops: { icon: ClipboardCheck, tint: 'bg-blue-50 text-blue-700' },
      group_tech_sec: { icon: GraduationCap, tint: 'bg-teal-50 text-teal-700' },
      group_comms_reports: { icon: Megaphone, tint: 'bg-amber-50 text-amber-700' },
      group_finance_prop: { icon: Landmark, tint: 'bg-emerald-50 text-emerald-700' },
      group_google_master: { icon: Database, tint: 'bg-slate-100 text-slate-800' },
    };

    const entries: Array<
      | {
          kind: 'group';
          id: string;
          label: string;
          icon: React.ComponentType<{ className?: string }>;
          tint: string;
          children: WorkspaceTabDef[];
        }
      | { kind: 'tab'; tab: WorkspaceTabDef }
    > = [];

    for (const item of WORKSPACE_SIDEBAR_ORDER) {
      if (item.type === 'tab') {
        const tab = map.get(item.tabId);
        if (tab) entries.push({ kind: 'tab', tab });
        continue;
      }
      const groupDef = WORKSPACE_NAV_GROUPS.find((g) => g.id === item.groupId);
      if (!groupDef) continue;
      const children = groupDef.tabIds
        .map((id) => map.get(id))
        .filter((t): t is WorkspaceTabDef => Boolean(t));
      if (children.length === 0) continue;
      if (children.length === 1) {
        entries.push({ kind: 'tab', tab: children[0] });
        continue;
      }
      const gMeta = groupIcons[groupDef.id] || {
        icon: LayoutGrid,
        tint: 'bg-slate-100 text-slate-700',
      };
      const dynamicGroupLabel =
        groupDef.id === 'group_comms_reports' &&
        !children.some((c) => c.id === 'announcements')
          ? 'រាយការណ៍ & សំណូមពរ'
          : groupDef.label;
      entries.push({
        kind: 'group',
        id: groupDef.id,
        label: dynamicGroupLabel,
        icon: gMeta.icon,
        tint: gMeta.tint,
        children,
      });
    }

    return entries;
  }, [visibleTabs]);

  const primaryBottomIds = ['attendance', 'leave', 'schedule'];
  const isMoreActive = menuOpen || !primaryBottomIds.includes(activeTab);

  const handleChooseTab = (id: string) => {
    onSelectTab(id);
    onSetMenuOpen(false);
  };

  return (
    <>
      {/* Fixed Thumb-Zone Bottom Tab Bar (Mobile Only) */}
      <nav
        aria-label="ម៉ឺនុយរហ័សលើទូរស័ព្ទ"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 shadow-[0_-4px_16px_rgba(15,23,42,0.06)] pb-safe no-print"
      >
        <div className="grid grid-cols-5 items-center h-[60px] px-1">
          {/* Tab 1: Attendance */}
          <button
            type="button"
            onClick={() => handleChooseTab('attendance')}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors ${
              activeTab === 'attendance' && !menuOpen
                ? 'text-blue-700 font-bold'
                : 'text-slate-500 active:bg-slate-100'
            }`}
          >
            <MapPin className="w-5 h-5" />
            <span className="text-[10px] leading-tight whitespace-nowrap">វត្តមាន</span>
          </button>

          {/* Tab 2: Leave */}
          <button
            type="button"
            onClick={() => handleChooseTab('leave')}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors ${
              activeTab === 'leave' && !menuOpen
                ? 'text-blue-700 font-bold'
                : 'text-slate-500 active:bg-slate-100'
            }`}
          >
            <FileText className="w-5 h-5" />
            <span className="text-[10px] leading-tight whitespace-nowrap">សុំច្បាប់</span>
          </button>

          {/* Center Primary Thumb Action: QR Scan */}
          <div className="flex items-center justify-center">
            <button
              type="button"
              onClick={() => {
                onSetMenuOpen(false);
                onOpenQrScan();
              }}
              aria-label="ស្កែន QR ការិយាល័យ"
              className="-mt-4 w-14 h-14 rounded-2xl bg-emerald-700 active:scale-95 text-white shadow-lg shadow-emerald-700/25 border-4 border-white flex flex-col items-center justify-center transition-transform"
            >
              <QrCode className="w-5 h-5" />
              <span className="text-[9px] font-bold leading-none mt-0.5">QR</span>
            </button>
          </div>

          {/* Tab 4: Schedule */}
          <button
            type="button"
            onClick={() => handleChooseTab('schedule')}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors ${
              activeTab === 'schedule' && !menuOpen
                ? 'text-blue-700 font-bold'
                : 'text-slate-500 active:bg-slate-100'
            }`}
          >
            <Calendar className="w-5 h-5" />
            <span className="text-[10px] leading-tight whitespace-nowrap">កាលវិភាគ</span>
          </button>

          {/* Tab 5: All Modules Drawer */}
          <button
            type="button"
            onClick={() => onSetMenuOpen(!menuOpen)}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors relative ${
              isMoreActive ? 'text-blue-700 font-bold' : 'text-slate-500 active:bg-slate-100'
            }`}
          >
            <LayoutGrid className="w-5 h-5" />
            <span className="text-[10px] leading-tight whitespace-nowrap">មុខងារ</span>
          </button>
        </div>
      </nav>

      {/* Mobile All-Features Bottom Sheet Drawer */}
      {menuOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end no-print"
          onClick={() => onSetMenuOpen(false)}
        >
          <div
            className="w-full bg-white rounded-t-3xl shadow-2xl max-h-[88vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drag Handle + Profile Header */}
            <div className="pt-2.5 pb-3 px-4 border-b border-slate-200 shrink-0">
              <div className="w-10 h-1 bg-slate-300 rounded-full mx-auto mb-3" />
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900 truncate">{user.nameKh}</div>
                  <div className="text-xs text-slate-500 truncate tabular-nums">
                    {isSuperAdmin ? 'Admin' : user.duty || 'បុគ្គលិក'}
                    {user.homeroomClass ? ` · បន្ទុក ${user.homeroomClass}` : ''}
                    {` · ឆ្នាំសិក្សា ${toKhmerAcademicYear(academicYear)}`}
                  </div>
                  {studentStats && studentStats.total > 0 && (
                    <div className="text-[11px] font-medium text-slate-600 mt-0.5 tabular-nums">
                      សិស្ស ({studentStats.scopeLabel}) · សរុប {toKhmerNum(studentStats.total)} · ស្រី{' '}
                      {toKhmerNum(studentStats.female)}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onSetMenuOpen(false)}
                  aria-label="បិទម៉ឺនុយ"
                  className="min-w-[44px] min-h-[44px] rounded-xl bg-slate-100 active:bg-slate-200 text-slate-700 flex items-center justify-center shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Quick Utility Strip */}
              <div className="grid grid-cols-4 gap-2 mt-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onRefreshGps();
                  }}
                  className="min-h-[42px] px-2 py-2 rounded-xl bg-slate-50 border border-slate-200 active:bg-slate-100 flex items-center justify-center gap-1 text-[11px] font-semibold text-slate-800"
                >
                  <MapPin
                    className={`w-4 h-4 shrink-0 ${
                      gps.lat !== null ? 'text-emerald-600' : 'text-amber-600'
                    }`}
                  />
                  <span className="truncate font-mono-num">
                    {gps.distIn !== null ? `${toKhmerNum(gps.distIn)}m` : 'GPS'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onSetMenuOpen(false);
                    onOpenNotifications();
                  }}
                  className="min-h-[42px] px-2 py-2 rounded-xl bg-slate-50 border border-slate-200 active:bg-slate-100 flex items-center justify-center gap-1 text-[11px] font-semibold text-slate-800 relative"
                >
                  <Bell className="w-4 h-4 shrink-0 text-slate-700" />
                  <span className="truncate">ដំណឹង</span>
                  {unreadBellCount > 0 && (
                    <span className="min-w-[16px] h-[16px] px-1 rounded-full bg-red-600 text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                      {unreadBellCount > 99 ? '99+' : unreadBellCount}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={toggleTheme}
                  className="min-h-[42px] px-2 py-2 rounded-xl bg-slate-50 border border-slate-200 active:bg-slate-100 flex items-center justify-center gap-1 text-[11px] font-semibold text-slate-800"
                >
                  {isDark ? (
                    <Sun className="w-4 h-4 shrink-0 text-amber-400" />
                  ) : (
                    <Moon className="w-4 h-4 shrink-0 text-slate-600" />
                  )}
                  <span className="truncate">{isDark ? 'ពន្លឺ' : 'ងងឹត'}</span>
                </button>

                <button
                  type="button"
                  onClick={onManualSync}
                  className="min-h-[42px] px-2 py-2 rounded-xl bg-slate-50 border border-slate-200 active:bg-slate-100 flex items-center justify-center gap-1 text-[11px] font-semibold text-slate-800"
                >
                  <RefreshCw
                    className={`w-4 h-4 shrink-0 text-slate-700 ${syncing ? 'animate-spin text-blue-700' : ''}`}
                  />
                  <span className="truncate">ធ្វើថ្មី</span>
                </button>
              </div>
              <div className="mt-2 flex items-center justify-end empty:hidden">
                <PWAInstallButton compact />
              </div>
            </div>

            {/* Scrollable Consolidated Feature Menu */}
            <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-2">
              {drawerEntries.map((entry) => {
                if (entry.kind === 'tab') {
                  const t = entry.tab;
                  const meta = TAB_META[t.id];
                  const Icon = meta?.icon || LayoutGrid;
                  const isActive = activeTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => handleChooseTab(t.id)}
                      className={`w-full min-h-[46px] px-3 py-2 rounded-xl border text-left flex items-center justify-between gap-2.5 transition-colors active:scale-[0.99] ${
                        isActive
                          ? 'bg-blue-700 text-white border-blue-700'
                          : 'bg-white text-slate-800 border-slate-200 active:bg-slate-50'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                            isActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </span>
                        <span className="text-xs font-bold truncate">
                          {meta?.shortLabel || t.label}
                        </span>
                      </span>
                      <ChevronRight
                        className={`w-4 h-4 shrink-0 ${isActive ? 'text-blue-100' : 'text-slate-400'}`}
                      />
                    </button>
                  );
                }

                const GroupIcon = entry.icon;
                const groupActive = entry.children.some((c) => c.id === activeTab);
                const isExpanded = Boolean(expandedGroups[entry.id]);

                return (
                  <div
                    key={entry.id}
                    className={`rounded-xl border overflow-hidden transition-colors ${
                      groupActive ? 'border-blue-200 bg-blue-50/30' : 'border-slate-200 bg-white'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedGroups((prev) => ({
                          [entry.id]: !prev[entry.id],
                        }))
                      }
                      aria-expanded={isExpanded}
                      className="w-full min-h-[48px] px-3 py-2 flex items-center justify-between gap-2.5 text-left"
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                            groupActive
                              ? 'bg-blue-700 text-white'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          <GroupIcon className="w-4 h-4" />
                        </span>
                        <span className="min-w-0">
                          <span
                            className={`block text-xs font-bold truncate ${
                              groupActive ? 'text-blue-900' : 'text-slate-800'
                            }`}
                          >
                            {entry.label}
                          </span>
                          <span className="block text-[10.5px] text-slate-500 tabular-nums">
                            {toKhmerNum(entry.children.length)} មុខងារ
                          </span>
                        </span>
                      </span>
                      {isExpanded ? (
                        <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                    </button>

                    {isExpanded && (
                      <div className="px-2.5 pb-2.5 pt-1.5 grid grid-cols-2 gap-1.5 border-t border-slate-100 bg-white/80">
                        {entry.children.map((t) => {
                          const meta = TAB_META[t.id];
                          const Icon = meta?.icon || LayoutGrid;
                          const isActive = activeTab === t.id;
                          return (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => handleChooseTab(t.id)}
                              className={`min-h-[44px] px-2.5 py-2 rounded-xl border text-left flex items-center gap-2 transition-colors active:scale-[0.98] ${
                                isActive
                                  ? 'bg-blue-700 text-white border-blue-700'
                                  : 'bg-slate-50 text-slate-800 border-slate-200 active:bg-slate-100'
                              }`}
                            >
                              <Icon
                                className={`w-3.5 h-3.5 shrink-0 ${
                                  isActive ? 'text-white' : 'text-slate-500'
                                }`}
                              />
                              <span className="text-[11.5px] font-semibold leading-snug line-clamp-2">
                                {meta?.shortLabel || t.label}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Settings, Security & Admin Actions — clean uniform section */}
              <section className="pt-2.5 mt-1 border-t border-slate-200 space-y-1.5">
                <div className="text-[11px] font-bold text-slate-500 px-1">
                  ការកំណត់ & សុវត្ថិភាព
                </div>

                {onOpenBiometricSecurity && (
                  <button
                    type="button"
                    onClick={() => {
                      onSetMenuOpen(false);
                      onOpenBiometricSecurity();
                    }}
                    className="w-full min-h-[46px] px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-800 flex items-center justify-between text-xs font-bold active:bg-slate-50"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
                        <Fingerprint className="w-4 h-4" />
                      </span>
                      <span className="truncate">ស្កែនក្រយៅដៃ & ទម្រង់មុខ</span>
                    </span>
                    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>
                )}

                {onOpenChangePassword && (
                  <button
                    type="button"
                    onClick={() => {
                      onSetMenuOpen(false);
                      onOpenChangePassword();
                    }}
                    className="w-full min-h-[46px] px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-800 flex items-center justify-between text-xs font-bold active:bg-slate-50"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span className="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                        <KeyRound className="w-4 h-4" />
                      </span>
                      <span className="truncate">ប្ដូរលេខសម្ងាត់ផ្ទាល់ខ្លួន</span>
                    </span>
                    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    onSetMenuOpen(false);
                    onOpenAdminSettings();
                  }}
                  className="w-full min-h-[46px] px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-800 flex items-center justify-between text-xs font-bold active:bg-slate-50"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                      <Settings className="w-4 h-4" />
                    </span>
                    <span className="truncate">
                      {user.isAdmin ? 'QR ការិយាល័យ & ការកំណត់ប្រព័ន្ធ' : 'ការកំណត់ · ឆ្នាំសិក្សា & សម្លេង'}
                    </span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>

                {user.isAdmin && (
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onSetMenuOpen(false);
                        onOpenAnnouncement();
                      }}
                      className="min-h-[44px] px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-800 flex items-center justify-center gap-2 text-xs font-semibold active:bg-slate-50"
                    >
                      <Megaphone className="w-4 h-4 text-red-600 shrink-0" />
                      <span>ប្រកាសព័ត៌មាន</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSetMenuOpen(false);
                        onOpenDirectInfo();
                      }}
                      className="min-h-[44px] px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-800 flex items-center justify-center gap-2 text-xs font-semibold active:bg-slate-50"
                    >
                      <Mail className="w-4 h-4 text-blue-700 shrink-0" />
                      <span>ផ្តល់ព័ត៌មានផ្ទាល់</span>
                    </button>
                  </div>
                )}
              </section>
            </div>

            {/* Pinned Sheet Footer: Logout */}
            <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 pb-safe shrink-0">
              <button
                type="button"
                onClick={() => {
                  onSetMenuOpen(false);
                  onLogout();
                }}
                className="w-full min-h-[44px] rounded-xl bg-white border border-red-200 text-red-700 font-bold text-xs flex items-center justify-center gap-2 active:bg-red-50"
              >
                <LogOut className="w-4 h-4" />
                <span>ចាកចេញពីគណនី</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
