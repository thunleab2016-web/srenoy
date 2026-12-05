import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Database,
  GraduationCap,
  Landmark,
  LayoutGrid,
  Megaphone,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  X,
} from 'lucide-react';
import type { UserSession } from '../types';
import type { WorkspaceTabDef } from './UnifiedHeader';
import { TAB_META } from './MobileNavBar';
import {
  WORKSPACE_NAV_GROUPS,
  WORKSPACE_SIDEBAR_ORDER,
  getDefaultSubTabForModule,
  getModuleSubTabs,
  getParentGroupForTab,
  type WorkspaceNavContext,
  type WorkspaceSubTabDef,
} from '../utils/workspaceNavigation';

interface DesktopSidebarProps {
  user: UserSession;
  activeTab: string;
  tabs: WorkspaceTabDef[];
  activeSubTabs: Record<string, string>;
  navContext: WorkspaceNavContext;
  onSelectTab: (tabId: string) => void;
  onSelectSubTab: (tabId: string, subTabId: string) => void;
}

const SIDEBAR_COLLAPSED_KEY = 'sraenoy_desktop_sidebar_collapsed';

const GROUP_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  group_attendance_ops: ClipboardCheck,
  group_tech_sec: GraduationCap,
  group_comms_reports: Megaphone,
  group_finance_prop: Landmark,
  group_google_master: Database,
};

interface ResolvedChildItem {
  tab: WorkspaceTabDef;
  subTabs: WorkspaceSubTabDef[];
  forceExpandSub: boolean;
}

type ResolvedSidebarEntry =
  | {
      kind: 'group';
      id: string;
      label: string;
      icon: React.ComponentType<{ className?: string }>;
      children: ResolvedChildItem[];
      forceExpandGroup: boolean;
    }
  | {
      kind: 'tab';
      entry: ResolvedChildItem;
    };

export function DesktopSidebar({
  user,
  activeTab,
  tabs,
  activeSubTabs,
  navContext,
  onSelectTab,
  onSelectSubTab,
}: DesktopSidebarProps) {
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [query, setQuery] = useState('');

  const initialGroupId = getParentGroupForTab(activeTab)?.id;
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>(() =>
    initialGroupId ? { [initialGroupId]: true } : {}
  );
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>(() => ({
    [activeTab]: true,
  }));
  const [lastTabInGroup, setLastTabInGroup] = useState<Record<string, string>>(() =>
    initialGroupId ? { [initialGroupId]: activeTab } : {}
  );

  useEffect(() => {
    setExpandedModules((prev) => (prev[activeTab] ? prev : { ...prev, [activeTab]: true }));
    const parent = getParentGroupForTab(activeTab);
    if (parent) {
      setExpandedGroups((prev) => (prev[parent.id] ? prev : { ...prev, [parent.id]: true }));
      setLastTabInGroup((prev) =>
        prev[parent.id] === activeTab ? prev : { ...prev, [parent.id]: activeTab }
      );
    }
  }, [activeTab]);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_COLLAPSED_KEY, next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const toggleGroupExpand = (groupId: string) => {
    setExpandedGroups((prev) => {
      const willOpen = !prev[groupId];
      if (!willOpen) return { ...prev, [groupId]: false };
      return { [groupId]: true };
    });
  };

  const toggleModuleExpand = (tabId: string) => {
    setExpandedModules((prev) => {
      const willOpen = !prev[tabId];
      if (!willOpen) return { ...prev, [tabId]: false };
      return { [tabId]: true };
    });
  };

  const isSuperAdmin = Boolean(user.isSuperAdmin || user.nameKh === 'Admin');

  const sidebarEntries = useMemo<ResolvedSidebarEntry[]>(() => {
    const permittedMap = new Map<string, WorkspaceTabDef>();
    for (const t of tabs) {
      if (t.superAdminOnly && !isSuperAdmin) continue;
      if (t.adminOnly && !user.isAdmin) continue;
      if (t.permission && !t.permission(user)) continue;
      permittedMap.set(t.id, t);
    }

    const q = query.trim().toLowerCase();

    const filterChild = (t: WorkspaceTabDef): ResolvedChildItem | null => {
      const allSubs = getModuleSubTabs(t.id, user, navContext);
      if (!q || collapsed) {
        return { tab: t, subTabs: allSubs, forceExpandSub: false };
      }
      const metaLabel = (TAB_META[t.id]?.shortLabel || '').toLowerCase();
      const parentMatch = t.label.toLowerCase().includes(q) || metaLabel.includes(q);
      const matchingSubs = allSubs.filter((s) => s.label.toLowerCase().includes(q));
      if (parentMatch) {
        return {
          tab: t,
          subTabs: matchingSubs.length > 0 ? matchingSubs : allSubs,
          forceExpandSub: matchingSubs.length > 0,
        };
      }
      if (matchingSubs.length > 0) {
        return { tab: t, subTabs: matchingSubs, forceExpandSub: true };
      }
      return null;
    };

    const result: ResolvedSidebarEntry[] = [];

    for (const item of WORKSPACE_SIDEBAR_ORDER) {
      if (item.type === 'tab') {
        const tab = permittedMap.get(item.tabId);
        if (!tab) continue;
        const resolved = filterChild(tab);
        if (resolved) {
          result.push({ kind: 'tab', entry: resolved });
        }
        continue;
      }

      const groupDef = WORKSPACE_NAV_GROUPS.find((g) => g.id === item.groupId);
      if (!groupDef) continue;

      const permittedChildren = groupDef.tabIds
        .map((id) => permittedMap.get(id))
        .filter((t): t is WorkspaceTabDef => Boolean(t));

      if (permittedChildren.length === 0) continue;

      // If user only has access to 1 module in this group, show it directly
      if (permittedChildren.length === 1) {
        const resolved = filterChild(permittedChildren[0]);
        if (resolved) {
          result.push({ kind: 'tab', entry: resolved });
        }
        continue;
      }

      const dynamicGroupLabel =
        groupDef.id === 'group_comms_reports' &&
        !permittedChildren.some((c) => c.id === 'announcements')
          ? 'រាយការណ៍ & សំណូមពរ'
          : groupDef.label;

      const groupLabelMatch = Boolean(
        q && !collapsed && dynamicGroupLabel.toLowerCase().includes(q)
      );
      const resolvedChildren: ResolvedChildItem[] = [];

      for (const childTab of permittedChildren) {
        if (groupLabelMatch || !q || collapsed) {
          resolvedChildren.push({
            tab: childTab,
            subTabs: getModuleSubTabs(childTab.id, user, navContext),
            forceExpandSub: false,
          });
        } else {
          const filtered = filterChild(childTab);
          if (filtered) resolvedChildren.push(filtered);
        }
      }

      if (resolvedChildren.length > 0) {
        result.push({
          kind: 'group',
          id: groupDef.id,
          label: dynamicGroupLabel,
          icon: GROUP_ICONS[groupDef.id] || LayoutGrid,
          children: resolvedChildren,
          forceExpandGroup: Boolean(q && !collapsed),
        });
      }
    }

    return result;
  }, [tabs, user, isSuperAdmin, navContext, query, collapsed]);

  const renderStandaloneOrChildTab = (
    item: ResolvedChildItem,
    opts: { isChildInGroup: boolean }
  ) => {
    const { tab: t, subTabs, forceExpandSub } = item;
    const meta = TAB_META[t.id];
    const Icon = meta?.icon || LayoutGrid;
    const active = t.id === activeTab;
    const hasSubTabs = subTabs.length > 0;
    const isExpanded =
      !collapsed && hasSubTabs && (forceExpandSub || Boolean(expandedModules[t.id]));
    const currentSubId =
      activeSubTabs[t.id] || getDefaultSubTabForModule(t.id, user, navContext);

    return (
      <div key={t.id}>
        <div
          className={`flex items-center rounded-lg transition-colors ${
            active
              ? 'bg-blue-700 text-white'
              : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              onSelectTab(t.id);
              if (hasSubTabs) {
                setExpandedModules((prev) => ({
                  [t.id]: active ? !prev[t.id] : true,
                }));
              }
            }}
            title={t.label}
            aria-current={active ? 'page' : undefined}
            className={`flex-1 min-w-0 flex items-center gap-2.5 ${
              collapsed
                ? 'justify-center px-2 py-2.5'
                : opts.isChildInGroup
                  ? 'px-2.5 py-1.5 text-left text-xs'
                  : 'px-2.5 py-2 text-left text-[12.5px]'
            } ${active ? 'font-bold text-white' : opts.isChildInGroup ? 'font-medium' : 'font-semibold'}`}
          >
            <Icon
              className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-slate-500'}`}
            />
            {!collapsed && <span className="truncate whitespace-nowrap">{t.label}</span>}
          </button>

          {!collapsed && hasSubTabs && (
            <button
              type="button"
              onClick={() => toggleModuleExpand(t.id)}
              aria-label={isExpanded ? `បិទមុខងាររង ${t.label}` : `បង្ហាញមុខងាររង ${t.label}`}
              aria-expanded={isExpanded}
              className={`p-1.5 mr-1 rounded-md shrink-0 transition-colors ${
                active
                  ? 'text-blue-100 hover:text-white hover:bg-blue-600'
                  : 'text-slate-400 hover:text-slate-700 hover:bg-slate-200/70'
              }`}
            >
              {isExpanded ? (
                <ChevronDown className="w-3.5 h-3.5" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5" />
              )}
            </button>
          )}
        </div>

        {isExpanded && (
          <div className="ml-6 space-y-0.5 mt-1 mb-1.5">
            {subTabs.map((sub) => {
              const subActive = active && currentSubId === sub.id;
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => onSelectSubTab(t.id, sub.id)}
                  title={sub.label}
                  aria-current={subActive ? 'location' : undefined}
                  className={`w-full flex items-center px-2.5 py-1.5 rounded-md text-[11.5px] text-left transition-colors ${
                    subActive
                      ? 'bg-blue-50 text-blue-800 font-bold'
                      : 'text-slate-600 font-medium hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span className="truncate whitespace-nowrap">{sub.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <aside
      aria-label="ម៉ឺនុយមុខងារទាំងអស់"
      className={`hidden md:flex flex-col shrink-0 bg-white border-r border-slate-200 sticky top-14 h-[calc(100vh-3.5rem)] transition-[width] duration-200 no-print select-none ${
        collapsed ? 'w-[68px]' : 'w-[264px]'
      }`}
    >
      {/* Top Sidebar Search / Header */}
      <div className={`px-3 pt-3 pb-2.5 border-b border-slate-100 shrink-0 ${collapsed ? 'flex justify-center' : ''}`}>
        {collapsed ? (
          <button
            type="button"
            onClick={toggleCollapsed}
            title="ពង្រីករបារមុខងារ"
            aria-label="ពង្រីករបារមុខងារ"
            className="w-10 h-9 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 hover:text-slate-900 flex items-center justify-center transition-colors"
          >
            <PanelLeftOpen className="w-4 h-4" />
          </button>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-slate-500 whitespace-nowrap">
                មុខងារប្រព័ន្ធ
              </span>
              <button
                type="button"
                onClick={toggleCollapsed}
                title="បង្រួមរបារមុខងារ"
                aria-label="បង្រួមរបារមុខងារ"
                className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
              >
                <PanelLeftClose className="w-4 h-4" />
              </button>
            </div>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="ស្វែងរកមុខងារ..."
                className="w-full pl-8 pr-7 py-1.5 text-xs rounded-lg border border-slate-200 bg-slate-50 text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:bg-white transition-colors"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="សម្អាតពាក្យស្វែងរក"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Scrollable Vertical Navigation List */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-2.5 space-y-1">
        {sidebarEntries.map((item, idx) => {
          const itemId = item.kind === 'group' ? item.id : item.entry.tab.id;
          const showTierDivider =
            !collapsed &&
            !query &&
            idx > 0 &&
            (itemId === 'homeroom' || itemId === 'group_finance_prop');

          if (item.kind === 'tab') {
            return (
              <React.Fragment key={item.entry.tab.id}>
                {showTierDivider && <div className="my-2 border-t border-slate-100" />}
                {renderStandaloneOrChildTab(item.entry, { isChildInGroup: false })}
              </React.Fragment>
            );
          }

          const GroupIcon = item.icon;
          const groupActive = item.children.some((c) => c.tab.id === activeTab);
          const isGroupExpanded =
            !collapsed && (item.forceExpandGroup || Boolean(expandedGroups[item.id]));

          return (
            <React.Fragment key={item.id}>
              {showTierDivider && <div className="my-2 border-t border-slate-100" />}
              <div className="space-y-1">
                <div
                  className={`flex items-center rounded-lg transition-colors ${
                    collapsed
                      ? groupActive
                        ? 'bg-blue-700 text-white'
                        : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                      : groupActive
                        ? 'bg-blue-50 text-blue-900'
                        : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (groupActive && !collapsed) {
                        toggleGroupExpand(item.id);
                      } else {
                        const remembered = item.children.find(
                          (c) => c.tab.id === lastTabInGroup[item.id]
                        );
                        const targetId = remembered?.tab.id || item.children[0].tab.id;
                        onSelectTab(targetId);
                        setExpandedGroups({ [item.id]: true });
                      }
                    }}
                    title={item.label}
                    aria-expanded={!collapsed ? isGroupExpanded : undefined}
                    className={`flex-1 min-w-0 flex items-center gap-2.5 text-[12.5px] ${
                      collapsed ? 'justify-center px-2 py-2.5' : 'px-2.5 py-2 text-left'
                    } ${groupActive ? 'font-bold' : 'font-semibold'}`}
                  >
                    <GroupIcon
                      className={`w-4 h-4 shrink-0 ${
                        collapsed
                          ? groupActive
                            ? 'text-white'
                            : 'text-slate-500'
                          : groupActive
                            ? 'text-blue-700'
                            : 'text-slate-500'
                      }`}
                    />
                    {!collapsed && <span className="truncate whitespace-nowrap">{item.label}</span>}
                  </button>

                  {!collapsed && (
                    <button
                      type="button"
                      onClick={() => toggleGroupExpand(item.id)}
                      aria-label={isGroupExpanded ? `បិទ ${item.label}` : `បង្ហាញ ${item.label}`}
                      aria-expanded={isGroupExpanded}
                      className={`p-1.5 mr-1 rounded-md shrink-0 transition-colors ${
                        groupActive
                          ? 'text-blue-700 hover:bg-blue-100'
                          : 'text-slate-400 hover:text-slate-700 hover:bg-slate-200/70'
                      }`}
                    >
                      {isGroupExpanded ? (
                        <ChevronDown className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}
                </div>

                {isGroupExpanded && (
                  <div className="ml-3 pl-2.5 border-l border-slate-200 space-y-0.5 pb-1">
                    {item.children.map((child) =>
                      renderStandaloneOrChildTab(child, { isChildInGroup: true })
                    )}
                  </div>
                )}
              </div>
            </React.Fragment>
          );
        })}

        {sidebarEntries.length === 0 && !collapsed && (
          <div className="px-3 py-6 text-center text-xs text-slate-400">
            មិនមានមុខងារត្រូវនឹងពាក្យស្វែងរកទេ
          </div>
        )}
      </nav>
    </aside>
  );
}
