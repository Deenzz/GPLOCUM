import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
  X,
} from 'lucide-react';
import { CurrencyCode, LocumShift } from '../types/locum';
import {
  applyColumnMapping,
  ColumnMapping,
  downloadTemplateCsv,
  extractSheetData,
  ImportField,
  ParsedWorkbook,
  readSpreadsheetFile,
} from '../lib/spreadsheet';
import {
  formatHours,
  formatMoney,
  formatShortDate,
  shiftFingerprint,
  shiftTotal,
} from '../lib/calculations';

interface ImportModalProps {
  open: boolean;
  existingShifts: LocumShift[];
  cur: CurrencyCode;
  onClose: () => void;
  onImport: (shifts: LocumShift[]) => void;
}

const FIELD_META: { key: ImportField; label: string; required?: boolean }[] = [
  { key: 'facility', label: 'Clinic / Hospital', required: true },
  { key: 'date', label: 'Date', required: true },
  { key: 'hours', label: 'Hours' },
  { key: 'rate', label: 'Hourly Rate' },
  { key: 'incentive', label: 'Incentive / Bonus' },
  { key: 'total', label: 'Total (fallback)' },
  { key: 'status', label: 'Payment Status' },
  { key: 'department', label: 'Department' },
  { key: 'paymentDate', label: 'Payment Date' },
  { key: 'invoiceRef', label: 'Invoice Ref' },
  { key: 'notes', label: 'Notes' },
];

export const ImportModal: React.FC<ImportModalProps> = ({
  open,
  existingShifts,
  cur,
  onClose,
  onImport,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [workbookData, setWorkbookData] = useState<ParsedWorkbook | null>(null);
  const [selectedSheet, setSelectedSheet] = useState<string>('');
  const [mapping, setMapping] = useState<ColumnMapping>({});
  const [skipDuplicates, setSkipDuplicates] = useState(true);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const reset = () => {
    setWorkbookData(null);
    setSelectedSheet('');
    setMapping({});
    setError(null);
    setSkipDuplicates(true);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const processFile = async (file: File) => {
    setError(null);
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!['xlsx', 'xls', 'csv', 'tsv'].includes(ext)) {
      setError('Please upload an Excel (.xlsx, .xls) or CSV (.csv) file.');
      return;
    }
    setLoading(true);
    try {
      const parsed = await readSpreadsheetFile(file);
      const firstSheet = parsed.sheetNames[0];
      const sheetData = extractSheetData(parsed.workbook, firstSheet);
      if (sheetData.rows.length === 0) {
        setError('The selected file appears to be empty.');
        setLoading(false);
        return;
      }
      setWorkbookData(parsed);
      setSelectedSheet(firstSheet);
      setMapping(sheetData.suggestedMapping);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read spreadsheet file.');
    } finally {
      setLoading(false);
    }
  };

  const sheetData = useMemo(() => {
    if (!workbookData || !selectedSheet) return null;
    return extractSheetData(workbookData.workbook, selectedSheet);
  }, [workbookData, selectedSheet]);

  const handleSheetChange = (name: string) => {
    if (!workbookData) return;
    setSelectedSheet(name);
    const data = extractSheetData(workbookData.workbook, name);
    setMapping(data.suggestedMapping);
  };

  const existingFingerprints = useMemo(
    () => new Set(existingShifts.map(shiftFingerprint)),
    [existingShifts]
  );

  const mappedResults = useMemo(() => {
    if (!sheetData) return [];
    return applyColumnMapping(sheetData.rows, mapping);
  }, [sheetData, mapping]);

  const importStats = useMemo(() => {
    const valid: LocumShift[] = [];
    const duplicates: LocumShift[] = [];
    const invalidCount = mappedResults.filter((r) => !r.shift).length;
    const seenInFile = new Set<string>();

    for (const r of mappedResults) {
      if (!r.shift) continue;
      const fp = shiftFingerprint(r.shift);
      if (existingFingerprints.has(fp) || seenInFile.has(fp)) {
        duplicates.push(r.shift);
        if (!skipDuplicates) valid.push(r.shift);
      } else {
        seenInFile.add(fp);
        valid.push(r.shift);
      }
    }

    const totalAmount = valid.reduce((acc, s) => acc + shiftTotal(s), 0);
    return { valid, duplicates, invalidCount, totalAmount };
  }, [mappedResults, existingFingerprints, skipDuplicates]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
      onClick={handleClose}
    >
      <div
        className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-xl bg-white dark:bg-[#141923] border border-[#e4e7ec] dark:border-[#252d3d] shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#e4e7ec] dark:border-[#252d3d]">
          <div>
            <h2
              id="import-modal-title"
              className="text-base font-semibold text-[#141923] dark:text-[#eef2f6]"
            >
              Import shifts from Excel or CSV
            </h2>
            <p className="text-xs text-[#667085] dark:text-[#9aa5b8] mt-0.5">
              Supports .xlsx, .xls, and .csv files with automatic column detection.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close import modal"
            className="p-1.5 rounded-lg text-[#667085] hover:text-[#141923] hover:bg-[#f2f4f7] dark:text-[#9aa5b8] dark:hover:text-white dark:hover:bg-[#1e2636]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {error && (
            <div className="flex items-start gap-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {!workbookData ? (
            <div className="space-y-4">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragging(false);
                  const f = e.dataTransfer.files?.[0];
                  if (f) processFile(f);
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`cursor-pointer rounded-xl border-2 border-dashed p-10 text-center transition-colors ${
                  dragging
                    ? 'border-[#0f766e] bg-[#f0fdfa] dark:bg-teal-950/20'
                    : 'border-[#d0d5dd] dark:border-[#2e3748] hover:border-[#0f766e] hover:bg-[#f9fafb] dark:hover:bg-[#19202e]'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv,.tsv"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) processFile(f);
                  }}
                />
                <Upload className="h-8 w-8 mx-auto text-[#0f766e] dark:text-[#2dd4bf] mb-3" />
                <p className="text-sm font-semibold text-[#141923] dark:text-[#eef2f6]">
                  {loading ? 'Reading spreadsheet...' : 'Drop your Excel or CSV file here'}
                </p>
                <p className="text-xs text-[#667085] dark:text-[#9aa5b8] mt-1">
                  or click to browse files from your device (.xlsx, .xls, .csv)
                </p>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-lg bg-[#f6f7f9] dark:bg-[#0d1117] px-4 py-3 text-xs">
                <div className="text-[#475467] dark:text-[#9aa5b8]">
                  Need a starting format? Download a ready-to-use CSV template with sample columns.
                </div>
                <button
                  type="button"
                  onClick={downloadTemplateCsv}
                  className="inline-flex items-center gap-1.5 font-medium text-[#0f766e] dark:text-[#2dd4bf] hover:underline whitespace-nowrap shrink-0"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download template CSV
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-[#f6f7f9] dark:bg-[#0d1117] px-4 py-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileSpreadsheet className="h-4.5 w-4.5 text-[#0f766e] dark:text-[#2dd4bf] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#141923] dark:text-[#eef2f6] truncate">
                      {workbookData.fileName}
                    </div>
                    <div className="text-xs text-[#667085] dark:text-[#9aa5b8]">
                      {sheetData?.rows.length ?? 0} rows detected
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {workbookData.sheetNames.length > 1 && (
                    <select
                      value={selectedSheet}
                      onChange={(e) => handleSheetChange(e.target.value)}
                      aria-label="Select worksheet"
                      className="h-8 px-2.5 text-xs font-medium rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] bg-white dark:bg-[#141923]"
                    >
                      {workbookData.sheetNames.map((n) => (
                        <option key={n} value={n}>
                          Sheet: {n}
                        </option>
                      ))}
                    </select>
                  )}
                  <button
                    type="button"
                    onClick={reset}
                    className="text-xs font-medium text-[#667085] hover:text-[#141923] dark:text-[#9aa5b8] dark:hover:text-white underline"
                  >
                    Choose another file
                  </button>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-[#344054] dark:text-[#cbd5e1] mb-2.5">
                  Match spreadsheet columns
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {FIELD_META.map((f) => (
                    <div key={f.key}>
                      <label className="block text-[11px] font-medium text-[#667085] dark:text-[#9aa5b8] mb-1">
                        {f.label} {f.required && <span className="text-rose-600">*</span>}
                      </label>
                      <select
                        value={mapping[f.key] || ''}
                        onChange={(e) =>
                          setMapping((prev) => ({
                            ...prev,
                            [f.key]: e.target.value || undefined,
                          }))
                        }
                        className="w-full h-9 px-2.5 text-xs rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] bg-white dark:bg-[#0d1117] text-[#141923] dark:text-[#eef2f6]"
                      >
                        <option value="">— Not mapped —</option>
                        {sheetData?.headers.map((h) => (
                          <option key={h} value={h}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 text-xs pt-2 border-t border-[#e4e7ec] dark:border-[#252d3d]">
                <div className="flex flex-wrap items-center gap-4">
                  <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {importStats.valid.length} ready ({formatMoney(importStats.totalAmount, cur)})
                  </span>
                  {importStats.duplicates.length > 0 && (
                    <span className="text-amber-800 dark:text-amber-400 font-medium">
                      {importStats.duplicates.length} duplicate{importStats.duplicates.length === 1 ? '' : 's'}
                    </span>
                  )}
                  {importStats.invalidCount > 0 && (
                    <span className="text-rose-700 dark:text-rose-400 font-medium">
                      {importStats.invalidCount} skipped (invalid/incomplete)
                    </span>
                  )}
                </div>

                {importStats.duplicates.length > 0 && (
                  <label className="inline-flex items-center gap-2 cursor-pointer text-[#344054] dark:text-[#cbd5e1]">
                    <input
                      type="checkbox"
                      checked={skipDuplicates}
                      onChange={(e) => setSkipDuplicates(e.target.checked)}
                      className="rounded accent-[#0f766e]"
                    />
                    Skip duplicate shifts
                  </label>
                )}
              </div>

              <div className="rounded-lg border border-[#e4e7ec] dark:border-[#252d3d] overflow-x-auto max-h-60">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="sticky top-0 bg-[#f9fafb] dark:bg-[#0d1117] border-b border-[#e4e7ec] dark:border-[#252d3d] text-[#667085] dark:text-[#8b95a7]">
                    <tr>
                      <th className="px-3 py-2">#</th>
                      <th className="px-3 py-2">Clinic</th>
                      <th className="px-3 py-2">Date</th>
                      <th className="px-3 py-2 text-right">Hrs</th>
                      <th className="px-3 py-2 text-right">Rate</th>
                      <th className="px-3 py-2 text-right">Total</th>
                      <th className="px-3 py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eaecf0] dark:divide-[#1e2636]">
                    {mappedResults.slice(0, 30).map((r) => {
                      if (!r.shift) {
                        return (
                          <tr key={r.rowIndex} className="bg-rose-50/50 dark:bg-rose-950/20 text-rose-700 dark:text-rose-300">
                            <td className="px-3 py-2 font-mono">{r.rowIndex}</td>
                            <td colSpan={6} className="px-3 py-2">
                              Skipped: {r.error}
                            </td>
                          </tr>
                        );
                      }
                      const isDup = existingFingerprints.has(shiftFingerprint(r.shift));
                      return (
                        <tr
                          key={r.rowIndex}
                          className={isDup && skipDuplicates ? 'opacity-50' : ''}
                        >
                          <td className="px-3 py-2 font-mono text-[#667085]">{r.rowIndex}</td>
                          <td className="px-3 py-2 font-medium text-[#141923] dark:text-[#eef2f6]">
                            {r.shift.facility}
                            {isDup && (
                              <span className="ml-1.5 text-[10px] text-amber-700 dark:text-amber-400">
                                (duplicate)
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2 font-mono tabular-nums whitespace-nowrap">
                            {formatShortDate(r.shift.date)}
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums">
                            {formatHours(r.shift.hours)}
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums">
                            {formatMoney(r.shift.rate, cur)}
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums font-semibold">
                            {formatMoney(shiftTotal(r.shift), cur)}
                          </td>
                          <td className="px-3 py-2">
                            {r.shift.status === 'paid' ? 'Paid' : 'Awaiting'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {mappedResults.length > 30 && (
                <p className="text-[11px] text-[#667085] dark:text-[#8b95a7] -mt-3">
                  Showing first 30 rows of {mappedResults.length}. All valid rows will be imported.
                </p>
              )}
            </>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-[#e4e7ec] dark:border-[#252d3d] bg-[#f9fafb] dark:bg-[#0d1117]/40">
          <button
            type="button"
            onClick={handleClose}
            className="px-4 py-2 text-sm font-medium rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] text-[#344054] dark:text-[#d0d7e3] bg-white dark:bg-[#141923] hover:bg-[#f9fafb] dark:hover:bg-[#1c2331]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!workbookData || importStats.valid.length === 0}
            onClick={() => {
              onImport(importStats.valid);
              handleClose();
            }}
            className="px-4 py-2 text-sm font-medium rounded-lg bg-[#0f766e] hover:bg-[#115e59] disabled:opacity-45 disabled:cursor-not-allowed text-white dark:bg-[#14b8a6] dark:text-[#042f2e] dark:hover:bg-[#2dd4bf] transition-colors"
          >
            Import {importStats.valid.length} shift{importStats.valid.length === 1 ? '' : 's'}
          </button>
        </div>
      </div>
    </div>
  );
};
