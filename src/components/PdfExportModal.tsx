import React, { useEffect, useMemo, useState } from 'react';
import { FileDown, X } from 'lucide-react';
import { CurrencyCode, LocumShift, PractitionerProfile } from '../types/locum';
import { computeSummary, formatHours, formatMoney, todayIso } from '../lib/calculations';
import { generateLocumPdf } from '../lib/pdfGenerator';
import { triggerBlobDownload } from '../lib/spreadsheet';

type ExportScope = 'all' | 'pending' | 'clinic' | 'month' | 'custom';

interface PdfExportModalProps {
  open: boolean;
  shifts: LocumShift[];
  presetShifts: LocumShift[] | null;
  presetClinic: string | null;
  cur: CurrencyCode;
  profile: PractitionerProfile;
  onClose: () => void;
  onOpenSettings: () => void;
}

export const PdfExportModal: React.FC<PdfExportModalProps> = ({
  open,
  shifts,
  presetShifts,
  presetClinic,
  cur,
  profile,
  onClose,
  onOpenSettings,
}) => {
  const [scope, setScope] = useState<ExportScope>('all');
  const [selectedClinic, setSelectedClinic] = useState('');
  const [selectedMonth, setSelectedMonth] = useState('');
  const [title, setTitle] = useState('Locum Payment Statement');
  const [invoiceRef, setInvoiceRef] = useState('');
  const [customNote, setCustomNote] = useState('');
  const [includeBreakdown, setIncludeBreakdown] = useState(true);
  const [includeBank, setIncludeBank] = useState(true);
  const [includeNotes, setIncludeNotes] = useState(true);

  const clinics = useMemo(
    () => Array.from(new Set(shifts.map((s) => s.facility.trim()))).sort((a, b) => a.localeCompare(b)),
    [shifts]
  );

  const months = useMemo(
    () => Array.from(new Set(shifts.map((s) => s.date.slice(0, 7)))).filter(Boolean).sort().reverse(),
    [shifts]
  );

  useEffect(() => {
    if (!open) return;
    setCustomNote(profile.defaultNote || '');
    setInvoiceRef(`LOC-${todayIso().replace(/-/g, '')}`);
    if (presetClinic) {
      setScope('clinic');
      setSelectedClinic(presetClinic);
      setTitle(`Locum Invoice — ${presetClinic}`);
    } else if (presetShifts && presetShifts.length > 0) {
      setScope('custom');
      setTitle('Locum Payment Statement');
    } else {
      setScope('all');
      setSelectedClinic(clinics[0] || '');
      setSelectedMonth(months[0] || '');
      setTitle('Locum Payment Statement');
    }
  }, [open, presetClinic, presetShifts, profile.defaultNote, clinics, months]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const targetShifts = useMemo(() => {
    if (scope === 'custom' && presetShifts) return presetShifts;
    if (scope === 'pending') return shifts.filter((s) => s.status === 'pend');
    if (scope === 'clinic') return shifts.filter((s) => s.facility.trim() === selectedClinic);
    if (scope === 'month') return shifts.filter((s) => s.date.slice(0, 7) === selectedMonth);
    return shifts;
  }, [scope, shifts, presetShifts, selectedClinic, selectedMonth]);

  const summary = useMemo(() => computeSummary(targetShifts), [targetShifts]);

  const buildSubtitle = () => {
    if (scope === 'pending') return 'Outstanding Shifts Awaiting Payment';
    if (scope === 'clinic') return `Facility Statement · ${selectedClinic}`;
    if (scope === 'month' && selectedMonth) {
      const [y, m] = selectedMonth.split('-').map(Number);
      const label = new Date(y, m - 1, 1).toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
      });
      return `Monthly Statement · ${label}`;
    }
    if (scope === 'custom') return `Selected Statement (${targetShifts.length} shifts)`;
    return 'Complete Locum Ledger Summary';
  };

  const makePdf = () =>
    generateLocumPdf({
      title: title.trim() || 'Locum Payment Statement',
      subtitle: buildSubtitle(),
      invoiceRef: invoiceRef.trim() || undefined,
      cur,
      shifts: targetShifts,
      profile,
      includeClinicBreakdown: includeBreakdown && scope !== 'clinic',
      includeBankDetails: includeBank,
      includeNotes,
      customNote: customNote.trim(),
    });

  if (!open) return null;

  const hasProfileDetails = Boolean(profile.name || profile.bankAccount || profile.regNo);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdf-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[90vh] flex flex-col rounded-xl bg-white dark:bg-[#141923] border border-[#e4e7ec] dark:border-[#252d3d] shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#e4e7ec] dark:border-[#252d3d]">
          <div>
            <h2
              id="pdf-modal-title"
              className="text-base font-semibold text-[#141923] dark:text-[#eef2f6]"
            >
              Export PDF payment statement
            </h2>
            <p className="text-xs text-[#667085] dark:text-[#9aa5b8] mt-0.5">
              Generate a clean A4 payment statement ready to download or print.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close PDF export modal"
            className="p-1.5 rounded-lg text-[#667085] hover:text-[#141923] hover:bg-[#f2f4f7] dark:text-[#9aa5b8] dark:hover:text-white dark:hover:bg-[#1e2636]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-[#344054] dark:text-[#cbd5e1] mb-1.5">
                Include shifts
              </label>
              <select
                value={scope}
                onChange={(e) => setScope(e.target.value as ExportScope)}
                className="w-full h-10 px-3 text-sm rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] bg-white dark:bg-[#0d1117] text-[#141923] dark:text-[#eef2f6]"
              >
                <option value="all">All shifts ({shifts.length})</option>
                <option value="pending">Awaiting payment only</option>
                {clinics.length > 0 && <option value="clinic">Specific clinic / hospital</option>}
                {months.length > 0 && <option value="month">Specific month</option>}
                {presetShifts && (
                  <option value="custom">Current selection ({presetShifts.length})</option>
                )}
              </select>
            </div>

            {scope === 'clinic' && (
              <div>
                <label className="block text-xs font-medium text-[#344054] dark:text-[#cbd5e1] mb-1.5">
                  Clinic / hospital
                </label>
                <select
                  value={selectedClinic}
                  onChange={(e) => {
                    setSelectedClinic(e.target.value);
                    setTitle(`Locum Invoice — ${e.target.value}`);
                  }}
                  className="w-full h-10 px-3 text-sm rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] bg-white dark:bg-[#0d1117] text-[#141923] dark:text-[#eef2f6]"
                >
                  {clinics.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {scope === 'month' && (
              <div>
                <label className="block text-xs font-medium text-[#344054] dark:text-[#cbd5e1] mb-1.5">
                  Month
                </label>
                <select
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="w-full h-10 px-3 text-sm rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] bg-white dark:bg-[#0d1117] text-[#141923] dark:text-[#eef2f6]"
                >
                  {months.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {scope !== 'clinic' && scope !== 'month' && (
              <div>
                <label className="block text-xs font-medium text-[#344054] dark:text-[#cbd5e1] mb-1.5">
                  Invoice / statement reference
                </label>
                <input
                  value={invoiceRef}
                  onChange={(e) => setInvoiceRef(e.target.value)}
                  placeholder="LOC-20261228"
                  className="w-full h-10 px-3 text-sm font-mono rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] bg-white dark:bg-[#0d1117] text-[#141923] dark:text-[#eef2f6]"
                />
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-[#344054] dark:text-[#cbd5e1] mb-1.5">
              Statement title
            </label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Locum Payment Statement"
              className="w-full h-10 px-3 text-sm rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] bg-white dark:bg-[#0d1117] text-[#141923] dark:text-[#eef2f6]"
            />
          </div>

          <div className="rounded-lg bg-[#f6f7f9] dark:bg-[#0d1117] border border-[#e4e7ec] dark:border-[#252d3d] p-4 grid grid-cols-3 gap-3 text-center">
            <div>
              <div className="text-[11px] text-[#667085] dark:text-[#8b95a7]">Shifts · hours</div>
              <div className="text-sm font-semibold font-mono tabular-nums text-[#141923] dark:text-[#eef2f6] mt-0.5">
                {summary.shiftCount} · {formatHours(summary.totalHours)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#667085] dark:text-[#8b95a7]">Total amount</div>
              <div className="text-sm font-semibold font-mono tabular-nums text-[#141923] dark:text-[#eef2f6] mt-0.5">
                {formatMoney(summary.totalEarned, cur)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#667085] dark:text-[#8b95a7]">Still owed</div>
              <div className="text-sm font-semibold font-mono tabular-nums text-amber-800 dark:text-amber-400 mt-0.5">
                {formatMoney(summary.totalPending, cur)}
              </div>
            </div>
          </div>

          <div className="space-y-2.5 text-sm">
            {scope !== 'clinic' && (
              <label className="flex items-center gap-2.5 cursor-pointer text-[#344054] dark:text-[#cbd5e1]">
                <input
                  type="checkbox"
                  checked={includeBreakdown}
                  onChange={(e) => setIncludeBreakdown(e.target.checked)}
                  className="rounded accent-[#0f766e]"
                />
                Include summary breakdown by clinic / hospital
              </label>
            )}
            <label className="flex items-center gap-2.5 cursor-pointer text-[#344054] dark:text-[#cbd5e1]">
              <input
                type="checkbox"
                checked={includeBank}
                onChange={(e) => setIncludeBank(e.target.checked)}
                className="rounded accent-[#0f766e]"
              />
              Include bank account details and payment terms
            </label>
            <label className="flex items-center gap-2.5 cursor-pointer text-[#344054] dark:text-[#cbd5e1]">
              <input
                type="checkbox"
                checked={includeNotes}
                onChange={(e) => setIncludeNotes(e.target.checked)}
                className="rounded accent-[#0f766e]"
              />
              Include shift notes below clinic names
            </label>
          </div>

          {!hasProfileDetails && (
            <div className="flex items-center justify-between gap-3 rounded-lg bg-teal-50/70 dark:bg-teal-950/25 border border-teal-200/80 dark:border-teal-900/50 px-3.5 py-2.5 text-xs">
              <span className="text-[#115e59] dark:text-teal-200">
                Add your name, MMC/registration no., and bank details for invoice-ready PDFs.
              </span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSettings();
                }}
                className="font-semibold text-[#0f766e] dark:text-[#2dd4bf] hover:underline whitespace-nowrap shrink-0"
              >
                Open Settings
              </button>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#344054] dark:text-[#cbd5e1] mb-1.5">
              Footer note
            </label>
            <textarea
              rows={2}
              value={customNote}
              onChange={(e) => setCustomNote(e.target.value)}
              placeholder="Optional remittance note or thank-you message..."
              className="w-full px-3 py-2 text-sm rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] bg-white dark:bg-[#0d1117] text-[#141923] dark:text-[#eef2f6] resize-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5 px-6 py-4 border-t border-[#e4e7ec] dark:border-[#252d3d] bg-[#f9fafb] dark:bg-[#0d1117]/40">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] text-[#344054] dark:text-[#d0d7e3] bg-white dark:bg-[#141923] hover:bg-[#f9fafb] dark:hover:bg-[#1c2331]"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={() => {
              const { blob, filename } = makePdf();
              triggerBlobDownload(blob, filename);
              onClose();
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg bg-[#0f766e] hover:bg-[#115e59] text-white dark:bg-[#14b8a6] dark:text-[#042f2e] dark:hover:bg-[#2dd4bf] transition-colors"
          >
            <FileDown className="h-4 w-4" />
            Download PDF
          </button>
        </div>
      </div>
    </div>
  );
};
