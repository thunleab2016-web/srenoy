import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import * as XLSX from 'xlsx';
import type { OrgInfo, StatePropertyBookData, StatePropertyItem, UserSession } from '../types';
import { apiGet, apiPost } from '../utils/api';
import { getTodayYMDLocal, toKhmerNum } from '../utils/khmer';
import { useUi } from './UiFeedback';
import { confirmClearModuleAfterExport } from '../utils/exportClear';
import type { PropQrFormId } from './StatePropertyQrFormPortal';

const STORAGE_KEY = 'moeys_school_inventory_v1';

interface SheetDef {
  id: number;
  name: string;
  hasTable: boolean;
  orientation: 'portrait' | 'landscape';
}

const SHEETS: SheetDef[] = [
  { id: 1, name: '1-គម្របមុខ', hasTable: false, orientation: 'portrait' },
  { id: 2, name: '2-បញ្ជីឈ្មោះអង្គភាព', hasTable: true, orientation: 'portrait' },
  { id: 3, name: '4-តារាងដី និងអគារ', hasTable: true, orientation: 'landscape' },
  { id: 4, name: '5-សលាកប័ត្រលម្អិតអំពីដី', hasTable: false, orientation: 'portrait' },
  { id: 5, name: '6-សលាកប័ត្រលម្អិតអំពីអគារ', hasTable: false, orientation: 'portrait' },
  { id: 6, name: '7-តារាងបច្ចេកទេសនិងឧស្សាហកម្ម', hasTable: true, orientation: 'landscape' },
  { id: 7, name: '8-តារាងយានយន្តនិងគ្រឿងចក្រ', hasTable: true, orientation: 'landscape' },
  { id: 8, name: '9-តារាងសម្ភារៈ និងសង្ហារឹម', hasTable: true, orientation: 'landscape' },
  { id: 9, name: 'ហត្ថលេខាផ្ទៃក្នុង', hasTable: false, orientation: 'portrait' },
];

const KHMER_DIGITS = ['០', '១', '២', '៣', '៤', '៥', '៦', '៧', '៨', '៩'];

function parseFlexibleNumber(str: unknown): number {
  if (!str) return 0;
  let normalized = String(str).trim();
  KHMER_DIGITS.forEach((kd, idx) => {
    normalized = normalized.split(kd).join(String(idx));
  });
  normalized = normalized.replace(/,/g, '').replace(/[^\d.-]/g, '');
  const val = parseFloat(normalized);
  return Number.isNaN(val) ? 0 : val;
}

function makeDefaultRows(tableKey: 's2' | 's3' | 's6' | 's7' | 's8'): Array<Record<string, string>> {
  const counts: Record<typeof tableKey, number> = { s2: 5, s3: 3, s6: 6, s7: 2, s8: 8 };
  const count = counts[tableKey];
  const rows: Array<Record<string, string>> = [];
  for (let i = 0; i < count; i++) {
    const idx = i + 1;
    if (tableKey === 's2') {
      rows.push({ c1: '', c2: '', c3: idx === 1 ? 'រប' : '', c4: toKhmerNum(idx), c5: '' });
    } else if (tableKey === 's3') {
      rows.push({
        c1: toKhmerNum(idx),
        c2: '',
        c3: '',
        c4: '',
        c5: '',
        c6: '',
        c7: '',
        c8: '',
        c9: '',
        c10: '',
        c11: '',
        c12: '',
        c13: '',
      });
    } else if (tableKey === 's6') {
      rows.push({
        c1: toKhmerNum(idx),
        c2: '',
        c3: '',
        c4: '',
        c5: '',
        c6: '',
        c7: '',
        c8: '',
        c9: '',
      });
    } else if (tableKey === 's7') {
      rows.push({
        c1: toKhmerNum(idx),
        c2: '',
        c3: '',
        c4: '',
        id_maker: '',
        id_model: '',
        ch_year: '',
        ch_hp: '',
        ch_chassis: '',
        ch_engine: '',
        ch_plate: '',
        ch_other: '',
        c7: '',
        c8: '',
        c9: '',
        c10: '',
      });
    } else {
      rows.push({
        c1: toKhmerNum(idx),
        c2: '',
        c3: '',
        c4: '',
        c5: '',
        c6: '',
        c7: '',
        c8: '',
        c9: '',
        c10: '',
        c11: '',
        c12: '',
        c13: '',
      });
    }
  }
  return rows;
}

function buildDefaultFields(orgInfo: OrgInfo): Record<string, string | boolean> {
  const yearKh = toKhmerNum(new Date().getFullYear());
  const prov = (orgInfo.province || '').replace(/^ខេត្ត\s*/, '').trim();
  const dist = (orgInfo.district || '').replace(/^ស្រុក\s*/, '').trim();
  const school = (orgInfo.orgName || '').trim();
  return {
    s1_province: prov,
    s1_district: dist,
    s1_school: school,
    s1_year: yearKh,
    s1_footer_school: school,
    s1_footer_year: yearKh,
    s2_province: prov,
    s2_district: dist,
    s2_school: school,
    s3_province: prov,
    s3_district: dist,
    s3_school: school,
    s3_type: 'រប',
    s4_province: prov,
    s4_district: dist,
    s4_school: school,
    s4_type: 'រប',
    s5_province: prov,
    s5_district: dist,
    s5_school: school,
    s5_type: 'រប',
    s6_province: prov,
    s6_district: dist,
    s6_school: school,
    s6_type: 'រប',
    s7_province: prov,
    s7_district: dist,
    s7_school: school,
    s7_type: 'រប',
    s8_province: prov,
    s8_district: dist,
    s8_school: school,
    s8_type: 'រប',
    s9_year: yearKh,
    s9_province: prov,
    s9_district: dist,
    s9_school: school,
    s9_type: 'រប',
  };
}

function buildDefaultBuildingSheet(
  orgInfo: OrgInfo,
  bldgIndex = 1,
  totalBuildings = 1
): Record<string, string | boolean> {
  const prov = (orgInfo.province || '').replace(/^ខេត្ត\s*/, '').trim();
  const dist = (orgInfo.district || '').replace(/^ស្រុក\s*/, '').trim();
  const school = (orgInfo.orgName || '').trim();
  return {
    s5_province: prov,
    s5_type: 'រប',
    s5_district: dist,
    s5_school: school,
    s5_bldg_no1: toKhmerNum(bldgIndex),
    s5_bldg_no2: toKhmerNum(totalBuildings),
  };
}

function buildDefaultBook(orgInfo: OrgInfo): StatePropertyBookData {
  return {
    fields: buildDefaultFields(orgInfo),
    buildingSheets: [buildDefaultBuildingSheet(orgInfo, 1, 1)],
    tables: {
      s2: makeDefaultRows('s2'),
      s3: makeDefaultRows('s3'),
      s6: makeDefaultRows('s6'),
      s7: makeDefaultRows('s7'),
      s8: makeDefaultRows('s8'),
    },
  };
}

function escapePrintHtml(str: string): string {
  return String(str ?? '').replace(/[&<>"']/g, (m) => {
    switch (m) {
      case '&':
        return '&amp;';
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '"':
        return '&quot;';
      default:
        return '&#39;';
    }
  });
}

const QR_FORM_CARDS: Array<{
  id: PropQrFormId | 'all';
  badge: string;
  title: string;
  desc: string;
  color: string;
}> = [
  {
    id: '5',
    badge: 'តារាងទី ៥',
    title: '5-សលាកប័ត្រលម្អិតអំពីដី',
    desc: 'ស្កែនដើម្បីបំពេញ/កែប្រែព័ត៌មានដី ព្រំប្រទល់ របង ទឹក អគ្គិសនី និងលេខសុរិយោដី',
    color: '#047857',
  },
  {
    id: '6',
    badge: 'តារាងទី ៦',
    title: '6-សលាកប័ត្រលម្អិតអំពីអគារ',
    desc: 'ស្កែនដើម្បីបន្ថែមសន្លឹកអគារថ្មី (១សន្លឹក=១អគារ) ទំហំ ផ្ទៃក្រឡា និងស្ថានភាពអគារ',
    color: '#1d4ed8',
  },
  {
    id: '7',
    badge: 'តារាងទី ៧',
    title: '7-តារាងបរិក្ខារបច្ចេកទេស និងឧស្សាហកម្ម',
    desc: 'ស្កែនដើម្បីបញ្ចូលម៉ាស៊ីនភ្លើង ម៉ាស៊ីនបូមទឹក និងឧបករណ៍បច្ចេកទេសផ្សេងៗ',
    color: '#6d28d9',
  },
  {
    id: '8',
    badge: 'តារាងទី ៨',
    title: '8-តារាងយានយន្ត និងគ្រឿងចក្រ',
    desc: 'ស្កែនដើម្បីបញ្ចូលរថយន្ត ម៉ូតូ ឬគ្រឿងចក្រ (លេខតួ លេខម៉ាស៊ីន ផ្លាកលេខ)',
    color: '#b45309',
  },
  {
    id: '9',
    badge: 'តារាងទី ៩',
    title: '9-តារាងសម្ភារៈ និងសង្ហារិម',
    desc: 'ស្កែនដើម្បីបញ្ចូលតុ កៅអី កុំព្យូទ័រ ព្រីនធ័រ និងបង្កើតស្លាក QR សម្ភារៈស្វ័យប្រវត្តិ',
    color: '#0f766e',
  },
  {
    id: 'all',
    badge: 'រួមទាំង ៥ តារាង',
    title: 'QR រួមសម្រាប់បំពេញតារាងទី ៥ – ៩ ទាំងអស់',
    desc: 'ស្កែន QR តែមួយអាចប្តូរជ្រើសរើសបំពេញបានទាំងតារាងទី ៥, ៦, ៧, ៨ និង ៩',
    color: '#1e293b',
  },
];

const OFFICIAL_SCOPED_CSS = `
.moeys-book-scope {
  font-family: 'Khmer OS Siemreap', 'Siemreap', serif;
  background-color: #e5e7eb;
  color: #000000;
}
.moeys-book-scope .font-moul { font-family: 'Khmer OS Muol Light', 'Khmer OS Moul Light', 'Moul', serif; font-weight: normal; }
.moeys-book-scope .font-body { font-family: 'Khmer OS Siemreap', 'Siemreap', serif; }
.moeys-book-scope .sheet-wrapper {
  display: none;
  justify-content: center;
  padding: 24px 12px 60px 12px;
  overflow-x: auto;
}
.moeys-book-scope .sheet-wrapper.active {
  display: flex;
}
.moeys-book-scope .paper {
  background: #ffffff;
  box-shadow: 0 10px 25px rgba(0, 0, 0, 0.15);
  box-sizing: border-box;
  position: relative;
  color: #000000;
  flex-shrink: 0;
}
.moeys-book-scope .paper-portrait {
  width: 210mm;
  min-height: 297mm;
  padding: 15mm 15mm 15mm 15mm;
}
.moeys-book-scope .paper-landscape {
  width: 297mm;
  min-height: 210mm;
  padding: 12mm 12mm 12mm 12mm;
}
.moeys-book-scope table.official-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
  line-height: 1.4;
  color: #000000;
}
.moeys-book-scope table.official-table th,
.moeys-book-scope table.official-table td {
  border: 1px solid #000000;
  padding: 4px 5px;
  vertical-align: middle;
  color: #000000;
}
.moeys-book-scope table.official-table th {
  background-color: #f8fafc;
  font-weight: 700;
  text-align: center;
}
.moeys-book-scope .doc-input {
  background: transparent;
  border: none;
  border-bottom: 1px dotted #4b5563;
  font-family: inherit;
  font-size: inherit;
  color: #000000;
  padding: 1px 4px;
  outline: none;
  transition: background-color 0.15s, border-color 0.15s;
}
.moeys-book-scope .doc-input:hover,
.moeys-book-scope .doc-input:focus {
  background-color: #fef9c3;
  border-bottom-color: #2563eb;
}
.moeys-book-scope .cell-input {
  width: 100%;
  background: transparent;
  border: none;
  font-family: inherit;
  font-size: inherit;
  color: #000000;
  padding: 2px;
  outline: none;
  resize: none;
}
.moeys-book-scope .cell-input:hover,
.moeys-book-scope .cell-input:focus {
  background-color: #fef9c3;
}
.moeys-book-scope .doc-checkbox-label {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  cursor: pointer;
  user-select: none;
  color: #000000;
}
.moeys-book-scope .doc-checkbox {
  appearance: none;
  -webkit-appearance: none;
  width: 15px;
  height: 15px;
  border: 1.5px solid #000000;
  background: #ffffff;
  display: inline-grid;
  place-content: center;
  cursor: pointer;
  flex-shrink: 0;
}
.moeys-book-scope .doc-checkbox::before {
  content: "✓";
  font-size: 12px;
  font-weight: bold;
  color: #000000;
  transform: scale(0);
  transition: 0.1s transform ease-in-out;
  line-height: 1;
}
.moeys-book-scope .doc-checkbox:checked::before {
  transform: scale(1);
}
.moeys-book-scope .cover-outer-border {
  border: 4px double #000000;
  padding: 6px;
  height: 100%;
  min-height: 265mm;
  display: flex;
  flex-direction: column;
}
.moeys-book-scope .cover-inner-border {
  border: 1px solid #000000;
  padding: 24px 28px;
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}
.moeys-book-scope .tabs-scroll::-webkit-scrollbar { height: 6px; }
.moeys-book-scope .tabs-scroll::-webkit-scrollbar-thumb { background: #9ca3af; border-radius: 3px; }
.moeys-book-scope .row-del-btn { opacity: 0.45; transition: opacity 0.15s; }
.moeys-book-scope tr:hover .row-del-btn { opacity: 1; }
`;

interface Props {
  user: UserSession;
  orgInfo: OrgInfo;
  canEdit: boolean;
  qrItems: StatePropertyItem[];
  initialSheetId?: number;
  bookVersion?: number;
  onPushSheet8ToQr: (rows: Array<Record<string, string>>) => Promise<void>;
  onPrintSingleRowQr: (row: Record<string, string>, rowIndex: number) => Promise<void>;
  onPreviewQrForm?: (formId: PropQrFormId, token: string) => void;
}

export function StatePropertyOfficialBook({
  user,
  orgInfo,
  canEdit,
  qrItems,
  initialSheetId,
  bookVersion = 0,
  onPushSheet8ToQr,
  onPrintSingleRowQr,
  onPreviewQrForm,
}: Props) {
  const { notify, confirmAction } = useUi();
  const [currentSheetId, setCurrentSheetId] = useState<number>(initialSheetId || 1);
  const [activeBuildingIdx, setActiveBuildingIdx] = useState<number>(0);
  const [book, setBook] = useState<StatePropertyBookData>(() => buildDefaultBook(orgInfo));
  const [saveStatus, setSaveStatus] = useState<string>('• រួចរាល់');
  const [resetModalOpen, setResetModalOpen] = useState<boolean>(false);
  const [syncingQr, setSyncingQr] = useState<boolean>(false);
  const [refreshingBook, setRefreshingBook] = useState<boolean>(false);

  // QR Code Forms 5–9 Modal state
  const [qrFormsModalOpen, setQrFormsModalOpen] = useState<boolean>(false);
  const [qrImages, setQrImages] = useState<Record<string, string>>({});
  const [rotatingToken, setRotatingToken] = useState<boolean>(false);

  const bookRef = useRef<StatePropertyBookData>(book);
  bookRef.current = book;
  const saveTimerRef = useRef<number | null>(null);
  const sheetsContainerRef = useRef<HTMLDivElement | null>(null);

  const orgInfoRef = useRef(orgInfo);
  orgInfoRef.current = orgInfo;
  const notifyRef = useRef(notify);
  notifyRef.current = notify;

  const mergeWithDefaults = useCallback(
    (raw: Partial<StatePropertyBookData> | null): StatePropertyBookData => {
      const curOrg = orgInfoRef.current;
      const defaults = buildDefaultBook(curOrg);
      if (!raw) return defaults;
      const mergedFields: Record<string, string | boolean> = { ...defaults.fields };
      if (raw.fields && typeof raw.fields === 'object') {
        Object.entries(raw.fields).forEach(([k, v]) => {
          if (v !== '' && v !== undefined && v !== null) mergedFields[k] = v;
        });
      }

      // Migrate buildingSheets or legacy s5_* fields into buildingSheets[]
      let buildingSheets: Array<Record<string, string | boolean>> = [];
      if (Array.isArray(raw.buildingSheets) && raw.buildingSheets.length > 0) {
        buildingSheets = raw.buildingSheets.map((b, i) => ({
          ...buildDefaultBuildingSheet(curOrg, i + 1, raw.buildingSheets!.length),
          ...b,
        }));
      } else {
        const legacySheet = buildDefaultBuildingSheet(curOrg, 1, 1);
        Object.entries(mergedFields).forEach(([k, v]) => {
          if (k.startsWith('s5_')) legacySheet[k] = v;
        });
        buildingSheets = [legacySheet];
      }

      const t = raw.tables || ({} as StatePropertyBookData['tables']);
      return {
        fields: mergedFields,
        buildingSheets,
        tables: {
          s2: Array.isArray(t.s2) && t.s2.length > 0 ? t.s2 : defaults.tables.s2,
          s3: Array.isArray(t.s3) && t.s3.length > 0 ? t.s3 : defaults.tables.s3,
          s6: Array.isArray(t.s6) && t.s6.length > 0 ? t.s6 : defaults.tables.s6,
          s7: Array.isArray(t.s7) && t.s7.length > 0 ? t.s7 : defaults.tables.s7,
          s8: Array.isArray(t.s8) && t.s8.length > 0 ? t.s8 : defaults.tables.s8,
        },
        formQrToken: raw.formQrToken,
        updatedAt: raw.updatedAt,
        updatedBy: raw.updatedBy,
      };
    },
    []
  );

  const loadFromServer = useCallback(
    async (showNotice = false) => {
      if (showNotice) setRefreshingBook(true);
      let localParsed: Partial<StatePropertyBookData> | null = null;
      try {
        const rawLocal = localStorage.getItem(STORAGE_KEY);
        if (rawLocal) localParsed = JSON.parse(rawLocal);
      } catch {
        // ignore bad local JSON
      }

      try {
        const res = await apiGet<{ success: boolean; book?: StatePropertyBookData | null }>(
          '/api/state-properties/book'
        );
        if (res.success && res.book) {
          const merged = mergeWithDefaults(res.book);
          setBook(merged);
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
          } catch {
            // ignore storage quota error
          }
          setActiveBuildingIdx((prev) =>
            Math.min(prev, Math.max(0, (merged.buildingSheets?.length || 1) - 1))
          );
          setSaveStatus('• បានផ្ទុកពីប្រព័ន្ធ');
          if (showNotice) notifyRef.current('បានទាញទិន្នន័យសៀវភៅទ្រព្យសម្បត្តិរដ្ឋថ្មីបំផុតពីម៉ាស៊ីនមេ!', 'success');
          return;
        }
      } catch {
        // fallback to localStorage
      } finally {
        if (showNotice) setRefreshingBook(false);
      }

      if (localParsed) {
        setBook(mergeWithDefaults(localParsed));
      } else {
        setBook(buildDefaultBook(orgInfoRef.current));
      }
    },
    [mergeWithDefaults]
  );

  useEffect(() => {
    void loadFromServer(false);
  }, [loadFromServer, bookVersion]);

  useEffect(() => {
    if (initialSheetId && initialSheetId >= 1 && initialSheetId <= 9) {
      setCurrentSheetId(initialSheetId);
    }
  }, [initialSheetId, bookVersion]);

  const persistBook = useCallback(
    async (dataToSave: StatePropertyBookData, showToastMsg = false) => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(dataToSave));
      } catch {
        // ignore storage quota error
      }
      if (canEdit) {
        try {
          const res = await apiPost<{ success: boolean; message?: string }>('/api/state-properties/book/save', {
            isAdmin: user.isAdmin,
            isLeader: canEdit,
            updatedBy: user.nameKh,
            book: dataToSave,
          });
          if (res.success) {
            setSaveStatus('• បានរក្សាទុក');
            if (showToastMsg) notify('បានរក្សាទុកសៀវភៅទ្រព្យសម្បត្តិរដ្ឋដោយជោគជ័យ!', 'success');
          } else {
            setSaveStatus('• រក្សាទុកក្នុងឧបករណ៍');
            if (showToastMsg) notify(res.message || 'បានរក្សាទុកក្នុងឧបករណ៍!', 'warning');
          }
        } catch {
          setSaveStatus('• រក្សាទុកក្នុងឧបករណ៍');
          if (showToastMsg) notify('បានរក្សាទុកក្នុងឧបករណ៍ (មិនអាចភ្ជាប់ម៉ាស៊ីនមេ)!', 'warning');
        }
      } else {
        setSaveStatus('• រក្សាទុកក្នុងឧបករណ៍');
        if (showToastMsg) notify('បានរក្សាទុកទិន្នន័យដោយជោគជ័យ!', 'success');
      }
    },
    [canEdit, notify, user.isAdmin, user.nameKh]
  );

  const scheduleAutoSave = useCallback(
    (nextBook: StatePropertyBookData) => {
      setSaveStatus('• កំពុងរក្សាទុក...');
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = window.setTimeout(() => {
        void persistBook(nextBook, false);
      }, 550);
    },
    [persistBook]
  );

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, []);

  const getField = (key: string): string => {
    const v = book.fields[key];
    return typeof v === 'string' ? v : '';
  };

  const getBool = (key: string): boolean => Boolean(book.fields[key]);

  const setField = (key: string, value: string | boolean) => {
    setBook((prev) => {
      const nextFields: Record<string, string | boolean> = { ...prev.fields, [key]: value };
      const next: StatePropertyBookData = { ...prev, fields: nextFields };
      scheduleAutoSave(next);
      return next;
    });
  };

  // Multi-Building Sheet helpers (Sheet 5: 6-សលាកប័ត្រលម្អិតអំពីអគារ -> 1 sheet = 1 building)
  const buildingSheets = useMemo(() => {
    if (Array.isArray(book.buildingSheets) && book.buildingSheets.length > 0) {
      return book.buildingSheets;
    }
    return [buildDefaultBuildingSheet(orgInfo, 1, 1)];
  }, [book.buildingSheets, orgInfo]);

  const setBuildingField = (bIdx: number, key: string, value: string | boolean) => {
    setBook((prev) => {
      const currentList =
        Array.isArray(prev.buildingSheets) && prev.buildingSheets.length > 0
          ? [...prev.buildingSheets]
          : [buildDefaultBuildingSheet(orgInfo, 1, 1)];
      const cur = { ...(currentList[bIdx] || buildDefaultBuildingSheet(orgInfo, bIdx + 1, currentList.length)) };
      cur[key] = value;
      if (key === 's5_width' || key === 's5_length') {
        const w = parseFlexibleNumber(key === 's5_width' ? value : cur.s5_width);
        const l = parseFlexibleNumber(key === 's5_length' ? value : cur.s5_length);
        if (w > 0 && l > 0) {
          const area = w * l;
          cur.s5_area = Number.isInteger(area) ? String(area) : area.toFixed(2);
        }
      }
      currentList[bIdx] = cur;
      const next: StatePropertyBookData = { ...prev, buildingSheets: currentList };
      scheduleAutoSave(next);
      return next;
    });
  };

  const addBuildingSheet = (duplicateFromIdx?: number) => {
    setBook((prev) => {
      const currentList =
        Array.isArray(prev.buildingSheets) && prev.buildingSheets.length > 0
          ? [...prev.buildingSheets]
          : [buildDefaultBuildingSheet(orgInfo, 1, 1)];
      const nextTotal = currentList.length + 1;
      const totalKh = toKhmerNum(nextTotal);
      const baseSheet: Record<string, string | boolean> =
        typeof duplicateFromIdx === 'number' && currentList[duplicateFromIdx]
          ? { ...currentList[duplicateFromIdx] }
          : {
              ...buildDefaultBuildingSheet(orgInfo, nextTotal, nextTotal),
              s5_province: String(currentList[0]?.s5_province || ''),
              s5_type: String(currentList[0]?.s5_type || 'រប'),
              s5_district: String(currentList[0]?.s5_district || ''),
              s5_school: String(currentList[0]?.s5_school || ''),
              s5_land_no: String(currentList[0]?.s5_land_no || ''),
              s5_loc_prov: String(currentList[0]?.s5_loc_prov || ''),
              s5_loc_dist: String(currentList[0]?.s5_loc_dist || ''),
            };
      baseSheet.s5_bldg_no1 = toKhmerNum(nextTotal);
      baseSheet.s5_bldg_no2 = totalKh;

      const updatedList = [...currentList, baseSheet].map((b) => ({
        ...b,
        s5_bldg_no2: totalKh,
      }));
      const next: StatePropertyBookData = { ...prev, buildingSheets: updatedList };
      scheduleAutoSave(next);
      setActiveBuildingIdx(updatedList.length - 1);
      return next;
    });
    notify('បានបន្ថែមសន្លឹកសលាកប័ត្រអគារថ្មីជោគជ័យ!', 'success');
  };

  const removeBuildingSheet = (bIdx: number) => {
    if (buildingSheets.length <= 1) {
      notify('ត្រូវរក្សាទុកយ៉ាងហោចណាស់ ១ សន្លឹកអគារ!', 'warning');
      return;
    }
    setBook((prev) => {
      const currentList = [...(prev.buildingSheets || [])].filter((_, idx) => idx !== bIdx);
      const totalKh = toKhmerNum(currentList.length);
      const renumbered = currentList.map((b, i) => ({
        ...b,
        s5_bldg_no1: toKhmerNum(i + 1),
        s5_bldg_no2: totalKh,
      }));
      const next: StatePropertyBookData = { ...prev, buildingSheets: renumbered };
      scheduleAutoSave(next);
      return next;
    });
    setActiveBuildingIdx((prev) => Math.max(0, Math.min(prev, buildingSheets.length - 2)));
    notify('បានលុបសន្លឹកអគារនេះរួចរាល់!', 'info');
  };

  // Build QR Form URLs & generate QR data URLs when QR modal opens
  const buildFormQrUrl = useCallback(
    (formId: PropQrFormId | 'all') => {
      const origin = typeof window !== 'undefined' ? window.location.origin : '';
      const token = book.formQrToken || '';
      return `${origin}/?propform=${encodeURIComponent(formId)}&token=${encodeURIComponent(token)}`;
    },
    [book.formQrToken]
  );

  useEffect(() => {
    if (!qrFormsModalOpen) return;
    let alive = true;
    const gen = async () => {
      const nextImgs: Record<string, string> = {};
      for (const card of QR_FORM_CARDS) {
        try {
          nextImgs[card.id] = await QRCode.toDataURL(buildFormQrUrl(card.id), {
            width: 240,
            margin: 1,
            errorCorrectionLevel: 'M',
            color: { dark: '#0f172a', light: '#ffffff' },
          });
        } catch {
          nextImgs[card.id] = '';
        }
      }
      if (alive) setQrImages(nextImgs);
    };
    void gen();
    return () => {
      alive = false;
    };
  }, [qrFormsModalOpen, buildFormQrUrl]);

  const handleRotateQrToken = async () => {
    if (!canEdit) {
      notify('មានតែគណៈគ្រប់គ្រង ឬ Admin ប៉ុណ្ណោះដែលអាចប្តូរកូដ QR សុវត្ថិភាពបាន!', 'warning');
      return;
    }
    setRotatingToken(true);
    try {
      const res = await apiPost<{ success: boolean; formQrToken?: string; message?: string }>(
        '/api/state-properties/book/rotate-token',
        { isAdmin: user.isAdmin, isLeader: canEdit }
      );
      if (res.success && res.formQrToken) {
        setBook((prev) => ({ ...prev, formQrToken: res.formQrToken }));
        notify(res.message || 'បានប្តូរកូដ QR សុវត្ថិភាពថ្មីជោគជ័យ!', 'success');
      } else {
        notify(res.message || 'មិនអាចប្តូរកូដ QR បានទេ!', 'error');
      }
    } finally {
      setRotatingToken(false);
    }
  };

  const handlePrintQrFormsPosterA4 = async () => {
    const cardsHtml = QR_FORM_CARDS.map((c) => {
      const img = qrImages[c.id] || '';
      return `
        <div class="qr-box">
          <div class="qr-badge" style="background:${c.color};">${escapePrintHtml(c.badge)}</div>
          <div class="qr-title">${escapePrintHtml(c.title)}</div>
          ${img ? `<img src="${img}" alt="QR" class="qr-img" />` : ''}
          <div class="qr-desc">${escapePrintHtml(c.desc)}</div>
        </div>
      `;
    }).join('');

    const htmlDoc = `<!DOCTYPE html><html lang="km"><head><meta charset="utf-8" />
      <title>QR បំពេញទិន្នន័យទ្រព្យសម្បត្តិរដ្ឋ (តារាងទី ៥ – ៩)</title>
      <link href="https://fonts.googleapis.com/css2?family=Moul&family=Siemreap&display=swap" rel="stylesheet" />
      <style>
        @page { size: A4 portrait; margin: 10mm; }
        * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
        body { margin: 0; font-family: 'Khmer OS Siemreap', 'Siemreap', serif; color: #0f172a; }
        .hdr { text-align: center; margin-bottom: 10px; border-bottom: 2px solid #1e3a8a; padding-bottom: 8px; }
        .hdr-moul { font-family: 'Khmer OS Muol Light', 'Khmer OS Moul Light', 'Moul', serif; font-weight: normal; font-size: 16px; color: #1e3a8a; }
        .hdr-sub { font-size: 12px; color: #334155; margin-top: 2px; }
        .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; }
        .qr-box { border: 1.5px solid #cbd5e1; border-radius: 10px; padding: 10px; text-align: center; page-break-inside: avoid; }
        .qr-badge { display: inline-block; color: #fff; font-size: 11px; font-weight: 700; padding: 2px 12px; border-radius: 999px; margin-bottom: 4px; }
        .qr-title { font-size: 12px; font-weight: 700; color: #0f172a; margin-bottom: 6px; min-height: 28px; display: flex; align-items: center; justify-content: center; }
        .qr-img { width: 42mm; height: 42mm; display: block; margin: 0 auto 6px; }
        .qr-desc { font-size: 10px; color: #475569; line-height: 1.4; }
      </style></head><body>
        <div class="hdr">
          <div class="hdr-moul">QR Code បំពេញទិន្នន័យបញ្ជីសារពើភណ្ឌទ្រព្យសម្បត្តិរដ្ឋ (តារាងទី ៥ – ៩)</div>
          <div class="hdr-sub">${escapePrintHtml(orgInfo.orgName || '')} — សូមស្កែន QR Code តាមតារាងនីមួយៗ ដើម្បីបំពេញទិន្នន័យចូលប្រព័ន្ធផ្ទាល់</div>
        </div>
        <div class="grid">${cardsHtml}</div>
      </body></html>`;

    const iframe = document.createElement('iframe');
    iframe.setAttribute('aria-hidden', 'true');
    iframe.style.position = 'fixed';
    iframe.style.left = '-9999px';
    iframe.style.width = '210mm';
    iframe.style.height = '297mm';
    iframe.style.border = '0';
    document.body.appendChild(iframe);
    const win = iframe.contentWindow;
    const doc = iframe.contentDocument || win?.document;
    if (!doc || !win) {
      document.body.removeChild(iframe);
      return;
    }
    doc.open();
    doc.write(htmlDoc);
    doc.close();
    await new Promise<void>((resolve) => setTimeout(resolve, 450));
    win.focus();
    win.print();
    setTimeout(() => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    }, 2500);
  };

  const updateTableCell = (
    tableKey: 's2' | 's3' | 's6' | 's7' | 's8',
    rowIndex: number,
    colKey: string,
    value: string
  ) => {
    setBook((prev) => {
      const nextRows = prev.tables[tableKey].map((r, idx) =>
        idx === rowIndex ? { ...r, [colKey]: value } : r
      );
      const next: StatePropertyBookData = {
        ...prev,
        tables: { ...prev.tables, [tableKey]: nextRows },
      };
      scheduleAutoSave(next);
      return next;
    });
  };

  const addRowToCurrentSheet = () => {
    const map: Record<number, 's2' | 's3' | 's6' | 's7' | 's8'> = {
      2: 's2',
      3: 's3',
      6: 's6',
      7: 's7',
      8: 's8',
    };
    const tKey = map[currentSheetId];
    if (!tKey) return;
    setBook((prev) => {
      const idx = prev.tables[tKey].length + 1;
      let newRow: Record<string, string>;
      if (tKey === 's2') {
        newRow = { c1: '', c2: '', c3: '', c4: toKhmerNum(idx), c5: '' };
      } else if (tKey === 's3') {
        newRow = {
          c1: toKhmerNum(idx),
          c2: '',
          c3: '',
          c4: '',
          c5: '',
          c6: '',
          c7: '',
          c8: '',
          c9: '',
          c10: '',
          c11: '',
          c12: '',
          c13: '',
        };
      } else if (tKey === 's6') {
        newRow = {
          c1: toKhmerNum(idx),
          c2: '',
          c3: '',
          c4: '',
          c5: '',
          c6: '',
          c7: '',
          c8: '',
          c9: '',
        };
      } else if (tKey === 's7') {
        newRow = {
          c1: toKhmerNum(idx),
          c2: '',
          c3: '',
          c4: '',
          id_maker: '',
          id_model: '',
          ch_year: '',
          ch_hp: '',
          ch_chassis: '',
          ch_engine: '',
          ch_plate: '',
          ch_other: '',
          c7: '',
          c8: '',
          c9: '',
          c10: '',
        };
      } else {
        newRow = {
          c1: toKhmerNum(idx),
          c2: '',
          c3: '',
          c4: '',
          c5: '',
          c6: '',
          c7: '',
          c8: '',
          c9: '',
          c10: '',
          c11: '',
          c12: '',
          c13: '',
        };
      }
      const next: StatePropertyBookData = {
        ...prev,
        tables: { ...prev.tables, [tKey]: [...prev.tables[tKey], newRow] },
      };
      scheduleAutoSave(next);
      return next;
    });
  };

  const removeTableRow = (tableKey: 's2' | 's3' | 's6' | 's7' | 's8', rowIndex: number) => {
    setBook((prev) => {
      if (prev.tables[tableKey].length <= 1) {
        notify('ត្រូវរក្សាទុកយ៉ាងហោចណាស់ ១ ជួរក្នុងតារាង។', 'warning');
        return prev;
      }
      const nextRows = prev.tables[tableKey].filter((_, idx) => idx !== rowIndex);
      const next: StatePropertyBookData = {
        ...prev,
        tables: { ...prev.tables, [tableKey]: nextRows },
      };
      scheduleAutoSave(next);
      return next;
    });
  };

  const sheet8Totals = useMemo(() => {
    let totalQty = 0;
    let totalPrice = 0;
    book.tables.s8.forEach((r) => {
      totalQty += parseFlexibleNumber(r.c8);
      totalPrice += parseFlexibleNumber(r.c9);
    });
    return { totalQty, totalPrice };
  }, [book.tables.s8]);

  const handleConfirmResetAll = async () => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    const fresh = buildDefaultBook(orgInfo);
    setBook(fresh);
    setResetModalOpen(false);
    await persistBook(fresh, false);
    notify('បានលុបទិន្នន័យ និងត្រឡប់ទៅទម្រង់ដើមវិញរួចរាល់។', 'success');
  };

  // Pull QR Asset Registry items -> Sheet 8 (9-តារាងសម្ភារៈ និងសង្ហារឹម)
  const handlePullFromQrRegistry = () => {
    if (qrItems.length === 0) {
      notify('មិនទាន់មានទិន្នន័យក្នុងបញ្ជី QR សម្ភារៈទេ!', 'warning');
      return;
    }
    const mappedRows: Array<Record<string, string>> = qrItems.map((it, idx) => ({
      c1: toKhmerNum(idx + 1),
      c2: it.category || '',
      c3: it.description || '',
      c4: it.useDate || '',
      c5: it.manufacturer || '',
      c6: it.modelName || '',
      c7: it.serialNumber || '',
      c8: String(it.quantity ?? 1),
      c9: String(it.valueRiels ?? 0),
      c10: it.condition || 'ល្អ',
      c11: it.source || '',
      c12: it.assignedUser || '',
      c13: it.assetTag || '',
    }));
    setBook((prev) => {
      const next: StatePropertyBookData = {
        ...prev,
        tables: { ...prev.tables, s8: mappedRows },
      };
      void persistBook(next, false);
      return next;
    });
    notify(`បានទាញសម្ភារៈ ${toKhmerNum(mappedRows.length)} មុខចូលក្នុងសន្លឹកទី ៨ រួចរាល់!`, 'success');
  };

  // Push Sheet 8 rows -> QR Asset Registry
  const handlePushToQrRegistry = async () => {
    const filledRows = book.tables.s8.filter((r) => String(r.c3 || '').trim().length > 0);
    if (filledRows.length === 0) {
      notify('សូមបំពេញបរិយាយសម្ភារៈយ៉ាងតិច ១ ជួរក្នុងសន្លឹកទី ៨ ជាមុនសិន!', 'warning');
      return;
    }
    setSyncingQr(true);
    try {
      await onPushSheet8ToQr(filledRows);
    } finally {
      setSyncingQr(false);
    }
  };

  // Export Multi-Sheet Excel (.xlsx)
  const handleExportBookExcel = () => {
    const wb = XLSX.utils.book_new();
    const s2Rows = book.tables.s2.map((r) => ({
      'លេខ (៣)': r.c1 || '',
      'ឈ្មោះការិយាល័យប្រើប្រាស់ (៤)': r.c2 || '',
      'ប្រភេទ (៥)': r.c3 || '',
      'ល.រ (៦)': r.c4 || '',
      'ឈ្មោះ (៧)': r.c5 || '',
    }));
    const s3Rows = book.tables.s3.map((r) => ({
      'ល.រ (៣)': r.c1 || '',
      'ការប្រើប្រាស់ដី (៤)': r.c2 || '',
      'ផ្ទៃក្រឡា ម២ (៥)': r.c3 || '',
      'លេខសុរិយោដី (៦)': r.c4 || '',
      'តម្លៃសរុបដី (៧)': r.c5 || '',
      'ផ្សេងៗ (៨)': r.c6 || '',
      'ទំនេរ (៩)': r.c7 || '',
      'ទីតាំង (១០)': r.c8 || '',
      'ចំនួនអគារ (១១)': r.c9 || '',
      'លេខរៀងអគារ (១២)': r.c10 || '',
      'ការប្រើប្រាស់អគារ (១៣)': r.c11 || '',
      'តម្លៃសរុបអគារ (១៤)': r.c12 || '',
      'ទំនេរអគារ (១៥)': r.c13 || '',
    }));
    const s6Rows = book.tables.s6.map((r) => ({
      'ល.រ (៣)': r.c1 || '',
      'បរិយាយ (៤)': r.c2 || '',
      'ឈ្មោះអ្នកផលិត (៥)': r.c3 || '',
      'ថ្ងៃខែឆ្នាំប្រើប្រាស់ (៦)': r.c4 || '',
      'តម្លៃ (រៀល) (៧)': r.c5 || '',
      'ស្ថានភាព (៨)': r.c6 || '',
      'ទីតាំងស្ថិតនៅ (៩)': r.c7 || '',
      'លេខដី (១០)': r.c8 || '',
      'លេខអគារ (១១)': r.c9 || '',
    }));
    const s7Rows = book.tables.s7.map((r) => ({
      'ល.រ (៣)': r.c1 || '',
      'តាមប្រភេទ (៤)': r.c2 || '',
      'បរិយាយ (៥)': r.c3 || '',
      'ថ្ងៃខែឆ្នាំប្រើប្រាស់ (៦)': r.c4 || '',
      'ឈ្មោះអ្នកផលិត': r.id_maker || '',
      'ឈ្មោះសម្គាល់': r.id_model || '',
      'ថ្ងៃខែឆ្នាំធ្វើ': r.ch_year || '',
      'កម្លាំង(សេះ)': r.ch_hp || '',
      'លេខតួ': r.ch_chassis || '',
      'លេខម៉ាស៊ីន': r.ch_engine || '',
      'ផ្លាកលេខ': r.ch_plate || '',
      'ផ្សេងៗ': r.ch_other || '',
      'តំលៃ (រៀល) (៩)': r.c7 || '',
      'ស្ថានភាព (១០)': r.c8 || '',
      'ប្រភព': r.c9 || '',
      'អ្នកប្រើប្រាស់': r.c10 || '',
    }));
    const s8Rows = book.tables.s8.map((r) => ({
      'ល.រ (៣)': r.c1 || '',
      'តាមប្រភេទ (៤)(ក)': r.c2 || '',
      'បរិយាយ (៥)': r.c3 || '',
      'ថ្ងៃខែឆ្នាំប្រើប្រាស់ (៦)': r.c4 || '',
      'ឈ្មោះអ្នកផលិត': r.c5 || '',
      'ឈ្មោះសំគាល់': r.c6 || '',
      'លេខតាមធុន': r.c7 || '',
      'បរិមាណ (៨)': r.c8 || '',
      'តម្លៃ (រៀល) (៩)': r.c9 || '',
      'ស្ថានភាព (១០)(ខ)': r.c10 || '',
      'ប្រភព': r.c11 || '',
      'អ្នកប្រើប្រាស់': r.c12 || '',
      'ស្លាកសំគាល់លើសម្ភារៈ': r.c13 || '',
    }));
    const s5BuildingRows = buildingSheets.map((b, i) => ({
      'សន្លឹកអគារទី': toKhmerNum(i + 1),
      'លើដីលេខ(១)': String(b.s5_land_no || ''),
      'អគារលេខ(២)': String(b.s5_bldg_no1 || ''),
      'សរុប/(៣)': String(b.s5_bldg_no2 || ''),
      'អាសយដ្ឋាន(៥)': String(b.s5_loc_addr || ''),
      'ទទឹង ម៉ែត្រ(៦)': String(b.s5_width || ''),
      'បណ្តោយ ម៉ែត្រ': String(b.s5_length || ''),
      'ផ្ទៃក្រឡា ម២(៧)': String(b.s5_area || ''),
      'តម្លៃសរុប រៀល(៨)': String(b.s5_total_value || ''),
      'លេខសុរិយោដី(១០)': String(b.s5_cadastral || ''),
      'សាងសង់(១១)': String(b.s5_build_start || ''),
      'បញ្ចប់(១២)': String(b.s5_build_end || ''),
      'ប្រើប្រាស់(១៣)': String(b.s5_use_date || ''),
      'ចំនួនជាន់(១៤)': String(b.s5_floors || ''),
      'បរិយាយជាន់(១៥)': String(b.s5_floor_desc || ''),
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(s2Rows), '2-អង្គភាព');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(s3Rows), '4-ដីនិងអគារ');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(s5BuildingRows), '6-សលាកប័ត្រអគារ');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(s6Rows), '7-បច្ចេកទេស');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(s7Rows), '8-យានយន្ត');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(s8Rows), '9-សម្ភារៈនិងសង្ហារឹម');
    XLSX.writeFile(wb, `state_property_moeys_book_${getTodayYMDLocal()}.xlsx`);
    notify('បានទាញយកឯកសារ Excel បញ្ជីសារពើភណ្ឌទាំងអស់ជោគជ័យ!', 'success');
    if (canEdit) {
      void confirmClearModuleAfterExport({
        moduleKey: 'state_property',
        moduleLabel: 'សៀវភៅទ្រព្យសម្បត្តិរដ្ឋ (៩ សន្លឹក)',
        user,
        auth: { isAdmin: user.isAdmin, canManage: canEdit },
        confirmAction,
        notify,
        onCleared: () => {
          if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
          try {
            localStorage.removeItem(STORAGE_KEY);
          } catch {
            // ignore storage error
          }
          setBook(buildDefaultBook(orgInfoRef.current));
          setSaveStatus('• បានសម្អាត');
        },
      });
    }
  };

  // Clone live DOM values into HTML string for 100% faithful A4 iframe printing
  const printSheetsViaIframe = async (mode: 'current' | 'all-buildings' | 'all') => {
    const container = sheetsContainerRef.current;
    if (!container) return;

    let targetSections: HTMLElement[] = [];
    if (mode === 'all') {
      targetSections = Array.from(container.querySelectorAll<HTMLElement>('section[data-sheet-id]'));
    } else if (mode === 'all-buildings') {
      targetSections = Array.from(container.querySelectorAll<HTMLElement>('section[data-sheet-id="5"]'));
    } else if (currentSheetId === 5) {
      targetSections = Array.from(
        container.querySelectorAll<HTMLElement>(
          `section[data-sheet-id="5"][data-building-idx="${activeBuildingIdx}"]`
        )
      );
    } else {
      targetSections = Array.from(
        container.querySelectorAll<HTMLElement>(`section[data-sheet-id="${currentSheetId}"]`)
      );
    }

    if (targetSections.length === 0) return;

    // Serialize each section while freezing live input/textarea values & checkbox checked state
    const serializedHtml = targetSections
      .map((sec) => {
        const clone = sec.cloneNode(true) as HTMLElement;
        clone.classList.add('active');
        const origInputs = sec.querySelectorAll('input, textarea');
        const cloneInputs = clone.querySelectorAll('input, textarea');
        origInputs.forEach((origEl, i) => {
          const cloneEl = cloneInputs[i];
          if (!cloneEl) return;
          if (origEl instanceof HTMLInputElement) {
            if (origEl.type === 'checkbox') {
              if (origEl.checked) cloneEl.setAttribute('checked', 'checked');
              else cloneEl.removeAttribute('checked');
            } else {
              cloneEl.setAttribute('value', origEl.value);
            }
          } else if (origEl instanceof HTMLTextAreaElement) {
            cloneEl.textContent = origEl.value;
          }
        });
        return clone.outerHTML;
      })
      .join('\n');

    const activeDef = SHEETS.find((s) => s.id === currentSheetId);
    const pageRule =
      mode === 'all'
        ? `
        @page { size: A4; margin: 0; }
        @page moeys-portrait { size: A4 portrait; margin: 0; }
        @page moeys-landscape { size: A4 landscape; margin: 0; }
        .paper-portrait { page: moeys-portrait; }
        .paper-landscape { page: moeys-landscape; }
      `
        : mode === 'all-buildings'
        ? `@page { size: A4 portrait; margin: 0; }`
        : `@page { size: A4 ${activeDef?.orientation || 'portrait'}; margin: 0; }`;

    // Grab host stylesheets so Tailwind utility classes used in the 9 sheets work 100% identically inside the iframe
    const hostStyles = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'))
      .map((el) => el.outerHTML)
      .join('\n');

    const htmlDoc = `<!DOCTYPE html>
<html lang="km">
<head>
  <meta charset="UTF-8" />
  <title>បញ្ជីសារពើភណ្ឌទ្រព្យសម្បត្តិរដ្ឋ - សាលារៀន</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Moul&family=Siemreap&display=swap" rel="stylesheet" />
  ${hostStyles}
  <style>
    ${OFFICIAL_SCOPED_CSS}
    ${pageRule}
    html, body {
      margin: 0 !important;
      padding: 0 !important;
      background: #ffffff !important;
      color: #000000 !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .moeys-book-scope { background: #ffffff !important; }
    .moeys-book-scope .sheet-wrapper {
      display: block !important;
      padding: 0 !important;
      margin: 0 !important;
      overflow: visible !important;
    }
    .moeys-book-scope .paper {
      box-shadow: none !important;
      margin: 0 !important;
      page-break-after: always;
      break-after: page;
    }
    .moeys-book-scope .sheet-wrapper:last-child .paper {
      page-break-after: auto;
      break-after: auto;
    }
    .no-print, .print-hide-col { display: none !important; }
    .doc-input, .cell-input { background: transparent !important; }
    .doc-input::placeholder, .cell-input::placeholder { color: transparent !important; }
  </style>
</head>
<body class="font-body moeys-book-scope">
  ${serializedHtml}
</body>
</html>`;

    const iframe = document.createElement('iframe');
    iframe.setAttribute('aria-hidden', 'true');
    iframe.style.position = 'fixed';
    iframe.style.left = '-9999px';
    iframe.style.top = '0';
    iframe.style.width = '297mm';
    iframe.style.height = '210mm';
    iframe.style.border = '0';
    iframe.style.opacity = '0';
    document.body.appendChild(iframe);
    const win = iframe.contentWindow;
    const doc = iframe.contentDocument || win?.document;
    if (!doc || !win) {
      document.body.removeChild(iframe);
      return;
    }
    doc.open();
    doc.write(htmlDoc);
    doc.close();
    try {
      await Promise.race([
        (doc as any).fonts?.ready || Promise.resolve(),
        new Promise<void>((resolve) => setTimeout(resolve, 1400)),
      ]);
    } catch {
      // ignore font wait errors
    }
    await new Promise<void>((resolve) => setTimeout(resolve, 250));
    win.focus();
    win.print();
    setTimeout(() => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    }, 3000);
  };

  const activeSheetDef = SHEETS.find((s) => s.id === currentSheetId);

  return (
    <div className="moeys-book-scope rounded-2xl overflow-hidden border border-slate-300 shadow-sm">
      <style>{OFFICIAL_SCOPED_CSS}</style>

      {/* Top Sticky Toolbar (Exact Official Dark Header + Tabs) */}
      <header className="no-print sticky top-0 z-30 bg-slate-900 text-white shadow-lg border-b border-slate-700">
        <div className="max-w-full mx-auto px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center font-moul text-sm shadow shrink-0">
              បស
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-bold leading-tight text-white">
                បញ្ជីសារពើភណ្ឌទ្រព្យសម្បត្តិរដ្ឋ (សាលារៀន)
              </h1>
              <p className="text-[11px] text-slate-300 flex items-center gap-2">
                <span>ក្រសួងអប់រំ យុវជន និងកីឡា</span>
                <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold">
                  {saveStatus}
                </span>
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
            {activeSheetDef?.hasTable && (
              <button
                type="button"
                onClick={addRowToCurrentSheet}
                className="inline-flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-500 text-white px-3 py-1.5 rounded-lg font-medium transition shadow-sm"
              >
                <span>＋</span> បន្ថែមជួរ
              </button>
            )}
            {currentSheetId === 5 && (
              <button
                type="button"
                onClick={() => addBuildingSheet()}
                className="inline-flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-500 text-white px-3 py-1.5 rounded-lg font-medium transition shadow-sm"
              >
                <span>🏢＋</span> បន្ថែមសន្លឹកអគារ ({toKhmerNum(buildingSheets.length)})
              </button>
            )}
            <button
              type="button"
              onClick={() => setQrFormsModalOpen(true)}
              className="inline-flex items-center gap-1.5 bg-violet-600 hover:bg-violet-500 text-white px-3 py-1.5 rounded-lg font-medium transition shadow-sm"
              title="បង្កើត QR Code សម្រាប់បំពេញទិន្នន័យតារាងទី ៥, ៦, ៧, ៨ និង ៩"
            >
              <span>📱</span> QR បំពេញទិន្នន័យ (5–9)
            </button>
            <button
              type="button"
              disabled={refreshingBook}
              onClick={() => void loadFromServer(true)}
              className="inline-flex items-center gap-1.5 bg-slate-700 hover:bg-slate-600 text-white px-2.5 py-1.5 rounded-lg font-medium transition shadow-sm disabled:opacity-60"
              title="ទាញទិន្នន័យថ្មីបំផុតដែលបានបញ្ជូនតាម QR"
            >
              <span>🔄</span> {refreshingBook ? '...' : 'ទាញថ្មី'}
            </button>
            {currentSheetId === 8 && (
              <>
                <button
                  type="button"
                  onClick={handlePullFromQrRegistry}
                  className="inline-flex items-center gap-1.5 bg-cyan-600 hover:bg-cyan-500 text-white px-3 py-1.5 rounded-lg font-medium transition shadow-sm"
                  title="ទាញទិន្នន័យសម្ភារៈពីផ្ទាំង QR Code មកបញ្ចូលក្នុងសន្លឹកទី ៨"
                >
                  <span>🔄</span> ទាញពីបញ្ជី QR ({toKhmerNum(qrItems.length)})
                </button>
                <button
                  type="button"
                  disabled={syncingQr}
                  onClick={handlePushToQrRegistry}
                  className="inline-flex items-center gap-1.5 bg-amber-600 hover:bg-amber-500 text-white px-3 py-1.5 rounded-lg font-medium transition shadow-sm disabled:opacity-60"
                  title="បញ្ជូនសម្ភារៈពីសន្លឹកទី ៨ ទៅបង្កើតស្លាក QR Code"
                >
                  <span>🏷️</span> {syncingQr ? 'កំពុងផ្ទេរ...' : 'ផ្ទេរទៅបង្កើត QR'}
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => void persistBook(bookRef.current, true)}
              className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1.5 rounded-lg font-medium transition shadow-sm"
            >
              <span>💾</span> រក្សាទុកទិន្នន័យ
            </button>
            <button
              type="button"
              onClick={handleExportBookExcel}
              className="inline-flex items-center gap-1.5 bg-teal-600 hover:bg-teal-500 text-white px-3 py-1.5 rounded-lg font-medium transition shadow-sm"
            >
              <span>📊</span> Excel
            </button>
            <button
              type="button"
              onClick={() => setResetModalOpen(true)}
              className="inline-flex items-center gap-1.5 bg-rose-600 hover:bg-rose-500 text-white px-3 py-1.5 rounded-lg font-medium transition shadow-sm"
            >
              <span>🗑️</span> លុបទិន្នន័យ
            </button>
            <div className="h-5 w-px bg-slate-700 hidden sm:block" />
            <button
              type="button"
              onClick={() => void printSheetsViaIframe('current')}
              className="inline-flex items-center gap-1.5 bg-sky-600 hover:bg-sky-500 text-white px-3 py-1.5 rounded-lg font-medium transition shadow-sm"
            >
              <span>🖨️</span> បោះពុម្ពសន្លឹកនេះ
            </button>
            <button
              type="button"
              onClick={() => void printSheetsViaIframe('all')}
              className="inline-flex items-center gap-1.5 bg-slate-700 hover:bg-slate-600 text-white px-3 py-1.5 rounded-lg font-medium transition shadow-sm border border-slate-600"
            >
              <span>📚</span> បោះពុម្ពទាំងអស់
            </button>
          </div>
        </div>

        {/* Sheet Tabs Bar */}
        <nav className="bg-slate-800 border-t border-slate-700 px-3 pt-1.5 flex items-center gap-1 overflow-x-auto tabs-scroll">
          {SHEETS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setCurrentSheetId(s.id)}
              className={`px-3 py-2 text-xs whitespace-nowrap rounded-t-lg font-medium transition border-b-2 ${
                s.id === currentSheetId
                  ? 'bg-white text-slate-900 border-blue-500 font-bold'
                  : 'text-slate-300 hover:text-white hover:bg-slate-700/70 border-transparent'
              }`}
            >
              {s.name}
              {s.id === 5 && buildingSheets.length > 1 ? ` (${toKhmerNum(buildingSheets.length)} អគារ)` : ''}
            </button>
          ))}
        </nav>

        {/* Sub-bar for Sheet 5: Multi-Building Selector (1 Sheet = 1 Building) */}
        {currentSheetId === 5 && (
          <div className="bg-indigo-950/90 border-t border-indigo-800 px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-indigo-200 font-bold mr-1">🏢 សន្លឹកអគារ (១សន្លឹក = ១អគារ)៖</span>
              {buildingSheets.map((b, bIdx) => (
                <button
                  key={bIdx}
                  type="button"
                  onClick={() => setActiveBuildingIdx(bIdx)}
                  className={`px-2.5 py-1 rounded-lg font-bold transition ${
                    activeBuildingIdx === bIdx
                      ? 'bg-white text-indigo-950 shadow'
                      : 'bg-indigo-900/80 text-indigo-100 hover:bg-indigo-800'
                  }`}
                >
                  អគារទី {toKhmerNum(bIdx + 1)}
                  {b.s5_area ? ` · ${String(b.s5_area)}ម²` : ''}
                </button>
              ))}
              <button
                type="button"
                onClick={() => addBuildingSheet()}
                className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold"
              >
                ＋ បន្ថែមសន្លឹកអគារ
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => addBuildingSheet(activeBuildingIdx)}
                className="px-2.5 py-1 rounded-lg bg-indigo-800 hover:bg-indigo-700 text-indigo-100 font-semibold"
                title="ចម្លងទិន្នន័យសន្លឹកអគារនេះបង្កើតជាសន្លឹកអគារថ្មី"
              >
                📋 ចម្លងសន្លឹកនេះ
              </button>
              <button
                type="button"
                onClick={() => void printSheetsViaIframe('all-buildings')}
                className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold"
              >
                🖨️ បោះពុម្ពអគារទាំងអស់ ({toKhmerNum(buildingSheets.length)})
              </button>
              {buildingSheets.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeBuildingSheet(activeBuildingIdx)}
                  className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold"
                >
                  ✕ លុបអគារទី {toKhmerNum(activeBuildingIdx + 1)}
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      {/* All 9 Official A4 Paper Sheets */}
      <div ref={sheetsContainerRef}>
        {/* ===================================================================== */}
        {/* SHEET 1: 1-គម្របមុខ (Cover Page - A4 Portrait)                        */}
        {/* ===================================================================== */}
        <section
          data-sheet-id="1"
          data-orientation="portrait"
          className={`sheet-wrapper ${currentSheetId === 1 ? 'active' : ''}`}
        >
          <div className="paper paper-portrait">
            <div className="cover-outer-border">
              <div className="cover-inner-border">
                {/* Top Header */}
                <div>
                  <div className="text-center mb-6">
                    <div className="font-moul text-lg tracking-wide">ព្រះរាជាណាចក្រកម្ពុជា</div>
                    <div className="font-moul text-base mt-1.5">ជាតិ សាសនា ព្រះមហាក្សត្រ</div>
                    <div className="flex justify-center items-center mt-2">
                      <svg width="160" height="18" viewBox="0 0 160 18" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M5 9H55M105 9H155" stroke="#000" strokeWidth="1.2" />
                        <path d="M80 2L87 9L80 16L73 9L80 2Z" stroke="#000" strokeWidth="1.2" fill="#fff" />
                        <circle cx="80" cy="9" r="2.2" fill="#000" />
                        <circle cx="64" cy="9" r="2" fill="#000" />
                        <circle cx="96" cy="9" r="2" fill="#000" />
                      </svg>
                    </div>
                  </div>

                  {/* Top Left School Hierarchy */}
                  <div className="text-left space-y-2.5 text-sm mt-8">
                    <div className="flex items-baseline gap-1">
                      <span className="font-bold whitespace-nowrap">មន្ទីរអប់រំ យុវជន និងកីឡាខេត្ត</span>
                      <input
                        type="text"
                        value={getField('s1_province')}
                        onChange={(e) => setField('s1_province', e.target.value)}
                        className="doc-input w-64"
                        placeholder="................................................"
                      />
                    </div>
                    <div className="flex items-baseline gap-1">
                      <span className="font-bold whitespace-nowrap">ការិយាល័យអប់រំ យុវជន និងកីឡា</span>
                      <input
                        type="text"
                        value={getField('s1_district')}
                        onChange={(e) => setField('s1_district', e.target.value)}
                        className="doc-input w-60"
                        placeholder="................................................"
                      />
                    </div>
                    <div className="flex items-baseline gap-1">
                      <span className="font-bold whitespace-nowrap">សាលា</span>
                      <input
                        type="text"
                        value={getField('s1_school')}
                        onChange={(e) => setField('s1_school', e.target.value)}
                        className="doc-input w-80"
                        placeholder="................................................................"
                      />
                    </div>
                  </div>
                </div>

                {/* Center Main Title */}
                <div className="text-center my-16">
                  <div className="font-moul text-2xl sm:text-[26px] leading-relaxed tracking-wide">
                    បញ្ជីសារពើភណ្ឌទ្រព្យសម្បត្តិរដ្ឋ
                  </div>
                  <div className="mt-8 flex justify-center items-baseline gap-2 text-xl font-moul">
                    <span>ឆ្នាំ</span>
                    <input
                      type="text"
                      value={getField('s1_year')}
                      onChange={(e) => setField('s1_year', e.target.value)}
                      className="doc-input font-moul text-xl text-center w-32"
                    />
                  </div>
                </div>

                {/* Bottom Ornament & Info */}
                <div className="text-center pb-4">
                  <div className="flex justify-center items-center mb-6">
                    <svg width="240" height="24" viewBox="0 0 240 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M10 12H90M150 12H230" stroke="#000" strokeWidth="1.2" />
                      <path d="M25 16H85M155 16H215" stroke="#000" strokeWidth="0.7" />
                      <path d="M120 3L130 12L120 21L110 12L120 3Z" stroke="#000" strokeWidth="1.3" />
                      <path d="M100 12L106 7L112 12L106 17L100 12Z" stroke="#000" strokeWidth="1" />
                      <path d="M128 12L134 7L140 12L134 17L128 12Z" stroke="#000" strokeWidth="1" />
                      <circle cx="120" cy="12" r="2.5" fill="#000" />
                    </svg>
                  </div>
                  <div className="text-sm font-bold flex justify-center items-baseline gap-2">
                    <span>រៀបចំដោយ៖</span>
                    <input
                      type="text"
                      value={getField('s1_footer_school')}
                      onChange={(e) => setField('s1_footer_school', e.target.value)}
                      className="doc-input w-72 text-center"
                      placeholder="ឈ្មោះសាលា / អង្គភាពប្រើប្រាស់"
                    />
                  </div>
                  <div className="text-xs mt-2 flex justify-center items-baseline gap-1">
                    <span>ឆ្នាំសិក្សា / ឆ្នាំប្រតិទិន៖</span>
                    <input
                      type="text"
                      value={getField('s1_footer_year')}
                      onChange={(e) => setField('s1_footer_year', e.target.value)}
                      className="doc-input w-24 text-center"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ===================================================================== */}
        {/* SHEET 2: 2-បញ្ជីឈ្មោះអង្គភាព (A4 Portrait)                             */}
        {/* ===================================================================== */}
        <section
          data-sheet-id="2"
          data-orientation="portrait"
          className={`sheet-wrapper ${currentSheetId === 2 ? 'active' : ''}`}
        >
          <div className="paper paper-portrait">
            <div className="text-center mb-4">
              <div className="font-moul text-base">ព្រះរាជាណាចក្រកម្ពុជា</div>
              <div className="font-moul text-sm mt-1">ជាតិ សាសនា ព្រះមហាក្សត្រ</div>
            </div>

            <div className="text-left space-y-1.5 text-xs mb-5">
              <div className="flex items-baseline gap-1">
                <span className="font-bold whitespace-nowrap">មន្ទីរអប់រំ យុវជន និងកីឡាខេត្ត</span>
                <input
                  type="text"
                  value={getField('s2_province')}
                  onChange={(e) => setField('s2_province', e.target.value)}
                  className="doc-input w-56"
                  placeholder="...................................."
                />
              </div>
              <div className="flex items-baseline gap-1">
                <span className="font-bold whitespace-nowrap">ការិយាល័យអប់រំ យុវជន និងកីឡា</span>
                <input
                  type="text"
                  value={getField('s2_district')}
                  onChange={(e) => setField('s2_district', e.target.value)}
                  className="doc-input w-52"
                  placeholder="...................................."
                />
              </div>
              <div className="flex items-baseline gap-1">
                <span className="font-bold whitespace-nowrap">សាលា</span>
                <input
                  type="text"
                  value={getField('s2_school')}
                  onChange={(e) => setField('s2_school', e.target.value)}
                  className="doc-input w-64"
                  placeholder="................................................"
                />
              </div>
            </div>

            <h2 className="text-center font-moul text-sm mb-4 leading-relaxed">
              បញ្ជីឈ្មោះអង្គភាពប្រើប្រាស់ និងការិយាល័យ ឬផ្នែកចំណុះរបស់អង្គភាពប្រើប្រាស់
            </h2>

            <table className="official-table">
              <thead>
                <tr>
                  <th colSpan={3}>អង្គភាពប្រើប្រាស់</th>
                  <th colSpan={2}>ការិយាល័យ ឬផ្នែក</th>
                  <th rowSpan={2} className="w-8 print-hide-col no-print">លុប</th>
                </tr>
                <tr>
                  <th className="w-16">លេខ (៣)</th>
                  <th>ឈ្មោះការិយាល័យប្រើប្រាស់ (៤)</th>
                  <th className="w-20">ប្រភេទ (៥)</th>
                  <th className="w-16">ល.រ (៦)</th>
                  <th>ឈ្មោះ (៧)</th>
                </tr>
              </thead>
              <tbody>
                {book.tables.s2.map((row, idx) => (
                  <tr key={idx}>
                    <td>
                      <input
                        type="text"
                        className="cell-input text-center"
                        value={row.c1 || ''}
                        onChange={(e) => updateTableCell('s2', idx, 'c1', e.target.value)}
                      />
                    </td>
                    <td>
                      <input
                        type="text"
                        className="cell-input"
                        value={row.c2 || ''}
                        onChange={(e) => updateTableCell('s2', idx, 'c2', e.target.value)}
                      />
                    </td>
                    <td>
                      <input
                        type="text"
                        className="cell-input text-center"
                        value={row.c3 || ''}
                        onChange={(e) => updateTableCell('s2', idx, 'c3', e.target.value)}
                      />
                    </td>
                    <td>
                      <input
                        type="text"
                        className="cell-input text-center"
                        value={row.c4 || ''}
                        onChange={(e) => updateTableCell('s2', idx, 'c4', e.target.value)}
                      />
                    </td>
                    <td>
                      <input
                        type="text"
                        className="cell-input"
                        value={row.c5 || ''}
                        onChange={(e) => updateTableCell('s2', idx, 'c5', e.target.value)}
                      />
                    </td>
                    <td className="text-center print-hide-col no-print">
                      <button
                        type="button"
                        onClick={() => removeTableRow('s2', idx)}
                        className="row-del-btn text-rose-600 hover:text-rose-800 font-bold px-1"
                        title="លុបជួរ"
                      >
                        ✕
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* ===================================================================== */}
        {/* SHEET 3: 4-តារាងដី និងអគារ (A4 Landscape)                            */}
        {/* ===================================================================== */}
        <section
          data-sheet-id="3"
          data-orientation="landscape"
          className={`sheet-wrapper ${currentSheetId === 3 ? 'active' : ''}`}
        >
          <div className="paper paper-landscape">
            <h2 className="text-center font-moul text-base mb-3">តារាង ដី និងអគារ</h2>

            <div className="text-xs space-y-1.5 mb-3">
              <div className="flex justify-between items-baseline flex-wrap gap-2">
                <div>
                  <span className="font-bold">អាជ្ញាធរកាន់កាប់ទ្រព្យសម្បត្តិរដ្ឋ ៖</span> ក្រសួងអប់រំ យុវជន និងកីឡា
                </div>
                <div className="flex items-baseline gap-1">
                  <span className="font-bold">សន្លឹកលេខ(១)៖</span>
                  <input
                    type="text"
                    value={getField('s3_page1')}
                    onChange={(e) => setField('s3_page1', e.target.value)}
                    className="doc-input w-12 text-center"
                  />
                  <span>/ (២)៖</span>
                  <input
                    type="text"
                    value={getField('s3_page2')}
                    onChange={(e) => setField('s3_page2', e.target.value)}
                    className="doc-input w-12 text-center"
                  />
                </div>
              </div>
              <div className="flex items-baseline flex-wrap gap-x-6 gap-y-1">
                <div className="flex items-baseline gap-1">
                  <span className="font-bold">អង្គភាពប្រើប្រាស់ ៖</span>
                  <span>មន្ទីរអប់រំ យុវជន និងកីឡា ខេត្ត</span>
                  <input
                    type="text"
                    value={getField('s3_province')}
                    onChange={(e) => setField('s3_province', e.target.value)}
                    className="doc-input w-48"
                  />
                </div>
                <div className="flex items-baseline gap-1">
                  <span className="font-bold">ប្រភេទ (៤)៖</span>
                  <input
                    type="text"
                    value={getField('s3_type')}
                    onChange={(e) => setField('s3_type', e.target.value)}
                    className="doc-input w-16 text-center"
                  />
                </div>
              </div>
              <div className="flex items-baseline gap-1">
                <span className="font-bold">ការិយាល័យប្រើប្រាស់ ៖</span>
                <span>ការិយាល័យអប់រំ យុវជន និងកីឡា</span>
                <input
                  type="text"
                  value={getField('s3_district')}
                  onChange={(e) => setField('s3_district', e.target.value)}
                  className="doc-input w-56"
                />
              </div>
              <div className="flex items-baseline gap-1">
                <span className="font-bold">សាលា ៖</span>
                <input
                  type="text"
                  value={getField('s3_school')}
                  onChange={(e) => setField('s3_school', e.target.value)}
                  className="doc-input w-72"
                />
              </div>
            </div>

            <table className="official-table text-[11px]">
              <thead>
                <tr>
                  <th colSpan={9}>ដី</th>
                  <th colSpan={4}>អគារ</th>
                  <th rowSpan={2} className="w-7 print-hide-col no-print">លុប</th>
                </tr>
                <tr>
                  <th className="w-9">ល.រ<br />(៣)</th>
                  <th className="w-20">ការប្រើប្រាស់<br />(៤)(ក)</th>
                  <th className="w-16">ផ្ទៃក្រឡា<br />(ម២)(៥)</th>
                  <th className="w-20">លេខសុរិយោដី<br />(៦)</th>
                  <th className="w-24">តម្លៃសរុបដី<br />(រៀល) (៧)</th>
                  <th className="w-16">ផ្សេងៗ<br />(៨)(ខ)</th>
                  <th className="w-14">ទំនេរ<br />(៩)(គ)</th>
                  <th className="w-44">ទីតាំង<br />(១០)</th>
                  <th className="w-14">ចំនួនអគារនៅលើដី<br />(១១)</th>
                  <th className="w-14">លេខរៀងអគារ<br />(១២)</th>
                  <th className="w-20">ការប្រើប្រាស់<br />(១៣)(ឃ)</th>
                  <th className="w-24">តម្លៃសរុបអគារ<br />រៀល(១៤)</th>
                  <th className="w-14">ទំនេរ<br />(១៥)(ង)</th>
                </tr>
              </thead>
              <tbody>
                {book.tables.s3.map((row, idx) => (
                  <tr key={idx}>
                    <td><input type="text" className="cell-input text-center" value={row.c1 || ''} onChange={(e) => updateTableCell('s3', idx, 'c1', e.target.value)} /></td>
                    <td><input type="text" className="cell-input" value={row.c2 || ''} onChange={(e) => updateTableCell('s3', idx, 'c2', e.target.value)} /></td>
                    <td><input type="text" className="cell-input text-right" value={row.c3 || ''} onChange={(e) => updateTableCell('s3', idx, 'c3', e.target.value)} /></td>
                    <td><input type="text" className="cell-input text-center" value={row.c4 || ''} onChange={(e) => updateTableCell('s3', idx, 'c4', e.target.value)} /></td>
                    <td><input type="text" className="cell-input text-right" value={row.c5 || ''} onChange={(e) => updateTableCell('s3', idx, 'c5', e.target.value)} /></td>
                    <td><input type="text" className="cell-input" value={row.c6 || ''} onChange={(e) => updateTableCell('s3', idx, 'c6', e.target.value)} /></td>
                    <td><input type="text" className="cell-input text-center" value={row.c7 || ''} onChange={(e) => updateTableCell('s3', idx, 'c7', e.target.value)} /></td>
                    <td>
                      <textarea
                        rows={4}
                        className="cell-input text-[11px] leading-tight"
                        placeholder={'ភូមិ/មណ្ឌល...\nឃុំ/សង្កាត់...\nស្រុក/ខណ្ឌ...\nខេត្ត/ក្រុង...'}
                        value={row.c8 || ''}
                        onChange={(e) => updateTableCell('s3', idx, 'c8', e.target.value)}
                      />
                    </td>
                    <td><input type="text" className="cell-input text-center" value={row.c9 || ''} onChange={(e) => updateTableCell('s3', idx, 'c9', e.target.value)} /></td>
                    <td><input type="text" className="cell-input text-center" value={row.c10 || ''} onChange={(e) => updateTableCell('s3', idx, 'c10', e.target.value)} /></td>
                    <td><input type="text" className="cell-input" value={row.c11 || ''} onChange={(e) => updateTableCell('s3', idx, 'c11', e.target.value)} /></td>
                    <td><input type="text" className="cell-input text-right" value={row.c12 || ''} onChange={(e) => updateTableCell('s3', idx, 'c12', e.target.value)} /></td>
                    <td><input type="text" className="cell-input text-center" value={row.c13 || ''} onChange={(e) => updateTableCell('s3', idx, 'c13', e.target.value)} /></td>
                    <td className="text-center print-hide-col no-print">
                      <button
                        type="button"
                        onClick={() => removeTableRow('s3', idx)}
                        className="row-del-btn text-rose-600 hover:text-rose-800 font-bold px-1"
                        title="លុបជួរ"
                      >
                        ✕
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* ===================================================================== */}
        {/* SHEET 4: 5-សលាកប័ត្រលម្អិតអំពីដី (A4 Portrait)                         */}
        {/* ===================================================================== */}
        <section
          data-sheet-id="4"
          data-orientation="portrait"
          className={`sheet-wrapper ${currentSheetId === 4 ? 'active' : ''}`}
        >
          <div className="paper paper-portrait text-[13px] leading-relaxed">
            <div className="text-xs space-y-1.5 mb-4">
              <div><span className="font-bold">អាជ្ញាធរកាន់កាប់ទ្រព្យសម្បត្តិរដ្ឋ ៖</span> ក្រសួងអប់រំ យុវជន និងកីឡា</div>
              <div className="flex items-baseline flex-wrap gap-x-4">
                <span><span className="font-bold">អង្គភាពប្រើប្រាស់ ៖</span> មន្ទីរអប់រំ យុវជន និងកីឡា ខេត្ត</span>
                <input type="text" value={getField('s4_province')} onChange={(e) => setField('s4_province', e.target.value)} className="doc-input w-40" />
                <span className="font-bold">ប្រភេទ ៖</span>
                <input type="text" value={getField('s4_type')} onChange={(e) => setField('s4_type', e.target.value)} className="doc-input w-12 text-center" />
              </div>
              <div>
                <span className="font-bold">ការិយាល័យប្រើប្រាស់ ៖</span> ការិយាល័យអប់រំ យុវជន និងកីឡា
                <input type="text" value={getField('s4_district')} onChange={(e) => setField('s4_district', e.target.value)} className="doc-input w-48" />
              </div>
              <div>
                <span className="font-bold">សាលា ៖</span>
                <input type="text" value={getField('s4_school')} onChange={(e) => setField('s4_school', e.target.value)} className="doc-input w-64" />
              </div>
            </div>

            <h2 className="text-center font-moul text-base mb-5">សលាកបត្រលម្អិតអំពីដី</h2>

            <div className="space-y-3.5">
              {/* (3) Usage */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                <span className="font-bold">ការប្រើប្រាស់ ( ☑ ) (៣) :</span>
                <label className="doc-checkbox-label">
                  <input type="checkbox" checked={getBool('s4_use_urban_built')} onChange={(e) => setField('s4_use_urban_built', e.target.checked)} className="doc-checkbox" /> ដីក្រុងសង់រួច
                </label>
                <span>,</span>
                <label className="doc-checkbox-label">
                  <input type="checkbox" checked={getBool('s4_use_urban_unbuilt')} onChange={(e) => setField('s4_use_urban_unbuilt', e.target.checked)} className="doc-checkbox" /> ដីក្រុងមិនទាន់សង់
                </label>
                <span>,</span>
                <label className="doc-checkbox-label">
                  <input type="checkbox" checked={getBool('s4_use_rural_agri')} onChange={(e) => setField('s4_use_rural_agri', e.target.checked)} className="doc-checkbox" /> ដីជនបទសម្រាប់ប្រើប្រាស់ផ្នែកកសិកម្ម
                </label>
              </div>

              {/* (4) Number of buildings */}
              <div className="flex items-baseline gap-2">
                <span className="font-bold">ចំនួនអគារនៅលើដី(៤) :</span>
                <input type="text" value={getField('s4_bldg_count')} onChange={(e) => setField('s4_bldg_count', e.target.value)} className="doc-input w-36" />
              </div>

              {/* (5) Location */}
              <div className="space-y-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex items-baseline gap-1">
                    <span className="font-bold whitespace-nowrap">ទីតាំង -ខេត្តឬក្រុង(៥) :</span>
                    <input type="text" value={getField('s4_loc_prov')} onChange={(e) => setField('s4_loc_prov', e.target.value)} className="doc-input flex-1" />
                  </div>
                  <div className="flex items-baseline gap-1">
                    <span className="font-bold whitespace-nowrap">-ស្រុកឬខណ្ឌ :</span>
                    <input type="text" value={getField('s4_loc_dist')} onChange={(e) => setField('s4_loc_dist', e.target.value)} className="doc-input flex-1" />
                  </div>
                </div>
                <div className="flex items-baseline gap-1">
                  <span className="font-bold whitespace-nowrap">-អាសយដ្ឋានពិតប្រាកដ :</span>
                  <input type="text" value={getField('s4_loc_addr')} onChange={(e) => setField('s4_loc_addr', e.target.value)} className="doc-input flex-1" />
                </div>
              </div>

              {/* (8) & (9) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex items-baseline gap-1">
                  <span className="font-bold whitespace-nowrap">ប្រើប្រាស់ចាប់ពីថ្ងៃ(កាលបរិច្ឆេទ)(៨) :</span>
                  <input type="text" value={getField('s4_start_date')} onChange={(e) => setField('s4_start_date', e.target.value)} className="doc-input flex-1" placeholder="ថ្ងៃ/ខែ/ឆ្នាំ" />
                </div>
                <div className="flex items-baseline gap-1">
                  <span className="font-bold whitespace-nowrap">លេខចុះបញ្ជីសុរិយោដី (៩) :</span>
                  <input type="text" value={getField('s4_cadastral_no')} onChange={(e) => setField('s4_cadastral_no', e.target.value)} className="doc-input flex-1" />
                </div>
              </div>

              {/* (12) Checkboxes Grid */}
              <div className="border border-black p-3 space-y-2.5 bg-slate-50/40">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-bold">ទីតាំងព័ទ្ធរបង(១២) :</span>
                    <label className="doc-checkbox-label"><input type="checkbox" checked={getBool('s4_fence_yes')} onChange={(e) => setField('s4_fence_yes', e.target.checked)} className="doc-checkbox" /> មាន</label>
                    <label className="doc-checkbox-label"><input type="checkbox" checked={getBool('s4_fence_no')} onChange={(e) => setField('s4_fence_no', e.target.checked)} className="doc-checkbox" /> គ្មាន</label>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold">លិចទឹក :</span>
                    <label className="doc-checkbox-label"><input type="checkbox" checked={getBool('s4_flood_yes')} onChange={(e) => setField('s4_flood_yes', e.target.checked)} className="doc-checkbox" /> មាន</label>
                    <label className="doc-checkbox-label"><input type="checkbox" checked={getBool('s4_flood_no')} onChange={(e) => setField('s4_flood_no', e.target.checked)} className="doc-checkbox" /> គ្មាន</label>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold">ផ្លូវថ្នល់ចូលដល់ទីតាំង :</span>
                    <label className="doc-checkbox-label"><input type="checkbox" checked={getBool('s4_road_yes')} onChange={(e) => setField('s4_road_yes', e.target.checked)} className="doc-checkbox" /> មាន</label>
                    <label className="doc-checkbox-label"><input type="checkbox" checked={getBool('s4_road_no')} onChange={(e) => setField('s4_road_no', e.target.checked)} className="doc-checkbox" /> គ្មាន</label>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 border-t border-dashed border-gray-400">
                  <div className="flex items-center gap-2">
                    <span className="font-bold">មានទឹកគ្រប់គ្រាន់ :</span>
                    <label className="doc-checkbox-label"><input type="checkbox" checked={getBool('s4_water_yes')} onChange={(e) => setField('s4_water_yes', e.target.checked)} className="doc-checkbox" /> មាន</label>
                    <label className="doc-checkbox-label"><input type="checkbox" checked={getBool('s4_water_no')} onChange={(e) => setField('s4_water_no', e.target.checked)} className="doc-checkbox" /> គ្មាន</label>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold">មានអគ្គិសនីគ្រប់គ្រាន់ :</span>
                    <label className="doc-checkbox-label"><input type="checkbox" checked={getBool('s4_elec_yes')} onChange={(e) => setField('s4_elec_yes', e.target.checked)} className="doc-checkbox" /> មាន</label>
                    <label className="doc-checkbox-label"><input type="checkbox" checked={getBool('s4_elec_no')} onChange={(e) => setField('s4_elec_no', e.target.checked)} className="doc-checkbox" /> គ្មាន</label>
                  </div>
                </div>
              </div>

              {/* (13) Vacant */}
              <div className="flex items-baseline gap-2">
                <span className="font-bold">ទំនេរ(១៣) :</span>
                <input type="text" value={getField('s4_vacant')} onChange={(e) => setField('s4_vacant', e.target.value)} className="doc-input flex-1" />
              </div>

              {/* (14) Borders */}
              <div className="space-y-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex items-baseline gap-1">
                    <span className="font-bold whitespace-nowrap">(១៤) ព្រំប្រទល់ខាងកើត :</span>
                    <input type="text" value={getField('s4_border_east')} onChange={(e) => setField('s4_border_east', e.target.value)} className="doc-input flex-1" />
                  </div>
                  <div className="flex items-baseline gap-1">
                    <span className="font-bold whitespace-nowrap">ព្រំប្រទល់ខាងលិច :</span>
                    <input type="text" value={getField('s4_border_west')} onChange={(e) => setField('s4_border_west', e.target.value)} className="doc-input flex-1" />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex items-baseline gap-1">
                    <span className="font-bold whitespace-nowrap">ព្រំប្រទល់ខាងជើង :</span>
                    <input type="text" value={getField('s4_border_north')} onChange={(e) => setField('s4_border_north', e.target.value)} className="doc-input flex-1" />
                  </div>
                  <div className="flex items-baseline gap-1">
                    <span className="font-bold whitespace-nowrap">ព្រំប្រទល់ខាងត្បូង :</span>
                    <input type="text" value={getField('s4_border_south')} onChange={(e) => setField('s4_border_south', e.target.value)} className="doc-input flex-1" />
                  </div>
                </div>
              </div>

              {/* (15) Lease Information */}
              <div className="pt-2">
                <div className="font-bold mb-2">ប្រសិនបើមានកិច្ចសន្យាជួលដីឬអគារសង់នៅលើដីត្រូវផ្តល់ព័ត៌មានដូចខាងក្រោម(១៥) ៖</div>
                <div className="pl-4 space-y-2">
                  <div className="flex items-baseline gap-2">
                    <span className="whitespace-nowrap">- កម្មវត្ថុចុះកិច្ចសន្យារបស់អ្នកជួល :</span>
                    <input type="text" value={getField('s4_lease_purpose')} onChange={(e) => setField('s4_lease_purpose', e.target.value)} className="doc-input flex-1" />
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="whitespace-nowrap">- ឈ្មោះអ្នកជួល :</span>
                    <input type="text" value={getField('s4_lease_name')} onChange={(e) => setField('s4_lease_name', e.target.value)} className="doc-input flex-1" />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="flex items-baseline gap-2">
                      <span className="whitespace-nowrap">- រយៈពេលជួល :</span>
                      <input type="text" value={getField('s4_lease_duration')} onChange={(e) => setField('s4_lease_duration', e.target.value)} className="doc-input flex-1" />
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="whitespace-nowrap">- កាលបរិច្ឆេទចុះហត្ថលេខា :</span>
                      <input type="text" value={getField('s4_lease_date')} onChange={(e) => setField('s4_lease_date', e.target.value)} className="doc-input flex-1" />
                    </div>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="whitespace-nowrap">- តម្លៃឈ្នួលប្រចាំឆ្នាំ :</span>
                    <input type="text" value={getField('s4_lease_price')} onChange={(e) => setField('s4_lease_price', e.target.value)} className="doc-input w-64" />
                  </div>
                </div>
              </div>

              {/* (16) Other Information */}
              <div className="pt-2">
                <div className="font-bold mb-1.5">
                  ព័ត៌មានផ្សេងៗទៀត (បញ្ជាក់ៈបើមានវិវាទកម្មលើច្បាប់កម្មសិទ្ធិ ការកាន់កាប់ខុសច្បាប់លើដីឬអគាររបស់សហគ្រាសជួលរួចហើយ ឬសេចក្តីផ្សេងៗដែលចាំបាច់) (១៦) :
                </div>
                <textarea
                  rows={4}
                  value={getField('s4_other_info')}
                  onChange={(e) => setField('s4_other_info', e.target.value)}
                  className="w-full border border-black p-2 text-xs focus:bg-yellow-50 outline-none resize-y text-black bg-white"
                  placeholder="សរសេរព័ត៌មានបន្ថែមនៅទីនេះ..."
                />
              </div>
            </div>
          </div>
        </section>

        {/* ===================================================================== */}
        {/* SHEET 5: 6-សលាកប័ត្រលម្អិតអំពីអគារ (A4 Portrait — 1 សន្លឹក = 1 អគារ)     */}
        {/* ===================================================================== */}
        {buildingSheets.map((bSheet, bIdx) => {
          const bf = (k: string): string => (typeof bSheet[k] === 'string' ? (bSheet[k] as string) : '');
          const bb = (k: string): boolean => Boolean(bSheet[k]);
          return (
            <section
              key={`bldg-${bIdx}`}
              data-sheet-id="5"
              data-building-idx={bIdx}
              data-orientation="portrait"
              className={`sheet-wrapper ${currentSheetId === 5 && activeBuildingIdx === bIdx ? 'active' : ''}`}
            >
              <div className="paper paper-portrait text-[13px] leading-relaxed">
                <div className="text-xs space-y-1.5 mb-4">
                  <div><span className="font-bold">អាជ្ញាធរកាន់កាប់ទ្រព្យសម្បត្តិរដ្ឋ ៖</span> ក្រសួងអប់រំ យុវជន និងកីឡា</div>
                  <div className="flex items-baseline flex-wrap gap-x-4">
                    <span><span className="font-bold">អង្គភាពប្រើប្រាស់ ៖</span> មន្ទីរអប់រំ យុវជន និងកីឡា ខេត្ត</span>
                    <input type="text" value={bf('s5_province')} onChange={(e) => setBuildingField(bIdx, 's5_province', e.target.value)} className="doc-input w-40" />
                    <span className="font-bold">ប្រភេទ ៖</span>
                    <input type="text" value={bf('s5_type')} onChange={(e) => setBuildingField(bIdx, 's5_type', e.target.value)} className="doc-input w-12 text-center" />
                  </div>
                  <div>
                    <span className="font-bold">ការិយាល័យប្រើប្រាស់ ៖</span> ការិយាល័យអប់រំ យុវជន និងកីឡា
                    <input type="text" value={bf('s5_district')} onChange={(e) => setBuildingField(bIdx, 's5_district', e.target.value)} className="doc-input w-48" />
                  </div>
                  <div>
                    <span className="font-bold">សាលា ៖</span>
                    <input type="text" value={bf('s5_school')} onChange={(e) => setBuildingField(bIdx, 's5_school', e.target.value)} className="doc-input w-64" />
                  </div>
                </div>

                <div className="text-center font-moul text-sm mb-5 leading-loose">
                  សលាកបត្រលម្អិតនៃអគារសង់លើដីលេខ(១)៖
                  <input type="text" value={bf('s5_land_no')} onChange={(e) => setBuildingField(bIdx, 's5_land_no', e.target.value)} className="doc-input font-body font-bold text-center w-16" />
                  &nbsp; អគារលេខ(២)៖
                  <input type="text" value={bf('s5_bldg_no1')} onChange={(e) => setBuildingField(bIdx, 's5_bldg_no1', e.target.value)} className="doc-input font-body font-bold text-center w-14" />
                  / (៣)៖
                  <input type="text" value={bf('s5_bldg_no2')} onChange={(e) => setBuildingField(bIdx, 's5_bldg_no2', e.target.value)} className="doc-input font-body font-bold text-center w-14" />
                </div>

                <div className="space-y-4">
                  {/* (4) Usage */}
                  <div className="flex flex-wrap items-center gap-x-6 gap-y-1.5">
                    <span className="font-bold">ការប្រើប្រាស់ (គូស √ )(៤) ៖</span>
                    <label className="doc-checkbox-label"><input type="checkbox" checked={bb('s5_use_office')} onChange={(e) => setBuildingField(bIdx, 's5_use_office', e.target.checked)} className="doc-checkbox" /> ការិយាល័យ</label>
                    <label className="doc-checkbox-label"><input type="checkbox" checked={bb('s5_use_tech')} onChange={(e) => setBuildingField(bIdx, 's5_use_tech', e.target.checked)} className="doc-checkbox" /> អគារបច្ចេកទេស</label>
                    <label className="doc-checkbox-label"><input type="checkbox" checked={bb('s5_use_res')} onChange={(e) => setBuildingField(bIdx, 's5_use_res', e.target.checked)} className="doc-checkbox" /> លំនៅដ្ឋាន</label>
                  </div>

                  {/* Two-Column Layout */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border border-black p-3">
                    <div className="space-y-2 sm:border-r sm:border-black sm:pr-3">
                      <div className="font-bold underline">ទីតាំង</div>
                      <div className="flex items-baseline gap-1">
                        <span className="whitespace-nowrap">-ខេត្តឬក្រុង(៥) :</span>
                        <input type="text" value={bf('s5_loc_prov')} onChange={(e) => setBuildingField(bIdx, 's5_loc_prov', e.target.value)} className="doc-input flex-1" />
                      </div>
                      <div className="flex items-baseline gap-1">
                        <span className="whitespace-nowrap">-ក្រុង-ស្រុក-ខ័ណ្ឌ :</span>
                        <input type="text" value={bf('s5_loc_dist')} onChange={(e) => setBuildingField(bIdx, 's5_loc_dist', e.target.value)} className="doc-input flex-1" />
                      </div>
                      <div className="flex items-baseline gap-1">
                        <span className="whitespace-nowrap">អាសយដ្ឋានពិតប្រាកដ :</span>
                        <input type="text" value={bf('s5_loc_addr')} onChange={(e) => setBuildingField(bIdx, 's5_loc_addr', e.target.value)} className="doc-input flex-1" />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="font-bold underline">ទំហំ និងតម្លៃ</div>
                      <div className="flex items-baseline gap-1">
                        <span className="whitespace-nowrap">-ទទឹង(ម៉ែត្រ)(៦) :</span>
                        <input type="text" value={bf('s5_width')} onChange={(e) => setBuildingField(bIdx, 's5_width', e.target.value)} className="doc-input flex-1 text-right" placeholder="0" />
                      </div>
                      <div className="flex items-baseline gap-1">
                        <span className="whitespace-nowrap">-បណ្តោយ(ម៉ែត្រ) :</span>
                        <input type="text" value={bf('s5_length')} onChange={(e) => setBuildingField(bIdx, 's5_length', e.target.value)} className="doc-input flex-1 text-right" placeholder="0" />
                      </div>
                      <div className="flex items-baseline gap-1">
                        <span className="whitespace-nowrap font-bold">ផ្ទៃក្រឡា(ម៉ែត្រក្រឡា)(៧) :</span>
                        <input type="text" value={bf('s5_area')} onChange={(e) => setBuildingField(bIdx, 's5_area', e.target.value)} className="doc-input flex-1 text-right font-bold" placeholder="0" />
                      </div>
                      <div className="flex items-baseline gap-1">
                        <span className="whitespace-nowrap font-bold">តម្លៃអគារសរុប (រៀល) (៨) :</span>
                        <input type="text" value={bf('s5_total_value')} onChange={(e) => setBuildingField(bIdx, 's5_total_value', e.target.value)} className="doc-input flex-1 text-right" />
                      </div>
                    </div>
                  </div>

                  {/* (9) & (10) */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                      <span className="font-bold">ប្រភេទសំណង់ (គូស √ )(៩) :</span>
                      <label className="doc-checkbox-label"><input type="checkbox" checked={bb('s5_mat_stone')} onChange={(e) => setBuildingField(bIdx, 's5_mat_stone', e.target.checked)} className="doc-checkbox" /> ធ្វើអំពីថ្ម</label>
                      <label className="doc-checkbox-label"><input type="checkbox" checked={bb('s5_mat_wood')} onChange={(e) => setBuildingField(bIdx, 's5_mat_wood', e.target.checked)} className="doc-checkbox" /> ធ្វើអំពីឈើ</label>
                      <label className="doc-checkbox-label"><input type="checkbox" checked={bb('s5_mat_mix')} onChange={(e) => setBuildingField(bIdx, 's5_mat_mix', e.target.checked)} className="doc-checkbox" /> ធ្វើចំរុះ</label>
                    </div>
                    <div className="flex items-baseline gap-1">
                      <span className="font-bold whitespace-nowrap">លេខចុះបញ្ជីសុរិយោដី(១០) :</span>
                      <input type="text" value={bf('s5_cadastral')} onChange={(e) => setBuildingField(bIdx, 's5_cadastral', e.target.value)} className="doc-input w-36" />
                    </div>
                  </div>

                  {/* (11) & (12) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="flex items-baseline gap-1">
                      <span className="font-bold whitespace-nowrap">កាលបរិច្ឆេទសាងសង់(១១) ៖</span>
                      <input type="text" value={bf('s5_build_start')} onChange={(e) => setBuildingField(bIdx, 's5_build_start', e.target.value)} className="doc-input flex-1" />
                    </div>
                    <div className="flex items-baseline gap-1">
                      <span className="font-bold whitespace-nowrap">កាលបរិច្ឆេទបញ្ចប់ការសាងសង់(១២) ៖</span>
                      <input type="text" value={bf('s5_build_end')} onChange={(e) => setBuildingField(bIdx, 's5_build_end', e.target.value)} className="doc-input flex-1" />
                    </div>
                  </div>

                  {/* (13), (14), (15) */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="flex items-baseline gap-1">
                      <span className="font-bold whitespace-nowrap">កាលបរិច្ឆេទប្រើប្រាស់(១៣) ៖</span>
                      <input type="text" value={bf('s5_use_date')} onChange={(e) => setBuildingField(bIdx, 's5_use_date', e.target.value)} className="doc-input flex-1" />
                    </div>
                    <div className="flex items-baseline gap-1">
                      <span className="font-bold whitespace-nowrap">ចំនួនជាន់(១៤) ៖</span>
                      <input type="text" value={bf('s5_floors')} onChange={(e) => setBuildingField(bIdx, 's5_floors', e.target.value)} className="doc-input flex-1" />
                    </div>
                    <div className="flex items-baseline gap-1">
                      <span className="font-bold whitespace-nowrap">បរិយាយជាន់(១៥) ៖</span>
                      <input type="text" value={bf('s5_floor_desc')} onChange={(e) => setBuildingField(bIdx, 's5_floor_desc', e.target.value)} className="doc-input flex-1" />
                    </div>
                  </div>

                  {/* (16) Utilities */}
                  <div className="border border-black p-3 flex flex-wrap items-center justify-between gap-3 bg-slate-50/40">
                    <div className="flex items-center gap-2">
                      <span className="font-bold">មានទឹក (១៦)៖</span>
                      <label className="doc-checkbox-label"><input type="checkbox" checked={bb('s5_water_yes')} onChange={(e) => setBuildingField(bIdx, 's5_water_yes', e.target.checked)} className="doc-checkbox" /> មាន</label>
                      <label className="doc-checkbox-label"><input type="checkbox" checked={bb('s5_water_no')} onChange={(e) => setBuildingField(bIdx, 's5_water_no', e.target.checked)} className="doc-checkbox" /> គ្មាន</label>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold">ទូរស័ព្ទ ៖</span>
                      <label className="doc-checkbox-label"><input type="checkbox" checked={bb('s5_phone_yes')} onChange={(e) => setBuildingField(bIdx, 's5_phone_yes', e.target.checked)} className="doc-checkbox" /> មាន</label>
                      <label className="doc-checkbox-label"><input type="checkbox" checked={bb('s5_phone_no')} onChange={(e) => setBuildingField(bIdx, 's5_phone_no', e.target.checked)} className="doc-checkbox" /> គ្មាន</label>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold">អគ្គិសនី ៖</span>
                      <label className="doc-checkbox-label"><input type="checkbox" checked={bb('s5_elec_yes')} onChange={(e) => setBuildingField(bIdx, 's5_elec_yes', e.target.checked)} className="doc-checkbox" /> មាន</label>
                      <label className="doc-checkbox-label"><input type="checkbox" checked={bb('s5_elec_no')} onChange={(e) => setBuildingField(bIdx, 's5_elec_no', e.target.checked)} className="doc-checkbox" /> គ្មាន</label>
                    </div>
                  </div>

                  {/* (18) General Condition Matrix */}
                  <div className="pt-2">
                    <div className="font-bold mb-2">ស្ថានភាពទូទៅ (១៨)៖</div>
                    <table className="official-table max-w-lg">
                      <thead>
                        <tr>
                          <th className="w-48">(គំនូស √)</th>
                          <th className="w-24">ល្អ</th>
                          <th className="w-24">មធ្យម</th>
                          <th className="w-24">អន់</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td className="font-bold px-3 py-2">មានតែជញ្ជាំង</td>
                          <td className="text-center"><input type="checkbox" checked={bb('s5_cond_wall_good')} onChange={(e) => setBuildingField(bIdx, 's5_cond_wall_good', e.target.checked)} className="doc-checkbox" /></td>
                          <td className="text-center"><input type="checkbox" checked={bb('s5_cond_wall_med')} onChange={(e) => setBuildingField(bIdx, 's5_cond_wall_med', e.target.checked)} className="doc-checkbox" /></td>
                          <td className="text-center"><input type="checkbox" checked={bb('s5_cond_wall_poor')} onChange={(e) => setBuildingField(bIdx, 's5_cond_wall_poor', e.target.checked)} className="doc-checkbox" /></td>
                        </tr>
                        <tr>
                          <td className="font-bold px-3 py-2">ដំបូល</td>
                          <td className="text-center"><input type="checkbox" checked={bb('s5_cond_roof_good')} onChange={(e) => setBuildingField(bIdx, 's5_cond_roof_good', e.target.checked)} className="doc-checkbox" /></td>
                          <td className="text-center"><input type="checkbox" checked={bb('s5_cond_roof_med')} onChange={(e) => setBuildingField(bIdx, 's5_cond_roof_med', e.target.checked)} className="doc-checkbox" /></td>
                          <td className="text-center"><input type="checkbox" checked={bb('s5_cond_roof_poor')} onChange={(e) => setBuildingField(bIdx, 's5_cond_roof_poor', e.target.checked)} className="doc-checkbox" /></td>
                        </tr>
                        <tr>
                          <td className="font-bold px-3 py-2">រៀបចំខាងក្នុង</td>
                          <td className="text-center"><input type="checkbox" checked={bb('s5_cond_int_good')} onChange={(e) => setBuildingField(bIdx, 's5_cond_int_good', e.target.checked)} className="doc-checkbox" /></td>
                          <td className="text-center"><input type="checkbox" checked={bb('s5_cond_int_med')} onChange={(e) => setBuildingField(bIdx, 's5_cond_int_med', e.target.checked)} className="doc-checkbox" /></td>
                          <td className="text-center"><input type="checkbox" checked={bb('s5_cond_int_poor')} onChange={(e) => setBuildingField(bIdx, 's5_cond_int_poor', e.target.checked)} className="doc-checkbox" /></td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </section>
          );
        })}

        {/* ===================================================================== */}
        {/* SHEET 6: 7-តារាងបច្ចេកទេសនិងឧស្សាហកម្ម (A4 Landscape)                 */}
        {/* ===================================================================== */}
        <section
          data-sheet-id="6"
          data-orientation="landscape"
          className={`sheet-wrapper ${currentSheetId === 6 ? 'active' : ''}`}
        >
          <div className="paper paper-landscape">
            <h2 className="text-center font-moul text-base mb-3">តារាងបរិក្ខារបច្ចេកទេស និងឧស្សាហកម្ម</h2>

            <div className="text-xs space-y-1.5 mb-3">
              <div className="flex justify-between items-baseline flex-wrap gap-2">
                <div><span className="font-bold">អាជ្ញាធរកាន់កាប់ទ្រព្យសម្បត្តិរដ្ឋ ៖</span> ក្រសួងអប់រំ យុវជន និងកីឡា</div>
                <div className="flex items-baseline gap-1">
                  <span className="font-bold">សន្លឹកលេខ(១)៖</span>
                  <input type="text" value={getField('s6_page1')} onChange={(e) => setField('s6_page1', e.target.value)} className="doc-input w-12 text-center" />
                  <span>/ (២)៖</span>
                  <input type="text" value={getField('s6_page2')} onChange={(e) => setField('s6_page2', e.target.value)} className="doc-input w-12 text-center" />
                </div>
              </div>
              <div className="flex items-baseline flex-wrap gap-x-6 gap-y-1">
                <div><span className="font-bold">អង្គភាពប្រើប្រាស់ ៖</span> មន្ទីរអប់រំ យុវជន និងកីឡា ខេត្ត <input type="text" value={getField('s6_province')} onChange={(e) => setField('s6_province', e.target.value)} className="doc-input w-48" /></div>
                <div><span className="font-bold">ប្រភេទ ៖</span> <input type="text" value={getField('s6_type')} onChange={(e) => setField('s6_type', e.target.value)} className="doc-input w-14 text-center" /></div>
              </div>
              <div><span className="font-bold">ការិយាល័យប្រើប្រាស់ ៖</span> ការិយាល័យអប់រំ យុវជន និងកីឡា <input type="text" value={getField('s6_district')} onChange={(e) => setField('s6_district', e.target.value)} className="doc-input w-56" /></div>
              <div><span className="font-bold">សាលា ៖</span> <input type="text" value={getField('s6_school')} onChange={(e) => setField('s6_school', e.target.value)} className="doc-input w-72" /></div>
            </div>

            <table className="official-table">
              <thead>
                <tr>
                  <th rowSpan={2} className="w-10">ល.រ<br />(៣)</th>
                  <th rowSpan={2}>បរិយាយ<br />(៤)</th>
                  <th rowSpan={2} className="w-36">ឈ្មោះអ្នកផលិត<br />(៥)</th>
                  <th rowSpan={2} className="w-28">ថ្ងៃខែឆ្នាំប្រើប្រាស់<br />(៦)</th>
                  <th rowSpan={2} className="w-28">តម្លៃ (រៀល)<br />(៧)</th>
                  <th rowSpan={2} className="w-24">ស្ថានភាព<br />(៨)(ក)</th>
                  <th colSpan={3}>អាសយដ្ឋានប្រើប្រាស់</th>
                  <th rowSpan={2} className="w-8 print-hide-col no-print">លុប</th>
                </tr>
                <tr>
                  <th className="w-40">ទីតាំងស្ថិតនៅ (៩)</th>
                  <th className="w-20">លេខដី (១០)</th>
                  <th className="w-20">លេខអគារ (១១)</th>
                </tr>
              </thead>
              <tbody>
                {book.tables.s6.map((row, idx) => (
                  <tr key={idx}>
                    <td><input type="text" className="cell-input text-center" value={row.c1 || ''} onChange={(e) => updateTableCell('s6', idx, 'c1', e.target.value)} /></td>
                    <td><input type="text" className="cell-input" value={row.c2 || ''} onChange={(e) => updateTableCell('s6', idx, 'c2', e.target.value)} /></td>
                    <td><input type="text" className="cell-input" value={row.c3 || ''} onChange={(e) => updateTableCell('s6', idx, 'c3', e.target.value)} /></td>
                    <td><input type="text" className="cell-input text-center" value={row.c4 || ''} onChange={(e) => updateTableCell('s6', idx, 'c4', e.target.value)} /></td>
                    <td><input type="text" className="cell-input text-right" value={row.c5 || ''} onChange={(e) => updateTableCell('s6', idx, 'c5', e.target.value)} /></td>
                    <td><input type="text" className="cell-input text-center" value={row.c6 || ''} onChange={(e) => updateTableCell('s6', idx, 'c6', e.target.value)} /></td>
                    <td><input type="text" className="cell-input" value={row.c7 || ''} onChange={(e) => updateTableCell('s6', idx, 'c7', e.target.value)} /></td>
                    <td><input type="text" className="cell-input text-center" value={row.c8 || ''} onChange={(e) => updateTableCell('s6', idx, 'c8', e.target.value)} /></td>
                    <td><input type="text" className="cell-input text-center" value={row.c9 || ''} onChange={(e) => updateTableCell('s6', idx, 'c9', e.target.value)} /></td>
                    <td className="text-center print-hide-col no-print">
                      <button
                        type="button"
                        onClick={() => removeTableRow('s6', idx)}
                        className="row-del-btn text-rose-600 hover:text-rose-800 font-bold px-1"
                        title="លុបជួរ"
                      >
                        ✕
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="mt-2.5 text-xs italic">
              <span className="font-bold not-italic">(ក):</span> ល្អ / មធ្យម / អន់ / ខូច
            </div>
          </div>
        </section>

        {/* ===================================================================== */}
        {/* SHEET 7: 8-តារាងយានយន្តនិងគ្រឿងចក្រ (A4 Landscape)                    */}
        {/* ===================================================================== */}
        <section
          data-sheet-id="7"
          data-orientation="landscape"
          className={`sheet-wrapper ${currentSheetId === 7 ? 'active' : ''}`}
        >
          <div className="paper paper-landscape">
            <h2 className="text-center font-moul text-base mb-3">តារាងយានយន្ត និង គ្រឿងចក្រ</h2>

            <div className="text-xs space-y-1.5 mb-3">
              <div className="flex justify-between items-baseline flex-wrap gap-2">
                <div><span className="font-bold">អាជ្ញាធរកាន់កាប់ទ្រព្យសម្បត្តិរដ្ឋ ៖</span> ក្រសួងអប់រំ យុវជន និងកីឡា</div>
                <div className="flex items-baseline gap-1">
                  <span className="font-bold">សន្លឹកលេខ(១)៖</span>
                  <input type="text" value={getField('s7_page1')} onChange={(e) => setField('s7_page1', e.target.value)} className="doc-input w-12 text-center" />
                  <span>/ (២)៖</span>
                  <input type="text" value={getField('s7_page2')} onChange={(e) => setField('s7_page2', e.target.value)} className="doc-input w-12 text-center" />
                </div>
              </div>
              <div className="flex items-baseline flex-wrap gap-x-6 gap-y-1">
                <div><span className="font-bold">អង្គភាពប្រើប្រាស់ ៖</span> មន្ទីរអប់រំ យុវជន និងកីឡា ខេត្ត <input type="text" value={getField('s7_province')} onChange={(e) => setField('s7_province', e.target.value)} className="doc-input w-48" /></div>
                <div><span className="font-bold">ប្រភេទ ៖</span> <input type="text" value={getField('s7_type')} onChange={(e) => setField('s7_type', e.target.value)} className="doc-input w-14 text-center" /></div>
              </div>
              <div><span className="font-bold">ការិយាល័យប្រើប្រាស់ ៖</span> ការិយាល័យអប់រំ យុវជន និងកីឡា <input type="text" value={getField('s7_district')} onChange={(e) => setField('s7_district', e.target.value)} className="doc-input w-56" /></div>
              <div><span className="font-bold">សាលា ៖</span> <input type="text" value={getField('s7_school')} onChange={(e) => setField('s7_school', e.target.value)} className="doc-input w-72" /></div>
            </div>

            <table className="official-table text-[11px]">
              <thead>
                <tr>
                  <th className="w-9">ល.រ<br />(៣)</th>
                  <th className="w-16">តាមប្រភេទ<br />(៤)(ក)</th>
                  <th className="w-28">បរិយាយ<br />(៥)</th>
                  <th className="w-24">ថ្ងៃខែឆ្នាំប្រើប្រាស់<br />(៦)</th>
                  <th className="w-44">អត្តសញ្ញាណកម្ម<br />(៧)</th>
                  <th className="w-52">សញ្ញាជាចរិកលក្ខណៈ<br />(៨)</th>
                  <th className="w-24">តំលៃ (រៀល)<br />(៩)</th>
                  <th className="w-16">ស្ថានភាព<br />(១០)</th>
                  <th className="w-20">ប្រភព</th>
                  <th className="w-24">អ្នកប្រើប្រាស់</th>
                  <th className="w-8 print-hide-col no-print">លុប</th>
                </tr>
              </thead>
              <tbody>
                {book.tables.s7.map((row, idx) => (
                  <tr key={idx} className="align-top">
                    <td className="align-middle"><input type="text" className="cell-input text-center" value={row.c1 || ''} onChange={(e) => updateTableCell('s7', idx, 'c1', e.target.value)} /></td>
                    <td className="align-middle"><input type="text" className="cell-input text-center" value={row.c2 || ''} onChange={(e) => updateTableCell('s7', idx, 'c2', e.target.value)} /></td>
                    <td className="align-middle"><textarea rows={3} className="cell-input" value={row.c3 || ''} onChange={(e) => updateTableCell('s7', idx, 'c3', e.target.value)} /></td>
                    <td className="align-middle"><input type="text" className="cell-input text-center" value={row.c4 || ''} onChange={(e) => updateTableCell('s7', idx, 'c4', e.target.value)} /></td>
                    <td className="p-0" style={{ padding: 0 }}>
                      <div className="divide-y divide-black">
                        <div className="px-1.5 py-1 flex items-center gap-1">
                          <span className="whitespace-nowrap">.ឈ្មោះអ្នកផលិត៖</span>
                          <input type="text" className="cell-input" value={row.id_maker || ''} onChange={(e) => updateTableCell('s7', idx, 'id_maker', e.target.value)} />
                        </div>
                        <div className="px-1.5 py-1 flex items-center gap-1">
                          <span className="whitespace-nowrap">.ឈ្មោះសម្គាល់៖</span>
                          <input type="text" className="cell-input" value={row.id_model || ''} onChange={(e) => updateTableCell('s7', idx, 'id_model', e.target.value)} />
                        </div>
                      </div>
                    </td>
                    <td className="p-0" style={{ padding: 0 }}>
                      <div className="divide-y divide-black">
                        <div className="px-1.5 py-0.5 flex items-center gap-1">
                          <span className="whitespace-nowrap">.ថ្ងៃខែឆ្នាំធ្វើ៖</span>
                          <input type="text" className="cell-input" value={row.ch_year || ''} onChange={(e) => updateTableCell('s7', idx, 'ch_year', e.target.value)} />
                        </div>
                        <div className="px-1.5 py-0.5 flex items-center gap-1">
                          <span className="whitespace-nowrap">.កម្លាំង(សេះ)៖</span>
                          <input type="text" className="cell-input" value={row.ch_hp || ''} onChange={(e) => updateTableCell('s7', idx, 'ch_hp', e.target.value)} />
                        </div>
                        <div className="px-1.5 py-0.5 flex items-center gap-1">
                          <span className="whitespace-nowrap">.លេខតួ៖</span>
                          <input type="text" className="cell-input" value={row.ch_chassis || ''} onChange={(e) => updateTableCell('s7', idx, 'ch_chassis', e.target.value)} />
                        </div>
                        <div className="px-1.5 py-0.5 flex items-center gap-1">
                          <span className="whitespace-nowrap">.លេខម៉ាស៊ីន៖</span>
                          <input type="text" className="cell-input" value={row.ch_engine || ''} onChange={(e) => updateTableCell('s7', idx, 'ch_engine', e.target.value)} />
                        </div>
                        <div className="px-1.5 py-0.5 flex items-center gap-1">
                          <span className="whitespace-nowrap">.ផ្លាកលេខ៖</span>
                          <input type="text" className="cell-input" value={row.ch_plate || ''} onChange={(e) => updateTableCell('s7', idx, 'ch_plate', e.target.value)} />
                        </div>
                        <div className="px-1.5 py-0.5 flex items-center gap-1">
                          <span className="whitespace-nowrap">.ផ្សេងៗ៖</span>
                          <input type="text" className="cell-input" value={row.ch_other || ''} onChange={(e) => updateTableCell('s7', idx, 'ch_other', e.target.value)} />
                        </div>
                      </div>
                    </td>
                    <td className="align-middle"><input type="text" className="cell-input text-right" value={row.c7 || ''} onChange={(e) => updateTableCell('s7', idx, 'c7', e.target.value)} /></td>
                    <td className="align-middle"><input type="text" className="cell-input text-center" value={row.c8 || ''} onChange={(e) => updateTableCell('s7', idx, 'c8', e.target.value)} /></td>
                    <td className="align-middle"><input type="text" className="cell-input text-center" value={row.c9 || ''} onChange={(e) => updateTableCell('s7', idx, 'c9', e.target.value)} /></td>
                    <td className="align-middle"><input type="text" className="cell-input" value={row.c10 || ''} onChange={(e) => updateTableCell('s7', idx, 'c10', e.target.value)} /></td>
                    <td className="text-center align-middle print-hide-col no-print">
                      <button
                        type="button"
                        onClick={() => removeTableRow('s7', idx)}
                        className="row-del-btn text-rose-600 hover:text-rose-800 font-bold px-1"
                        title="លុបជួរ"
                      >
                        ✕
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="mt-2.5 text-xs italic">
              <span className="font-bold not-italic">(ក):</span> រដជ / គច
            </div>
          </div>
        </section>

        {/* ===================================================================== */}
        {/* SHEET 8: 9-តារាងសម្ភារៈ និងសង្ហារឹម (A4 Landscape)                    */}
        {/* ===================================================================== */}
        <section
          data-sheet-id="8"
          data-orientation="landscape"
          className={`sheet-wrapper ${currentSheetId === 8 ? 'active' : ''}`}
        >
          <div className="paper paper-landscape">
            <h2 className="text-center font-moul text-base mb-3">តារាងសម្ភារៈ និងសង្ហារិម</h2>

            <div className="text-xs space-y-1.5 mb-3">
              <div className="flex justify-between items-baseline flex-wrap gap-2">
                <div><span className="font-bold">អាជ្ញាធរកាន់កាប់ទ្រព្យសម្បត្តិរដ្ឋ ៖</span> ក្រសួងអប់រំ យុវជន និងកីឡា</div>
                <div className="flex items-baseline gap-1">
                  <span className="font-bold">សន្លឹកលេខ(១)៖</span>
                  <input type="text" value={getField('s8_page1')} onChange={(e) => setField('s8_page1', e.target.value)} className="doc-input w-12 text-center" />
                  <span>/ (២)៖</span>
                  <input type="text" value={getField('s8_page2')} onChange={(e) => setField('s8_page2', e.target.value)} className="doc-input w-12 text-center" />
                </div>
              </div>
              <div className="flex items-baseline flex-wrap gap-x-6 gap-y-1">
                <div><span className="font-bold">អង្គភាពប្រើប្រាស់ ៖</span> មន្ទីរអប់រំ យុវជន និងកីឡា ខេត្ត <input type="text" value={getField('s8_province')} onChange={(e) => setField('s8_province', e.target.value)} className="doc-input w-48" /></div>
                <div><span className="font-bold">ប្រភេទ ៖</span> <input type="text" value={getField('s8_type')} onChange={(e) => setField('s8_type', e.target.value)} className="doc-input w-14 text-center" /></div>
              </div>
              <div><span className="font-bold">ការិយាល័យប្រើប្រាស់ ៖</span> ការិយាល័យអប់រំ យុវជន និងកីឡា <input type="text" value={getField('s8_district')} onChange={(e) => setField('s8_district', e.target.value)} className="doc-input w-56" /></div>
              <div><span className="font-bold">សាលា ៖</span> <input type="text" value={getField('s8_school')} onChange={(e) => setField('s8_school', e.target.value)} className="doc-input w-72" /></div>
            </div>

            <table className="official-table text-[11px]">
              <thead>
                <tr>
                  <th rowSpan={2} className="w-9">ល.រ<br />(៣)</th>
                  <th rowSpan={2} className="w-16">តាមប្រភេទ<br />(៤)(ក)</th>
                  <th rowSpan={2}>បរិយាយ<br />(៥)</th>
                  <th rowSpan={2} className="w-24">ថ្ងៃខែឆ្នាំប្រើប្រាស់<br />(៦)</th>
                  <th colSpan={3}>អត្តសញ្ញាណកម្ម(៧)</th>
                  <th rowSpan={2} className="w-16">បរិមាណ<br />(៨)</th>
                  <th rowSpan={2} className="w-24">តម្លៃ (រៀល)<br />(៩)</th>
                  <th rowSpan={2} className="w-16">ស្ថានភាព<br />(១០)(ខ)</th>
                  <th rowSpan={2} className="w-16">ប្រភព</th>
                  <th rowSpan={2} className="w-20">អ្នកប្រើប្រាស់</th>
                  <th rowSpan={2} className="w-24">ស្លាកសំគាល់លើសម្ភារៈ</th>
                  <th rowSpan={2} className="w-12 print-hide-col no-print">QR/លុប</th>
                </tr>
                <tr>
                  <th className="w-24">ឈ្មោះអ្នកផលិត</th>
                  <th className="w-24">ឈ្មោះសំគាល់</th>
                  <th className="w-20">លេខតាមធុន</th>
                </tr>
              </thead>
              <tbody>
                {book.tables.s8.map((row, idx) => (
                  <tr key={idx}>
                    <td><input type="text" className="cell-input text-center" value={row.c1 || ''} onChange={(e) => updateTableCell('s8', idx, 'c1', e.target.value)} /></td>
                    <td><input type="text" className="cell-input text-center" value={row.c2 || ''} onChange={(e) => updateTableCell('s8', idx, 'c2', e.target.value)} /></td>
                    <td><input type="text" className="cell-input" value={row.c3 || ''} onChange={(e) => updateTableCell('s8', idx, 'c3', e.target.value)} /></td>
                    <td><input type="text" className="cell-input text-center" value={row.c4 || ''} onChange={(e) => updateTableCell('s8', idx, 'c4', e.target.value)} /></td>
                    <td><input type="text" className="cell-input" value={row.c5 || ''} onChange={(e) => updateTableCell('s8', idx, 'c5', e.target.value)} /></td>
                    <td><input type="text" className="cell-input" value={row.c6 || ''} onChange={(e) => updateTableCell('s8', idx, 'c6', e.target.value)} /></td>
                    <td><input type="text" className="cell-input text-center" value={row.c7 || ''} onChange={(e) => updateTableCell('s8', idx, 'c7', e.target.value)} /></td>
                    <td><input type="text" className="cell-input text-right" value={row.c8 || ''} onChange={(e) => updateTableCell('s8', idx, 'c8', e.target.value)} /></td>
                    <td><input type="text" className="cell-input text-right" value={row.c9 || ''} onChange={(e) => updateTableCell('s8', idx, 'c9', e.target.value)} /></td>
                    <td><input type="text" className="cell-input text-center" value={row.c10 || ''} onChange={(e) => updateTableCell('s8', idx, 'c10', e.target.value)} /></td>
                    <td><input type="text" className="cell-input text-center" value={row.c11 || ''} onChange={(e) => updateTableCell('s8', idx, 'c11', e.target.value)} /></td>
                    <td><input type="text" className="cell-input" value={row.c12 || ''} onChange={(e) => updateTableCell('s8', idx, 'c12', e.target.value)} /></td>
                    <td><input type="text" className="cell-input text-center" value={row.c13 || ''} onChange={(e) => updateTableCell('s8', idx, 'c13', e.target.value)} /></td>
                    <td className="text-center print-hide-col no-print">
                      <div className="inline-flex items-center gap-1">
                        {String(row.c3 || '').trim() && (
                          <button
                            type="button"
                            onClick={() => void onPrintSingleRowQr(row, idx)}
                            className="text-blue-700 hover:text-blue-900 font-bold text-[10px] px-1 border border-blue-300 rounded bg-blue-50"
                            title="បោះពុម្ពស្លាក QR សម្រាប់ជួរនេះ"
                          >
                            QR
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => removeTableRow('s8', idx)}
                          className="row-del-btn text-rose-600 hover:text-rose-800 font-bold px-1"
                          title="លុបជួរ"
                        >
                          ✕
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-slate-100 font-bold">
                  <td colSpan={7} className="text-right pr-3 py-1.5">សរុប</td>
                  <td className="text-right pr-1.5">{sheet8Totals.totalQty.toLocaleString('en-US')}</td>
                  <td className="text-right pr-1.5">{sheet8Totals.totalPrice.toLocaleString('en-US')}</td>
                  <td colSpan={4} />
                  <td className="print-hide-col no-print" />
                </tr>
              </tfoot>
            </table>

            <div className="mt-2.5 text-xs flex flex-wrap gap-x-8 gap-y-1 italic">
              <div><span className="font-bold not-italic">(ក):</span> សការិ/ សភការិ/ សភពវ/ សភបទ</div>
              <div><span className="font-bold not-italic">(ខ):</span> ល្អ / មធ្យម / អន់ / ខូច</div>
            </div>
          </div>
        </section>

        {/* ===================================================================== */}
        {/* SHEET 9: ហត្ថលេខាផ្ទៃក្នុង (A4 Portrait)                               */}
        {/* ===================================================================== */}
        <section
          data-sheet-id="9"
          data-orientation="portrait"
          className={`sheet-wrapper ${currentSheetId === 9 ? 'active' : ''}`}
        >
          <div className="paper paper-portrait text-[13px] leading-relaxed">
            <div className="text-center mb-6">
              <div className="font-moul text-base">ព្រះរាជាណាចក្រកម្ពុជា</div>
              <div className="font-moul text-sm mt-1">ជាតិ សាសនា ព្រះមហាក្សត្រ</div>
            </div>

            <div className="text-center font-moul text-base mb-8">
              តារាងបញ្ជីសារពើភណ្ឌទ្រព្យសម្បត្តិរដ្ឋ &nbsp; ឆ្នាំ(១)៖
              <input type="text" value={getField('s9_year')} onChange={(e) => setField('s9_year', e.target.value)} className="doc-input font-moul text-base text-center w-24" />
            </div>

            <div className="space-y-3 mb-12">
              <div>
                <span className="font-bold">អាជ្ញាធរកាន់កាប់ទ្រព្យសម្បត្តិរដ្ឋ (២) ៖</span> ក្រសួងអប់រំ យុវជន និងកីឡា
              </div>
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-2">
                <span className="font-bold">អង្គភាពប្រើប្រាស់ (៣) ៖</span>
                <span>មន្ទីរអប់រំ យុវជន និងកីឡា ខេត្ត</span>
                <input type="text" value={getField('s9_province')} onChange={(e) => setField('s9_province', e.target.value)} className="doc-input w-40" />
                <span className="font-bold">ប្រភេទ (៤)៖</span>
                <input type="text" value={getField('s9_type')} onChange={(e) => setField('s9_type', e.target.value)} className="doc-input w-12 text-center" />
                <span className="font-bold">លេខ(៥)៖</span>
                <input type="text" value={getField('s9_no1')} onChange={(e) => setField('s9_no1', e.target.value)} className="doc-input w-12 text-center" />
                <span>/ (៦)៖</span>
                <input type="text" value={getField('s9_no2')} onChange={(e) => setField('s9_no2', e.target.value)} className="doc-input w-12 text-center" />
              </div>
              <div className="flex items-baseline gap-1">
                <span className="font-bold whitespace-nowrap">ការិយាល័យប្រើប្រាស់៖</span>
                <span>ការិយាល័យអប់រំ យុវជន និងកីឡា</span>
                <input type="text" value={getField('s9_district')} onChange={(e) => setField('s9_district', e.target.value)} className="doc-input flex-1" />
              </div>
              <div className="flex items-baseline gap-1">
                <span className="font-bold whitespace-nowrap">សាលា</span>
                <input type="text" value={getField('s9_school')} onChange={(e) => setField('s9_school', e.target.value)} className="doc-input flex-1" />
              </div>
            </div>

            {/* 2-Column Signature Section */}
            <div className="grid grid-cols-2 gap-8 mt-14 pt-4">
              <div className="text-center flex flex-col justify-between min-h-[240px]">
                <div>
                  <div className="font-bold">បានឃើញ និងឯកភាព</div>
                  <div className="font-moul text-sm mt-2">នាយក(៨)</div>
                </div>
                <div className="mt-28">
                  <input
                    type="text"
                    value={getField('s9_director_name')}
                    onChange={(e) => setField('s9_director_name', e.target.value)}
                    className="doc-input w-56 text-center font-bold"
                    placeholder="ឈ្មោះនាយកសាលា"
                  />
                </div>
              </div>

              <div className="text-center">
                <div className="text-xs mb-3 flex justify-center items-baseline flex-wrap gap-1">
                  <span>ថ្ងៃ</span>
                  <input type="text" value={getField('s9_day')} onChange={(e) => setField('s9_day', e.target.value)} className="doc-input w-10 text-center" />
                  <span>ខែ</span>
                  <input type="text" value={getField('s9_month')} onChange={(e) => setField('s9_month', e.target.value)} className="doc-input w-14 text-center" />
                  <span>ឆ្នាំ</span>
                  <input type="text" value={getField('s9_kh_year')} onChange={(e) => setField('s9_kh_year', e.target.value)} className="doc-input w-14 text-center" />
                  <span>/</span>
                  <input type="text" value={getField('s9_date_slash')} onChange={(e) => setField('s9_date_slash', e.target.value)} className="doc-input w-24 text-center" placeholder="....../....../......" />
                </div>
                <div className="font-moul text-sm mb-6">ក្រុមការងារបញ្ជីសារពើភណ្ឌទ្រព្យសម្បត្តិរដ្ឋ(៧)</div>

                <div className="text-left space-y-5 pl-4 mt-6">
                  <div className="flex items-baseline gap-2">
                    <span className="font-bold">១.</span>
                    <input type="text" value={getField('s9_member1')} onChange={(e) => setField('s9_member1', e.target.value)} className="doc-input flex-1" placeholder="ឈ្មោះ និងហត្ថលេខា" />
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="font-bold">២.</span>
                    <input type="text" value={getField('s9_member2')} onChange={(e) => setField('s9_member2', e.target.value)} className="doc-input flex-1" placeholder="ឈ្មោះ និងហត្ថលេខា" />
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="font-bold">៣.</span>
                    <input type="text" value={getField('s9_member3')} onChange={(e) => setField('s9_member3', e.target.value)} className="doc-input flex-1" placeholder="ឈ្មោះ និងហត្ថលេខា" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* QR Code Generator Modal for MoEYS Forms 5, 6, 7, 8, 9 */}
      {qrFormsModalOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-5">
          <div className="bg-white rounded-2xl shadow-2xl max-w-5xl w-full max-h-[92vh] flex flex-col overflow-hidden border border-slate-200 text-slate-900">
            <div className="bg-slate-900 text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div>
                <h3 className="font-extrabold text-sm sm:text-base">
                  📱 QR Code សម្រាប់បំពេញទិន្នន័យទ្រព្យសម្បត្តិរដ្ឋ (តារាងទី ៥ – ៩)
                </h3>
                <p className="text-[11px] text-slate-300 mt-0.5">
                  ក្រុមការងារសារពើភណ្ឌអាចស្កែន QR តាមទូរស័ព្ទដើម្បីបញ្ចូលទិន្នន័យចូលតារាងទី ៥, ៦ (បន្ថែមអគារ), ៧, ៨ និង ៩ ដោយផ្ទាល់!
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handlePrintQrFormsPosterA4()}
                  className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold"
                >
                  🖨️ បោះពុម្ពផ្ទាំង QR ទាំង ៥ តារាង (A4)
                </button>
                {canEdit && (
                  <button
                    type="button"
                    disabled={rotatingToken}
                    onClick={() => void handleRotateQrToken()}
                    className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold disabled:opacity-60"
                  >
                    🔄 {rotatingToken ? 'កំពុងប្តូរ...' : 'ប្តូរកូដ QR ថ្មី'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setQrFormsModalOpen(false)}
                  className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold"
                >
                  ✕ បិទ
                </button>
              </div>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 bg-slate-50">
              {QR_FORM_CARDS.map((card) => {
                const url = buildFormQrUrl(card.id);
                const imgSrc = qrImages[card.id] || '';
                const previewId: PropQrFormId = card.id === 'all' ? '5' : card.id;
                return (
                  <div
                    key={card.id}
                    className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col items-center text-center shadow-xs"
                  >
                    <span
                      className="inline-block text-white text-[11px] font-extrabold px-3 py-0.5 rounded-full mb-1.5"
                      style={{ backgroundColor: card.color }}
                    >
                      {card.badge}
                    </span>
                    <div className="font-extrabold text-xs text-slate-900 min-h-[32px] flex items-center">
                      {card.title}
                    </div>
                    <div className="my-2.5 p-2 rounded-xl border border-slate-200 bg-white">
                      {imgSrc ? (
                        <img src={imgSrc} alt={card.title} className="w-40 h-40 object-contain" />
                      ) : (
                        <div className="w-40 h-40 flex items-center justify-center text-xs text-slate-400">
                          កំពុងបង្កើត QR...
                        </div>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 leading-relaxed mb-3 flex-1">{card.desc}</p>
                    <div className="w-full flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(url);
                            notify(`បានចម្លងតំណ ${card.badge} រួចរាល់!`, 'success');
                          } catch {
                            notify('មិនអាចចម្លងតំណបានទេ!', 'error');
                          }
                        }}
                        className="flex-1 px-2.5 py-1.5 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 text-[11px] font-bold"
                      >
                        📋 ចម្លងតំណ
                      </button>
                      {onPreviewQrForm && (
                        <button
                          type="button"
                          onClick={() => {
                            setQrFormsModalOpen(false);
                            onPreviewQrForm(previewId, book.formQrToken || '');
                          }}
                          className="flex-1 px-2.5 py-1.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-[11px] font-bold"
                        >
                          📱 បើកទម្រង់ផ្ទាល់
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Custom Reset Confirmation Modal */}
      {resetModalOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6 border border-slate-200 text-slate-900">
            <h3 className="text-lg font-bold text-slate-900 mb-2">បញ្ជាក់ការលុបទិន្នន័យ</h3>
            <p className="text-sm text-slate-600 mb-6">
              តើអ្នកពិតជាចង់លុបទិន្នន័យទាំងអស់ដែលបានបំពេញ និងត្រឡប់ទៅទម្រង់ដើមវិញមែនទេ? សកម្មភាពនេះមិនអាចត្រឡប់ក្រោយបានទេ។
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResetModalOpen(false)}
                className="px-4 py-2 rounded-lg text-sm font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
              >
                បោះបង់
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmResetAll()}
                className="px-4 py-2 rounded-lg text-sm font-medium bg-rose-600 hover:bg-rose-700 text-white transition"
              >
                លុបទិន្នន័យទាំងអស់
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
