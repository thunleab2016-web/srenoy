import * as XLSX from 'xlsx';
import html2canvas from 'html2canvas-pro';
import { jsPDF } from 'jspdf';
import { clearAutoLogoutSuspension, suspendAutoLogout } from './sessionGuard';

export function exportObjectsToExcel(
  rows: Record<string, string | number>[],
  sheetName: string,
  fileName: string
): void {
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  XLSX.writeFile(wb, fileName.endsWith('.xlsx') ? fileName : `${fileName}.xlsx`);
}

export function exportAoAToExcel(
  aoa: (string | number)[][],
  sheetName: string,
  fileName: string,
  options?: {
    merges?: XLSX.Range[];
    cols?: XLSX.ColInfo[];
  }
): void {
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  if (options?.merges?.length) ws['!merges'] = options.merges;
  if (options?.cols?.length) ws['!cols'] = options.cols;
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  XLSX.writeFile(wb, fileName.endsWith('.xlsx') ? fileName : `${fileName}.xlsx`);
}

export function exportTableToExcel(tableEl: HTMLTableElement | null, sheetName: string, fileName: string): void {
  if (!tableEl) return;
  const wb = XLSX.utils.table_to_book(tableEl, { sheet: sheetName.slice(0, 31) });
  XLSX.writeFile(wb, fileName.endsWith('.xlsx') ? fileName : `${fileName}.xlsx`);
}

export async function readExcelFileToObjects(file: File): Promise<Record<string, string>[]> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const firstSheet = wb.SheetNames[0];
  if (!firstSheet) return [];
  const ws = wb.Sheets[firstSheet];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '', raw: false });
  return rawRows.map((r) => {
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(r)) {
      const cleanKey = String(k || '').trim();
      if (cleanKey) out[cleanKey] = String(v ?? '').trim();
    }
    return out;
  });
}

export async function readExcelFileToMatrix(file: File): Promise<string[][]> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const firstSheet = wb.SheetNames[0];
  if (!firstSheet) return [];
  const ws = wb.Sheets[firstSheet];
  const aoa = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '', raw: false });
  return aoa
    .map((row) => (Array.isArray(row) ? row.map((c) => String(c ?? '').trim()) : []))
    .filter((row) => row.some((c) => c !== ''));
}

export function matrixToTsv(matrix: string[][]): string {
  return matrix.map((row) => row.map((c) => c.replace(/\t|\r|\n/g, ' ')).join('\t')).join('\n');
}

function triggerBlobDownload(blob: Blob, fileName: string): void {
  suspendAutoLogout(4_000);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.rel = 'noopener';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  setTimeout(() => {
    try {
      document.body.removeChild(link);
    } catch {
      // ignore
    }
    URL.revokeObjectURL(url);
  }, 5000);
}

function sanitizeFileName(raw: string, ext: string): string {
  const cleaned = String(raw || 'document')
    .replace(/[\\/:*?"<>|]+/g, '_')
    .trim();
  const lower = cleaned.toLowerCase();
  if (ext === '.jpg' && (lower.endsWith('.jpg') || lower.endsWith('.jpeg'))) return cleaned;
  if (lower.endsWith(ext)) return cleaned;
  return `${cleaned}${ext}`;
}

function prepareCloneForCapture(_clonedDoc: Document, clonedEl: HTMLElement): void {
  const siemreapStack = "'Khmer OS Siemreap', 'Siemreap', system-ui, sans-serif";
  const muolStack = "'Khmer OS Muol Light', 'Moul', serif";
  const monoStack = "'JetBrains Mono', 'Khmer OS Siemreap', 'Siemreap', monospace";

  // Ensure root element is cleanly visible and expanded for full-width table capture
  clonedEl.style.fontFamily = siemreapStack;
  clonedEl.style.backgroundColor = '#ffffff';
  clonedEl.style.overflow = 'visible';
  clonedEl.style.maxHeight = 'none';
  if (clonedEl.style.position === 'fixed') {
    clonedEl.style.left = '0';
    clonedEl.style.top = '0';
  }

  // Hide action buttons / no-print columns in exported files
  clonedEl.querySelectorAll<HTMLElement>('.no-print, .print\\:hidden').forEach((node) => {
    node.style.display = 'none';
  });

  // Reveal official print-only headers & lunar-date footers inside captured exports
  clonedEl.querySelectorAll<HTMLElement>('.print\\:block').forEach((node) => {
    node.style.display = 'block';
  });
  clonedEl.querySelectorAll<HTMLElement>('.print\\:flex').forEach((node) => {
    node.style.display = 'flex';
  });

  // Expand horizontal scroll wrappers so wide landscape tables are not clipped on mobile
  clonedEl
    .querySelectorAll<HTMLElement>('.overflow-x-auto, .overflow-auto, .overflow-y-auto')
    .forEach((node) => {
      node.style.overflow = 'visible';
      node.style.maxHeight = 'none';
    });

  // Apply explicit Khmer font stacks so html2canvas-pro renders glyphs consistently
  clonedEl.querySelectorAll<HTMLElement>('*').forEach((node) => {
    if (node.classList.contains('font-muol')) {
      node.style.fontFamily = muolStack;
    } else if (node.classList.contains('font-mono-num')) {
      node.style.fontFamily = monoStack;
    } else if (!node.style.fontFamily) {
      node.style.fontFamily = siemreapStack;
    }
  });
}

async function waitForImages(element: HTMLElement): Promise<void> {
  const imgs = Array.from(element.querySelectorAll('img'));
  await Promise.all(
    imgs.map(
      (img) =>
        new Promise<void>((resolve) => {
          if (img.complete) {
            resolve();
            return;
          }
          const done = () => resolve();
          img.addEventListener('load', done, { once: true });
          img.addEventListener('error', done, { once: true });
          setTimeout(done, 2500);
        })
    )
  );
}

async function renderElementToCanvas(
  element: HTMLElement,
  orientation: 'portrait' | 'landscape' = 'portrait'
): Promise<HTMLCanvasElement> {
  if (typeof document !== 'undefined' && 'fonts' in document) {
    try {
      await document.fonts.ready;
    } catch {
      // ignore font readiness error
    }
  }
  await waitForImages(element);

  // Measure actual full content dimensions (including horizontally scrollable tables)
  const hasTable = Boolean(element.querySelector('table'));
  let maxChildWidth = element.scrollWidth || element.offsetWidth || 800;
  element.querySelectorAll<HTMLElement>('table, .overflow-x-auto').forEach((child) => {
    if (child.scrollWidth > maxChildWidth) {
      maxChildWidth = child.scrollWidth + 24;
    }
  });

  // Guarantee clean desktop/A4 proportions even when exporting from a narrow phone screen
  const minReadableWidth =
    orientation === 'landscape'
      ? hasTable
        ? 980
        : 860
      : hasTable || element.classList.contains('print-target')
      ? 720
      : 360;

  const targetWidth = Math.max(element.offsetWidth || 0, maxChildWidth, minReadableWidth);
  const estHeight = Math.max(element.scrollHeight || 0, element.offsetHeight || 0, 200);

  // Keep total canvas pixels safely within mobile browser memory limits (~12M pixels)
  const rawPixels = targetWidth * estHeight;
  const scale = rawPixels > 4_000_000 ? 1.5 : 2;

  const canvas = await html2canvas(element, {
    scale,
    useCORS: true,
    allowTaint: false,
    backgroundColor: '#ffffff',
    logging: false,
    width: targetWidth,
    windowWidth: Math.max(targetWidth + 40, 1024),
    scrollX: 0,
    scrollY: 0,
    onclone: (clonedDoc, clonedEl) => {
      clonedEl.style.width = `${targetWidth}px`;
      clonedEl.style.minWidth = `${targetWidth}px`;
      clonedEl.style.boxSizing = 'border-box';
      prepareCloneForCapture(clonedDoc, clonedEl);
    },
  });

  if (!canvas || canvas.width === 0 || canvas.height === 0) {
    throw new Error('មិនអាចបង្កើតរូបភាពឯកសារបានទេ (ផ្ទៃទទេ)');
  }
  return canvas;
}

function buildPdfFromCanvas(
  canvas: HTMLCanvasElement,
  orientation: 'portrait' | 'landscape' = 'portrait'
): jsPDF {
  const pdf = new jsPDF({
    orientation,
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 8;
  const usableWidth = pageWidth - margin * 2;
  const usableHeight = pageHeight - margin * 2;

  // How many source canvas pixels fit into one PDF page height at usableWidth
  const pxPerMm = canvas.width / usableWidth;
  const sliceHeightPx = Math.max(1, Math.floor(usableHeight * pxPerMm));

  let offsetY = 0;
  let pageIndex = 0;

  while (offsetY < canvas.height) {
    const currentSlicePx = Math.min(sliceHeightPx, canvas.height - offsetY);
    const sliceCanvas = document.createElement('canvas');
    sliceCanvas.width = canvas.width;
    sliceCanvas.height = currentSlicePx;

    const ctx = sliceCanvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
      ctx.drawImage(
        canvas,
        0,
        offsetY,
        canvas.width,
        currentSlicePx,
        0,
        0,
        canvas.width,
        currentSlicePx
      );
    }

    const sliceData = sliceCanvas.toDataURL('image/jpeg', 0.94);
    const sliceHeightMm = currentSlicePx / pxPerMm;

    if (pageIndex > 0) {
      pdf.addPage();
    }
    pdf.addImage(sliceData, 'JPEG', margin, margin, usableWidth, sliceHeightMm, undefined, 'FAST');

    offsetY += currentSlicePx;
    pageIndex++;
  }

  return pdf;
}

export async function exportElementToPdf(
  element: HTMLElement | null,
  fileName: string,
  orientation: 'portrait' | 'landscape' = 'portrait'
): Promise<void> {
  if (!element) {
    throw new Error('រកមិនឃើញទិន្នន័យសម្រាប់ទាញយក PDF ទេ');
  }
  const canvas = await renderElementToCanvas(element, orientation);
  const pdf = buildPdfFromCanvas(canvas, orientation);
  const blob = pdf.output('blob');
  triggerBlobDownload(blob, sanitizeFileName(fileName, '.pdf'));
}

export async function exportElementToPdfFile(
  element: HTMLElement | null,
  fileName: string,
  orientation: 'portrait' | 'landscape' = 'portrait'
): Promise<File | null> {
  if (!element) return null;
  const canvas = await renderElementToCanvas(element, orientation);
  const pdf = buildPdfFromCanvas(canvas, orientation);
  const blob = pdf.output('blob');
  const finalName = sanitizeFileName(fileName, '.pdf');
  return new File([blob], finalName, { type: 'application/pdf' });
}

export async function exportElementAsJpg(
  element: HTMLElement | null,
  fileName: string
): Promise<void> {
  if (!element) {
    throw new Error('រកមិនឃើញទិន្នន័យសម្រាប់ទាញយក JPG ទេ');
  }
  const hasWideTable = Boolean(element.querySelector('table'));
  const canvas = await renderElementToCanvas(element, hasWideTable ? 'landscape' : 'portrait');
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.94));
  const finalName = sanitizeFileName(fileName, '.jpg');
  if (blob) {
    triggerBlobDownload(blob, finalName);
  } else {
    const dataUrl = canvas.toDataURL('image/jpeg', 0.94);
    const link = document.createElement('a');
    link.download = finalName;
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
}

export async function exportElementToJpgFile(
  element: HTMLElement | null,
  fileName: string
): Promise<{ file: File; previewUrl: string } | null> {
  if (!element) return null;
  const hasWideTable = Boolean(element.querySelector('table'));
  const canvas = await renderElementToCanvas(element, hasWideTable ? 'landscape' : 'portrait');
  const previewUrl = canvas.toDataURL('image/jpeg', 0.92);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92));
  if (!blob) return null;
  const finalName = sanitizeFileName(fileName, '.jpg');
  return {
    file: new File([blob], finalName, { type: 'image/jpeg' }),
    previewUrl,
  };
}

export async function exportElementAsPng(
  element: HTMLElement | null,
  fileName: string,
  orientation?: 'portrait' | 'landscape'
): Promise<void> {
  if (!element) {
    throw new Error('រកមិនឃើញទិន្នន័យសម្រាប់ទាញយក PNG ទេ');
  }
  const resolvedOrientation = orientation ?? (element.querySelector('table') ? 'landscape' : 'portrait');
  const canvas = await renderElementToCanvas(element, resolvedOrientation);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  const finalName = sanitizeFileName(fileName, '.png');
  if (blob) {
    triggerBlobDownload(blob, finalName);
  } else {
    const dataUrl = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.download = finalName;
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
}

export async function exportElementToPngFile(
  element: HTMLElement | null,
  fileName: string,
  orientation?: 'portrait' | 'landscape'
): Promise<{ file: File; previewUrl: string } | null> {
  if (!element) return null;
  const resolvedOrientation = orientation ?? (element.querySelector('table') ? 'landscape' : 'portrait');
  const canvas = await renderElementToCanvas(element, resolvedOrientation);
  const previewUrl = canvas.toDataURL('image/png');
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) return null;
  const finalName = sanitizeFileName(fileName, '.png');
  return {
    file: new File([blob], finalName, { type: 'image/png' }),
    previewUrl,
  };
}

export function printElementTarget(element: HTMLElement | null): void {
  if (typeof window === 'undefined') return;
  suspendAutoLogout(90_000);
  if (!element) {
    window.addEventListener('afterprint', () => clearAutoLogoutSuspension(450), { once: true });
    window.print();
    return;
  }
  const previousTargets = Array.from(document.querySelectorAll<HTMLElement>('.print-target')).filter(
    (node) => node !== element
  );
  const hadOwnClass = element.classList.contains('print-target');

  previousTargets.forEach((node) => node.classList.remove('print-target'));
  element.classList.add('print-target');

  let cleaned = false;
  const restore = () => {
    if (cleaned) return;
    cleaned = true;
    clearAutoLogoutSuspension(450);
    if (!hadOwnClass) {
      element.classList.remove('print-target');
    }
    previousTargets.forEach((node) => node.classList.add('print-target'));
    window.removeEventListener('afterprint', restore);
  };

  window.addEventListener('afterprint', restore, { once: true });
  setTimeout(restore, 15000);
  window.print();
}

