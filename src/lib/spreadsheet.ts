import * as XLSX from 'xlsx';
import { CurrencyCode, LocumShift, PaymentStatus } from '../types/locum';
import {
  buildClinicSummaries,
  buildMonthlyBuckets,
  generateShiftId,
  round2,
  shiftTotal,
  todayIso,
} from './calculations';

export type ImportField =
  | 'facility'
  | 'date'
  | 'hours'
  | 'rate'
  | 'incentive'
  | 'total'
  | 'status'
  | 'department'
  | 'paymentDate'
  | 'invoiceRef'
  | 'notes';

export type ColumnMapping = Partial<Record<ImportField, string>>;

export interface ParsedWorkbook {
  fileName: string;
  sheetNames: string[];
  workbook: XLSX.WorkBook;
}

export interface SheetData {
  headers: string[];
  rows: Record<string, unknown>[];
  suggestedMapping: ColumnMapping;
}

export interface MappedRowResult {
  rowIndex: number;
  shift: LocumShift | null;
  error?: string;
  warning?: string;
}

const FIELD_PATTERNS: Record<ImportField, RegExp[]> = {
  facility: [
    /^(clinic|hospital|facility|site|location|place|workplace|practice|name|centre|center)/i,
    /(clinic|hospital|facility|site|practice)/i,
  ],
  date: [
    /^(date|shift\s*date|work\s*date|duty\s*date|day|tarikh)$/i,
    /(shift\s*date|date)/i,
  ],
  hours: [
    /^(hours?|hrs?|duration|length|time|jam)$/i,
    /(hour|hrs|duration)/i,
  ],
  rate: [
    /^(hourly\s*rate|rate|rate\/hr|per\s*hour|fee\/hr|kadar)$/i,
    /(rate|\/hr|hourly)/i,
  ],
  incentive: [
    /^(incentive|procedure(\s*incentive)?|bonus|allowance|extra|claim|add[- ]?on|elaun|insentif)$/i,
    /(incentive|procedure|bonus|allowance|commission)/i,
  ],
  total: [
    /^(total|amount|gross|pay|earnings?|sum|jumlah)$/i,
    /(total|amount|gross)/i,
  ],
  status: [
    /^(status|payment\s*status|paid\??|state|settled)$/i,
    /(status|paid|settle)/i,
  ],
  department: [
    /^(dept|department|unit|ward|shift\s*type|specialty|session)$/i,
    /(department|ward|unit|specialty|session)/i,
  ],
  paymentDate: [
    /^(payment\s*date|paid\s*date|paid\s*on|date\s*paid|settled\s*date)$/i,
    /(payment\s*date|paid\s*on|date\s*paid)/i,
  ],
  invoiceRef: [
    /^(invoice|inv|ref|reference|invoice\s*no|invoice\s*ref|receipt)$/i,
    /(invoice|ref)/i,
  ],
  notes: [
    /^(notes?|remarks?|comment|description|memo|catatan)$/i,
    /(note|remark|comment|desc)/i,
  ],
};

export async function readSpreadsheetFile(file: File): Promise<ParsedWorkbook> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: false });
  if (!workbook.SheetNames.length) {
    throw new Error('This file does not contain any readable sheets.');
  }
  return {
    fileName: file.name,
    sheetNames: workbook.SheetNames,
    workbook,
  };
}

export function extractSheetData(workbook: XLSX.WorkBook, sheetName: string): SheetData {
  const sheet = workbook.Sheets[sheetName];
  if (!sheet) {
    return { headers: [], rows: [], suggestedMapping: {} };
  }
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: '',
    blankrows: false,
  });

  if (matrix.length === 0) {
    return { headers: [], rows: [], suggestedMapping: {} };
  }

  // Pick the first row with at least 2 non-empty cells as header row
  let headerRowIdx = 0;
  for (let i = 0; i < Math.min(matrix.length, 10); i += 1) {
    const nonEmpty = (matrix[i] || []).filter((cell) => String(cell ?? '').trim() !== '').length;
    if (nonEmpty >= 2) {
      headerRowIdx = i;
      break;
    }
  }

  const rawHeaders = matrix[headerRowIdx] || [];
  const seen = new Map<string, number>();
  const headers = rawHeaders.map((cell, idx) => {
    const base = String(cell ?? '').trim() || `Column ${idx + 1}`;
    const count = seen.get(base) || 0;
    seen.set(base, count + 1);
    return count === 0 ? base : `${base} (${count + 1})`;
  });

  const rows: Record<string, unknown>[] = [];
  for (let r = headerRowIdx + 1; r < matrix.length; r += 1) {
    const line = matrix[r] || [];
    const hasValue = line.some((cell) => String(cell ?? '').trim() !== '');
    if (!hasValue) continue;
    const obj: Record<string, unknown> = {};
    headers.forEach((h, idx) => {
      obj[h] = line[idx] ?? '';
    });
    rows.push(obj);
  }

  const suggestedMapping = autoMapHeaders(headers);
  return { headers, rows, suggestedMapping };
}

function autoMapHeaders(headers: string[]): ColumnMapping {
  const mapping: ColumnMapping = {};
  const usedHeaders = new Set<string>();

  const fieldOrder: ImportField[] = [
    'facility',
    'date',
    'paymentDate',
    'hours',
    'rate',
    'incentive',
    'status',
    'department',
    'invoiceRef',
    'notes',
    'total',
  ];

  // Pass 1: exact-ish patterns
  for (const field of fieldOrder) {
    for (const h of headers) {
      if (usedHeaders.has(h)) continue;
      if (FIELD_PATTERNS[field][0].test(h.trim())) {
        mapping[field] = h;
        usedHeaders.add(h);
        break;
      }
    }
  }

  // Pass 2: looser substring patterns
  for (const field of fieldOrder) {
    if (mapping[field]) continue;
    for (const h of headers) {
      if (usedHeaders.has(h)) continue;
      if (FIELD_PATTERNS[field][1]?.test(h.trim())) {
        mapping[field] = h;
        usedHeaders.add(h);
        break;
      }
    }
  }

  return mapping;
}

export function parseNumericValue(val: unknown): number {
  if (typeof val === 'number') return Number.isFinite(val) ? val : NaN;
  const s = String(val ?? '').trim();
  if (!s || s === '-' || s === '–') return 0;
  // Remove currency prefixes like RM, S$, A$, £, $, €, commas, and trailing h/hr/hrs
  const cleaned = s
    .replace(/^(RM|MYR|USD|GBP|SGD|AUD|EUR|S\$|A\$|[$£€])\s*/i, '')
    .replace(/\s*(hours?|hrs?|h)$/i, '')
    .replace(/,/g, '')
    .replace(/\s+/g, '');
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : NaN;
}

export function parseDateValue(val: unknown): string | null {
  if (val === null || val === undefined || String(val).trim() === '') return null;

  // Excel serial date number
  if (typeof val === 'number' && val > 20000 && val < 90000) {
    const parsed = XLSX.SSF.parse_date_code(val);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      return `${String(parsed.y).padStart(4, '0')}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`;
    }
  }

  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return `${val.getFullYear()}-${String(val.getMonth() + 1).padStart(2, '0')}-${String(val.getDate()).padStart(2, '0')}`;
  }

  const s = String(val).trim();

  // Numeric string Excel serial
  if (/^\d{5}(\.\d+)?$/.test(s)) {
    const num = Number(s);
    if (num > 20000 && num < 90000) {
      const parsed = XLSX.SSF.parse_date_code(num);
      if (parsed && parsed.y && parsed.m && parsed.d) {
        return `${String(parsed.y).padStart(4, '0')}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`;
      }
    }
  }

  // ISO YYYY-MM-DD or YYYY/MM/DD
  const iso = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (iso) {
    const y = Number(iso[1]);
    const m = Number(iso[2]);
    const d = Number(iso[3]);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  // DD/MM/YYYY or DD-MM-YYYY (common in Malaysia, UK, SG, AU)
  const dmy = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/);
  if (dmy) {
    let a = Number(dmy[1]);
    let b = Number(dmy[2]);
    let y = Number(dmy[3]);
    if (y < 100) y += 2000;
    // If second number > 12, swap assuming MM/DD/YYYY
    if (b > 12 && a <= 12) {
      const tmp = a;
      a = b;
      b = tmp;
    }
    if (b >= 1 && b <= 12 && a >= 1 && a <= 31) {
      return `${y}-${String(b).padStart(2, '0')}-${String(a).padStart(2, '0')}`;
    }
  }

  // Fallback JS Date parsing for strings like "12 Jan 2026" or "January 5, 2026"
  const jsDate = new Date(s);
  if (!Number.isNaN(jsDate.getTime())) {
    return `${jsDate.getFullYear()}-${String(jsDate.getMonth() + 1).padStart(2, '0')}-${String(jsDate.getDate()).padStart(2, '0')}`;
  }

  return null;
}

export function parseStatusValue(val: unknown): PaymentStatus {
  const s = String(val ?? '').trim().toLowerCase();
  if (!s) return 'pend';
  if (/^(paid|yes|y|true|1|settled|received|cleared|complete|completed|done|lunas)$/.test(s)) {
    return 'paid';
  }
  if (s.includes('paid') && !s.includes('unpaid') && !s.includes('not')) {
    return 'paid';
  }
  if (s.includes('received') || s.includes('settled')) {
    return 'paid';
  }
  return 'pend';
}

export function applyColumnMapping(
  rows: Record<string, unknown>[],
  mapping: ColumnMapping
): MappedRowResult[] {
  return rows.map((row, index) => {
    const rawFacility = mapping.facility ? String(row[mapping.facility] ?? '').trim() : '';
    if (!rawFacility) {
      return { rowIndex: index + 1, shift: null, error: 'Missing clinic / hospital name' };
    }

    const rawDate = mapping.date ? row[mapping.date] : '';
    const date = parseDateValue(rawDate);
    if (!date) {
      return { rowIndex: index + 1, shift: null, error: `Invalid date: "${String(rawDate || '')}"` };
    }

    let hours = mapping.hours ? parseNumericValue(row[mapping.hours]) : NaN;
    let rate = mapping.rate ? parseNumericValue(row[mapping.rate]) : NaN;
    const incentive = mapping.incentive ? Math.max(0, parseNumericValue(row[mapping.incentive]) || 0) : 0;
    const totalVal = mapping.total ? parseNumericValue(row[mapping.total]) : NaN;

    let warning: string | undefined;

    if (!Number.isFinite(hours) || hours <= 0) {
      if (Number.isFinite(totalVal) && totalVal > 0 && Number.isFinite(rate) && rate > 0) {
        hours = round2((totalVal - incentive) / rate);
        warning = 'Hours derived from total & rate';
      } else {
        hours = Number.isFinite(hours) && hours >= 0 ? hours : 0;
      }
    }

    if (!Number.isFinite(rate) || rate < 0) {
      if (Number.isFinite(totalVal) && totalVal > 0 && hours > 0) {
        rate = round2(Math.max(0, totalVal - incentive) / hours);
        warning = 'Rate derived from total & hours';
      } else {
        return { rowIndex: index + 1, shift: null, error: 'Missing valid hourly rate (or total + hours)' };
      }
    }

    const paymentDateRaw = mapping.paymentDate ? row[mapping.paymentDate] : '';
    const paymentDate = paymentDateRaw ? parseDateValue(paymentDateRaw) || undefined : undefined;

    const shift: LocumShift = {
      id: generateShiftId(),
      facility: rawFacility,
      date,
      hours: round2(hours),
      rate: round2(rate),
      incentive: round2(incentive),
      status: mapping.status ? parseStatusValue(row[mapping.status]) : paymentDate ? 'paid' : 'pend',
      department: mapping.department ? String(row[mapping.department] ?? '').trim() || undefined : undefined,
      paymentDate,
      invoiceRef: mapping.invoiceRef ? String(row[mapping.invoiceRef] ?? '').trim() || undefined : undefined,
      notes: mapping.notes ? String(row[mapping.notes] ?? '').trim() || undefined : undefined,
      createdAt: new Date().toISOString(),
    };

    return { rowIndex: index + 1, shift, warning };
  });
}

export function buildExcelWorkbookBlob(shifts: LocumShift[], cur: CurrencyCode): { blob: Blob; filename: string } {
  const sorted = [...shifts].sort((a, b) => a.date.localeCompare(b.date));

  const shiftRows = sorted.map((s) => ({
    Date: s.date,
    'Clinic / Hospital': s.facility,
    Department: s.department || '',
    Hours: s.hours,
    [`Hourly Rate (${cur})`]: s.rate,
    [`Procedure Incentive (${cur})`]: s.incentive || 0,
    [`Total (${cur})`]: shiftTotal(s),
    Status: s.status === 'paid' ? 'Paid' : 'Awaiting',
    'Payment Date': s.paymentDate || '',
    'Invoice Ref': s.invoiceRef || '',
    Notes: s.notes || '',
  }));

  const monthly = buildMonthlyBuckets(sorted, 'all').map((b) => ({
    Month: b.fullLabel,
    Shifts: b.shifts,
    Hours: b.hours,
    [`Paid (${cur})`]: b.paid,
    [`Awaiting (${cur})`]: b.pending,
    [`Total (${cur})`]: b.total,
    [`Cumulative (${cur})`]: b.cumulative,
  }));

  const clinics = buildClinicSummaries(sorted).map((c) => ({
    'Clinic / Hospital': c.facility,
    Shifts: c.shiftCount,
    Hours: c.totalHours,
    [`Avg Hourly Rate (${cur})`]: c.avgRate,
    [`Effective Rate (${cur})`]: c.effectiveRate,
    [`Incentives (${cur})`]: c.totalIncentive,
    [`Paid (${cur})`]: c.totalPaid,
    [`Awaiting (${cur})`]: c.totalPending,
    [`Total Earned (${cur})`]: c.totalEarned,
  }));

  const wb = XLSX.utils.book_new();
  const wsShifts = XLSX.utils.json_to_sheet(shiftRows.length ? shiftRows : [{
    Date: '',
    'Clinic / Hospital': '',
    Department: '',
    Hours: '',
    [`Hourly Rate (${cur})`]: '',
    [`Procedure Incentive (${cur})`]: '',
    [`Total (${cur})`]: '',
    Status: '',
    'Payment Date': '',
    'Invoice Ref': '',
    Notes: '',
  }]);
  wsShifts['!cols'] = [
    { wch: 12 }, { wch: 28 }, { wch: 16 }, { wch: 8 }, { wch: 16 },
    { wch: 22 }, { wch: 14 }, { wch: 12 }, { wch: 14 }, { wch: 14 }, { wch: 28 },
  ];
  XLSX.utils.book_append_sheet(wb, wsShifts, 'Shifts');

  const wsMonthly = XLSX.utils.json_to_sheet(monthly);
  wsMonthly['!cols'] = [{ wch: 18 }, { wch: 8 }, { wch: 8 }, { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 16 }];
  XLSX.utils.book_append_sheet(wb, wsMonthly, 'Monthly Summary');

  const wsClinics = XLSX.utils.json_to_sheet(clinics);
  wsClinics['!cols'] = [
    { wch: 28 }, { wch: 8 }, { wch: 8 }, { wch: 16 }, { wch: 16 },
    { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 16 },
  ];
  XLSX.utils.book_append_sheet(wb, wsClinics, 'Clinic Summary');

  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
  return {
    blob: new Blob([out], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
    filename: `locum-ledger-${todayIso()}.xlsx`,
  };
}

export function buildCsvBlob(shifts: LocumShift[]): { blob: Blob; filename: string } {
  const sorted = [...shifts].sort((a, b) => a.date.localeCompare(b.date));
  const rows = sorted.map((s) => ({
    Date: s.date,
    Clinic: s.facility,
    Department: s.department || '',
    Hours: s.hours,
    Rate: s.rate,
    Incentive: s.incentive || 0,
    Total: shiftTotal(s),
    Status: s.status === 'paid' ? 'Paid' : 'Awaiting',
    PaymentDate: s.paymentDate || '',
    InvoiceRef: s.invoiceRef || '',
    Notes: s.notes || '',
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  const csv = XLSX.utils.sheet_to_csv(ws);
  return {
    blob: new Blob([csv], { type: 'text/csv;charset=utf-8' }),
    filename: `locum-ledger-${todayIso()}.csv`,
  };
}

export function downloadTemplateCsv(): void {
  const sample = [
    {
      Date: '2026-01-10',
      Clinic: 'Klinik Sentral',
      Department: 'GP Outpatient',
      Hours: 8,
      Rate: 50,
      Incentive: 40,
      Status: 'Paid',
      PaymentDate: '2026-01-20',
      InvoiceRef: 'INV-001',
      Notes: 'Weekend morning shift',
    },
    {
      Date: '2026-01-18',
      Clinic: 'Poliklinik Utama',
      Department: 'Emergency',
      Hours: 6,
      Rate: 55,
      Incentive: 0,
      Status: 'Awaiting',
      PaymentDate: '',
      InvoiceRef: 'INV-002',
      Notes: 'Evening locum coverage',
    },
  ];
  const ws = XLSX.utils.json_to_sheet(sample);
  const csv = XLSX.utils.sheet_to_csv(ws);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  triggerBlobDownload(blob, 'locum-import-template.csv');
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
