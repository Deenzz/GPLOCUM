import React, { useRef, useState } from 'react';
import { Download, FileSpreadsheet, RotateCcw, Trash2, Upload } from 'lucide-react';
import { CURRENCIES, CurrencyCode, PractitionerProfile } from '../types/locum';

interface SettingsViewProps {
  cur: CurrencyCode;
  profile: PractitionerProfile;
  shiftCount: number;
  onCurrencyChange: (cur: CurrencyCode) => void;
  onSaveProfile: (profile: PractitionerProfile) => void;
  onExportExcel: () => void;
  onExportCsv: () => void;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
  onOpenImport: () => void;
  onClearAll: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  cur,
  profile,
  shiftCount,
  onCurrencyChange,
  onSaveProfile,
  onExportExcel,
  onExportCsv,
  onExportJson,
  onImportJson,
  onOpenImport,
  onClearAll,
}) => {
  const jsonInputRef = useRef<HTMLInputElement | null>(null);
  const [draft, setDraft] = useState<PractitionerProfile>(profile);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveProfile(draft);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  return (
    <div className="max-w-3xl space-y-6">
      {/* Practitioner profile */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl bg-white dark:bg-[#141923] border border-[#e4e7ec] dark:border-[#252d3d] p-6 space-y-5"
      >
        <div>
          <h2 className="text-[15px] font-semibold text-[#141923] dark:text-[#eef2f6]">
            Practitioner &amp; invoice details
          </h2>
          <p className="text-xs text-[#667085] dark:text-[#9aa5b8] mt-0.5">
            Automatically printed on exported PDF payment statements and clinic invoices.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#344054] dark:text-[#cbd5e1] mb-1.5">
              Full name
            </label>
            <input
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              placeholder="e.g. Dr. Ahmad bin Ali"
              className="w-full h-10 px-3 text-sm rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] bg-white dark:bg-[#0d1117] text-[#141923] dark:text-[#eef2f6]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#344054] dark:text-[#cbd5e1] mb-1.5">
              Registration / license no. (MMC / GMC)
            </label>
            <input
              value={draft.regNo}
              onChange={(e) => setDraft({ ...draft, regNo: e.target.value })}
              placeholder="e.g. MMC 12345"
              className="w-full h-10 px-3 text-sm font-mono rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] bg-white dark:bg-[#0d1117] text-[#141923] dark:text-[#eef2f6]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#344054] dark:text-[#cbd5e1] mb-1.5">
              Email
            </label>
            <input
              type="email"
              value={draft.email}
              onChange={(e) => setDraft({ ...draft, email: e.target.value })}
              placeholder="doctor@example.com"
              className="w-full h-10 px-3 text-sm rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] bg-white dark:bg-[#0d1117] text-[#141923] dark:text-[#eef2f6]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#344054] dark:text-[#cbd5e1] mb-1.5">
              Phone
            </label>
            <input
              value={draft.phone}
              onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
              placeholder="+60 12-345 6789"
              className="w-full h-10 px-3 text-sm font-mono rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] bg-white dark:bg-[#0d1117] text-[#141923] dark:text-[#eef2f6]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#344054] dark:text-[#cbd5e1] mb-1.5">
              Bank name
            </label>
            <input
              value={draft.bankName}
              onChange={(e) => setDraft({ ...draft, bankName: e.target.value })}
              placeholder="e.g. Maybank / CIMB / HSBC"
              className="w-full h-10 px-3 text-sm rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] bg-white dark:bg-[#0d1117] text-[#141923] dark:text-[#eef2f6]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#344054] dark:text-[#cbd5e1] mb-1.5">
              Bank account number
            </label>
            <input
              value={draft.bankAccount}
              onChange={(e) => setDraft({ ...draft, bankAccount: e.target.value })}
              placeholder="1234 5678 9012"
              className="w-full h-10 px-3 text-sm font-mono rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] bg-white dark:bg-[#0d1117] text-[#141923] dark:text-[#eef2f6]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#344054] dark:text-[#cbd5e1] mb-1.5">
            Default payment terms
          </label>
          <input
            value={draft.paymentTerms}
            onChange={(e) => setDraft({ ...draft, paymentTerms: e.target.value })}
            className="w-full h-10 px-3 text-sm rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] bg-white dark:bg-[#0d1117] text-[#141923] dark:text-[#eef2f6]"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[#344054] dark:text-[#cbd5e1] mb-1.5">
            Default statement footer note
          </label>
          <textarea
            rows={2}
            value={draft.defaultNote}
            onChange={(e) => setDraft({ ...draft, defaultNote: e.target.value })}
            className="w-full px-3 py-2 text-sm rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] bg-white dark:bg-[#0d1117] text-[#141923] dark:text-[#eef2f6] resize-none"
          />
        </div>

        <div className="flex items-center justify-between pt-2">
          <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
            {savedNotice ? 'Profile saved' : ''}
          </span>
          <button
            type="submit"
            className="px-4 py-2 text-sm font-medium rounded-lg bg-[#0f766e] hover:bg-[#115e59] text-white dark:bg-[#14b8a6] dark:text-[#042f2e] dark:hover:bg-[#2dd4bf] transition-colors"
          >
            Save profile
          </button>
        </div>
      </form>

      {/* Currency */}
      <div className="rounded-xl bg-white dark:bg-[#141923] border border-[#e4e7ec] dark:border-[#252d3d] p-6">
        <h2 className="text-[15px] font-semibold text-[#141923] dark:text-[#eef2f6]">
          Currency
        </h2>
        <p className="text-xs text-[#667085] dark:text-[#9aa5b8] mt-0.5 mb-4">
          Used across totals, charts, Excel exports, and PDF statements.
        </p>
        <div className="flex flex-wrap gap-2">
          {CURRENCIES.map((c) => (
            <button
              key={c.code}
              type="button"
              onClick={() => onCurrencyChange(c.code)}
              className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors ${
                cur === c.code
                  ? 'border-[#0f766e] bg-[#f0fdfa] text-[#0f766e] dark:border-[#2dd4bf] dark:bg-teal-950/50 dark:text-[#2dd4bf]'
                  : 'border-[#d0d5dd] dark:border-[#2e3748] text-[#344054] dark:text-[#d0d7e3] hover:bg-[#f9fafb] dark:hover:bg-[#1c2331]'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {/* Data import / export */}
      <div className="rounded-xl bg-white dark:bg-[#141923] border border-[#e4e7ec] dark:border-[#252d3d] p-6 space-y-4">
        <div>
          <h2 className="text-[15px] font-semibold text-[#141923] dark:text-[#eef2f6]">
            Local data &amp; spreadsheets
          </h2>
          <p className="text-xs text-[#667085] dark:text-[#9aa5b8] mt-0.5">
            {shiftCount} shift{shiftCount === 1 ? '' : 's'} currently stored in your browser.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={onOpenImport}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] text-[#344054] dark:text-[#d0d7e3] hover:bg-[#f9fafb] dark:hover:bg-[#1c2331]"
          >
            <Upload className="h-3.5 w-3.5" />
            Import Excel / CSV
          </button>
          <button
            type="button"
            onClick={onExportExcel}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] text-[#344054] dark:text-[#d0d7e3] hover:bg-[#f9fafb] dark:hover:bg-[#1c2331]"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Export Excel (.xlsx)
          </button>
          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] text-[#344054] dark:text-[#d0d7e3] hover:bg-[#f9fafb] dark:hover:bg-[#1c2331]"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={onExportJson}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] text-[#344054] dark:text-[#d0d7e3] hover:bg-[#f9fafb] dark:hover:bg-[#1c2331]"
          >
            <Download className="h-3.5 w-3.5" />
            Export JSON backup
          </button>
          <input
            ref={jsonInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                onImportJson(file);
                e.target.value = '';
              }
            }}
          />
          <button
            type="button"
            onClick={() => jsonInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] text-[#344054] dark:text-[#d0d7e3] hover:bg-[#f9fafb] dark:hover:bg-[#1c2331]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Restore JSON backup
          </button>
        </div>

        <div className="pt-4 border-t border-[#e4e7ec] dark:border-[#252d3d] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="text-xs text-[#667085] dark:text-[#9aa5b8]">
            Clear all locally saved shifts on this device. Export a backup first if you want to keep a copy.
          </div>
          <button
            type="button"
            disabled={shiftCount === 0}
            onClick={onClearAll}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear local ledger
          </button>
        </div>
      </div>
    </div>
  );
};
