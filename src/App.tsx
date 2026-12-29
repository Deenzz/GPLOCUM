import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  FileDown,
  LayoutDashboard,
  ListChecks,
  Menu,
  Moon,
  Plus,
  Settings,
  Sun,
  Upload,
  X,
} from 'lucide-react';
import {
  ConfirmDialogState,
  CURRENCIES,
  CurrencyCode,
  LedgerState,
  LocumShift,
  NavSection,
  PaymentStatus,
  PractitionerProfile,
} from './types/locum';
import {
  buildClinicSummaries,
  computeSummary,
  formatHours,
  formatMoney,
  generateShiftId,
  loadLedgerState,
  normalizeShift,
  saveLedgerState,
  todayIso,
} from './lib/calculations';
import {
  buildCsvBlob,
  buildExcelWorkbookBlob,
  triggerBlobDownload,
} from './lib/spreadsheet';
import { EarningsChart } from './components/EarningsChart';
import { InlineShiftForm } from './components/InlineShiftForm';
import { ShiftTable } from './components/ShiftTable';
import { AnalyticsView } from './components/AnalyticsView';
import { SettingsView } from './components/SettingsView';
import { ShiftFormModal } from './components/ShiftFormModal';
import { ImportModal } from './components/ImportModal';
import { PdfExportModal } from './components/PdfExportModal';
import { ConfirmDialog } from './components/ConfirmDialog';
import { Toast, ToastMessage } from './components/Toast';

const NAV_ITEMS: { id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'shifts', label: 'Shifts', icon: ListChecks },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const PAGE_TITLES: Record<NavSection, string> = {
  overview: 'Overview',
  shifts: 'Shifts',
  analytics: 'Analytics',
  settings: 'Settings',
};

export default function App() {
  const [ledger, setLedger] = useState<LedgerState>(() => loadLedgerState());
  const [activeNav, setActiveNav] = useState<NavSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Modals & inline form state
  const [shiftModalOpen, setShiftModalOpen] = useState(false);
  const [editingShift, setEditingShift] = useState<LocumShift | null>(null);
  const [inlineEditingShift, setInlineEditingShift] = useState<LocumShift | null>(null);
  const [inlineFocusSignal, setInlineFocusSignal] = useState(0);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [pdfModalOpen, setPdfModalOpen] = useState(false);
  const [pdfPresetShifts, setPdfPresetShifts] = useState<LocumShift[] | null>(null);
  const [pdfPresetClinic, setPdfPresetClinic] = useState<string | null>(null);
  const [confirmState, setConfirmState] = useState<ConfirmDialogState | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  // Theme
  const [systemDark, setSystemDark] = useState<boolean>(() =>
    typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches
  );
  const isDark = ledger.theme ? ledger.theme === 'dark' : systemDark;

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    document.documentElement.style.colorScheme = isDark ? 'dark' : 'light';
  }, [isDark]);

  // Persist local ledger
  useEffect(() => {
    saveLedgerState(ledger);
  }, [ledger]);

  const showToast = useCallback((message: string, tone: ToastMessage['tone'] = 'success') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToast({ id, message, tone });
    setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3200);
  }, []);

  // Shift CRUD
  const handleSaveShift = (shiftData: Omit<LocumShift, 'id'>, existingId?: string) => {
    const nowIso = new Date().toISOString();
    if (existingId) {
      setLedger((prev) => ({
        ...prev,
        shifts: prev.shifts.map((s) =>
          s.id === existingId ? { ...s, ...shiftData, updatedAt: nowIso } : s
        ),
      }));
      showToast('Shift updated');
    } else {
      const newShift: LocumShift = {
        ...shiftData,
        id: generateShiftId(),
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      setLedger((prev) => ({
        ...prev,
        shifts: [newShift, ...prev.shifts],
      }));
      showToast('Shift saved');
    }
  };

  const handleToggleStatus = (id: string) => {
    setLedger((prev) => ({
      ...prev,
      shifts: prev.shifts.map((s) => {
        if (s.id !== id) return s;
        const nextStatus: PaymentStatus = s.status === 'paid' ? 'pend' : 'paid';
        return {
          ...s,
          status: nextStatus,
          paymentDate: nextStatus === 'paid' ? s.paymentDate || todayIso() : undefined,
          updatedAt: new Date().toISOString(),
        };
      }),
    }));
  };

  const handleDeleteShift = (shift: LocumShift) => {
    setConfirmState({
      open: true,
      title: 'Delete shift?',
      description: `Remove the shift at "${shift.facility}" on ${shift.date}?`,
      confirmLabel: 'Delete shift',
      variant: 'danger',
      onConfirm: () => {
        if (inlineEditingShift?.id === shift.id) {
          setInlineEditingShift(null);
        }
        setLedger((prev) => ({
          ...prev,
          shifts: prev.shifts.filter((s) => s.id !== shift.id),
        }));
        showToast('Shift deleted', 'info');
      },
    });
  };

  const handleBulkStatus = (ids: string[], status: PaymentStatus) => {
    const idSet = new Set(ids);
    setLedger((prev) => ({
      ...prev,
      shifts: prev.shifts.map((s) =>
        idSet.has(s.id)
          ? {
              ...s,
              status,
              paymentDate: status === 'paid' ? s.paymentDate || todayIso() : undefined,
              updatedAt: new Date().toISOString(),
            }
          : s
      ),
    }));
    showToast(`Marked ${ids.length} shift${ids.length === 1 ? '' : 's'} as ${status === 'paid' ? 'Paid' : 'Awaiting'}`);
  };

  const handleBulkDelete = (ids: string[]) => {
    const idSet = new Set(ids);
    const previewNames = ledger.shifts
      .filter((s) => idSet.has(s.id))
      .slice(0, 6)
      .map((s) => `${s.date} · ${s.facility}`);
    setConfirmState({
      open: true,
      title: `Delete ${ids.length} selected shift${ids.length === 1 ? '' : 's'}?`,
      description: 'This permanently removes the selected shifts from your local ledger.',
      details: ids.length > 6 ? [...previewNames, `...and ${ids.length - 6} more`] : previewNames,
      confirmLabel: 'Delete selected',
      variant: 'danger',
      onConfirm: () => {
        setLedger((prev) => ({
          ...prev,
          shifts: prev.shifts.filter((s) => !idSet.has(s.id)),
        }));
        showToast(`Deleted ${ids.length} shifts`, 'info');
      },
    });
  };

  const handleImportShifts = (imported: LocumShift[]) => {
    setLedger((prev) => ({
      ...prev,
      shifts: [...imported, ...prev.shifts],
    }));
    showToast(`Imported ${imported.length} shift${imported.length === 1 ? '' : 's'}`);
  };

  const handleClearAll = () => {
    setConfirmState({
      open: true,
      title: 'Clear all local shifts?',
      description: `This will permanently delete all ${ledger.shifts.length} shifts stored in this browser.`,
      confirmLabel: 'Clear ledger',
      variant: 'danger',
      onConfirm: () => {
        setInlineEditingShift(null);
        setLedger((prev) => ({ ...prev, shifts: [] }));
        showToast('Local ledger cleared', 'info');
      },
    });
  };

  const handleSaveProfile = (profile: PractitionerProfile) => {
    setLedger((prev) => ({ ...prev, profile }));
    showToast('Practitioner profile saved');
  };

  const handleExportJsonLocal = () => {
    const payload = JSON.stringify(
      {
        version: 1,
        exportedAt: new Date().toISOString(),
        cur: ledger.cur,
        profile: ledger.profile,
        shifts: ledger.shifts,
      },
      null,
      2
    );
    triggerBlobDownload(
      new Blob([payload], { type: 'application/json' }),
      `locum-ledger-backup-${todayIso()}.json`
    );
    showToast('Exported JSON backup');
  };

  const handleImportJsonLocal = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<LedgerState>;
      if (!Array.isArray(parsed.shifts)) {
        showToast('Invalid backup file — no shifts array found', 'error');
        return;
      }
      const normalized = parsed.shifts
        .map((s) => normalizeShift(s))
        .filter((s): s is LocumShift => s !== null);

      setConfirmState({
        open: true,
        title: `Restore from "${file.name}"?`,
        description: `This will replace your current ${ledger.shifts.length} local shifts with ${normalized.length} shifts from this backup file.`,
        confirmLabel: 'Restore backup',
        variant: 'primary',
        onConfirm: () => {
          setInlineEditingShift(null);
          setLedger((prev) => ({
            ...prev,
            shifts: normalized,
            cur: (parsed.cur as CurrencyCode) || prev.cur,
            profile: parsed.profile ? { ...prev.profile, ...parsed.profile } : prev.profile,
          }));
          showToast(`Restored ${normalized.length} shifts from backup`);
        },
      });
    } catch {
      showToast('Could not read JSON backup file', 'error');
    }
  };

  const openPdfExport = (opts?: { shifts?: LocumShift[]; clinic?: string }) => {
    setPdfPresetShifts(opts?.shifts || null);
    setPdfPresetClinic(opts?.clinic || null);
    setPdfModalOpen(true);
  };

  // Summary metrics
  const summary = useMemo(() => computeSummary(ledger.shifts), [ledger.shifts]);
  const pendingClinics = useMemo(
    () => buildClinicSummaries(ledger.shifts).filter((c) => c.totalPending > 0),
    [ledger.shifts]
  );

  const toggleTheme = () => {
    setLedger((prev) => ({ ...prev, theme: isDark ? 'light' : 'dark' }));
  };

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-5 h-16 border-b border-[#e4e7ec] dark:border-[#1e2636]">
        <div className="flex items-center gap-2.5 min-w-0">
          <svg
            width="28"
            height="28"
            viewBox="0 0 28 28"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect width="28" height="28" rx="8" className="fill-[#0f766e] dark:fill-[#14b8a6]" />
            <path
              d="M14 7.5v13M7.5 14h13"
              strokeWidth="2.6"
              strokeLinecap="round"
              className="stroke-white dark:stroke-[#042f2e]"
            />
          </svg>
          <span className="text-[15px] font-bold tracking-tight text-[#141923] dark:text-[#eef2f6] whitespace-nowrap truncate">
            My Locum Ledger
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 rounded-lg text-[#667085] hover:bg-[#f2f4f7] dark:text-[#9aa5b8] dark:hover:bg-[#1e2636]"
        >
          <X className="h-4.5 w-4.5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Main navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeNav === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveNav(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#f0fdfa] text-[#0f766e] dark:bg-teal-950/50 dark:text-[#2dd4bf]'
                  : 'text-[#475467] dark:text-[#9aa5b8] hover:bg-[#f2f4f7] dark:hover:bg-[#1a2230] hover:text-[#141923] dark:hover:text-[#eef2f6]'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </span>
              {item.id === 'shifts' && ledger.shifts.length > 0 && (
                <span className="text-xs font-mono tabular-nums text-[#667085] dark:text-[#8b95a7]">
                  {ledger.shifts.length}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-[#e4e7ec] dark:border-[#1e2636]">
        <button
          type="button"
          onClick={toggleTheme}
          className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-[#475467] dark:text-[#9aa5b8] hover:bg-[#f2f4f7] dark:hover:bg-[#1a2230] transition-colors"
        >
          <span className="flex items-center gap-2">
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            {isDark ? 'Light mode' : 'Dark mode'}
          </span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#f6f7f9] dark:bg-[#0d1117] text-[#141923] dark:text-[#eef2f6]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-[#e4e7ec] dark:border-[#1e2636] bg-white dark:bg-[#141923] sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden flex bg-black/45 backdrop-blur-[1px]"
          onClick={() => setMobileMenuOpen(false)}
        >
          <aside
            className="w-64 max-w-[82vw] h-full bg-white dark:bg-[#141923] border-r border-[#e4e7ec] dark:border-[#1e2636] shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 h-16 px-4 sm:px-6 lg:px-8 border-b border-[#e4e7ec] dark:border-[#1e2636] bg-white/95 dark:bg-[#141923]/95 backdrop-blur-sm flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-[#475467] hover:bg-[#f2f4f7] dark:text-[#9aa5b8] dark:hover:bg-[#1e2636]"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="text-base sm:text-lg font-semibold tracking-tight text-[#141923] dark:text-[#eef2f6] truncate whitespace-nowrap">
              {PAGE_TITLES[activeNav]}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <select
              value={ledger.cur}
              onChange={(e) =>
                setLedger((prev) => ({ ...prev, cur: e.target.value as CurrencyCode }))
              }
              aria-label="Currency"
              className="hidden sm:block h-9 px-2.5 text-xs font-medium rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] bg-white dark:bg-[#0d1117] text-[#344054] dark:text-[#d0d7e3]"
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setImportModalOpen(true)}
              className="hidden sm:inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] bg-white dark:bg-[#0d1117] text-[#344054] dark:text-[#d0d7e3] hover:bg-[#f9fafb] dark:hover:bg-[#1c2331] transition-colors whitespace-nowrap shrink-0"
            >
              <Upload className="h-3.5 w-3.5" />
              Import
            </button>

            <button
              type="button"
              onClick={() => openPdfExport()}
              className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] bg-white dark:bg-[#0d1117] text-[#344054] dark:text-[#d0d7e3] hover:bg-[#f9fafb] dark:hover:bg-[#1c2331] transition-colors whitespace-nowrap shrink-0"
            >
              <FileDown className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Export PDF</span>
              <span className="md:hidden">PDF</span>
            </button>

            {activeNav !== 'overview' && (
              <button
                type="button"
                onClick={() => {
                  setEditingShift(null);
                  setShiftModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold rounded-lg bg-[#0f766e] hover:bg-[#115e59] text-white dark:bg-[#14b8a6] dark:text-[#042f2e] dark:hover:bg-[#2dd4bf] transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4" />
                Add shift
              </button>
            )}
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {activeNav === 'overview' && (
            <div className="space-y-6">
              {/* KPI Row */}
              <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-xl bg-white dark:bg-[#141923] border border-[#e4e7ec] dark:border-[#252d3d] p-5">
                  <div className="text-xs font-medium text-[#667085] dark:text-[#9aa5b8]">
                    Total earned
                  </div>
                  <div className="mt-2 text-2xl font-bold font-mono tabular-nums tracking-tight text-[#141923] dark:text-[#eef2f6]">
                    {formatMoney(summary.totalEarned, ledger.cur)}
                  </div>
                  <div className="mt-1 text-xs text-[#667085] dark:text-[#8b95a7] font-mono tabular-nums">
                    Avg {formatMoney(summary.effectiveHourlyRate, ledger.cur)}/h effective
                  </div>
                </div>

                <div className="rounded-xl bg-white dark:bg-[#141923] border border-[#e4e7ec] dark:border-[#252d3d] p-5">
                  <div className="text-xs font-medium text-[#667085] dark:text-[#9aa5b8]">
                    Received
                  </div>
                  <div className="mt-2 text-2xl font-bold font-mono tabular-nums tracking-tight text-emerald-700 dark:text-emerald-400">
                    {formatMoney(summary.totalPaid, ledger.cur)}
                  </div>
                  <div className="mt-1 text-xs text-[#667085] dark:text-[#8b95a7]">
                    {summary.paidCount} paid · {summary.collectionRate}% collected
                  </div>
                </div>

                <div className="rounded-xl bg-white dark:bg-[#141923] border border-[#e4e7ec] dark:border-[#252d3d] p-5">
                  <div className="text-xs font-medium text-[#667085] dark:text-[#9aa5b8]">
                    Still owed
                  </div>
                  <div className="mt-2 text-2xl font-bold font-mono tabular-nums tracking-tight text-amber-800 dark:text-amber-400">
                    {formatMoney(summary.totalPending, ledger.cur)}
                  </div>
                  <div className="mt-1 text-xs text-[#667085] dark:text-[#8b95a7]">
                    {summary.pendingCount} shift{summary.pendingCount === 1 ? '' : 's'} awaiting payment
                  </div>
                </div>

                <div className="rounded-xl bg-white dark:bg-[#141923] border border-[#e4e7ec] dark:border-[#252d3d] p-5">
                  <div className="text-xs font-medium text-[#667085] dark:text-[#9aa5b8]">
                    Shifts · hours
                  </div>
                  <div className="mt-2 text-2xl font-bold font-mono tabular-nums tracking-tight text-[#141923] dark:text-[#eef2f6]">
                    {summary.shiftCount} · {formatHours(summary.totalHours)}
                  </div>
                  <div className="mt-1 text-xs text-[#667085] dark:text-[#8b95a7] font-mono tabular-nums">
                    Incentives {formatMoney(summary.totalIncentive, ledger.cur)}
                  </div>
                </div>
              </section>

              {/* Inline Add Shift Form + Earnings Chart */}
              <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
                <div className="xl:col-span-5">
                  <InlineShiftForm
                    shifts={ledger.shifts}
                    editingShift={inlineEditingShift}
                    cur={ledger.cur}
                    focusSignal={inlineFocusSignal}
                    onSave={handleSaveShift}
                    onCancelEdit={() => setInlineEditingShift(null)}
                  />
                </div>

                <div className="xl:col-span-7">
                  <EarningsChart
                    shifts={ledger.shifts}
                    cur={ledger.cur}
                    range={ledger.range}
                    onRangeChange={(range) => setLedger((prev) => ({ ...prev, range }))}
                    isDark={isDark}
                    height={280}
                  />
                </div>
              </section>

              {/* Awaiting Payment Summary */}
              {pendingClinics.length > 0 && (
                <section className="rounded-xl bg-white dark:bg-[#141923] border border-[#e4e7ec] dark:border-[#252d3d] p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <h2 className="text-[15px] font-semibold text-[#141923] dark:text-[#eef2f6]">
                      Awaiting payment by clinic
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveNav('analytics')}
                      className="text-xs font-medium text-[#0f766e] dark:text-[#2dd4bf] hover:underline"
                    >
                      Full breakdown
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {pendingClinics.map((c) => (
                      <div
                        key={c.facility}
                        className="flex items-center justify-between gap-3 rounded-lg bg-[#f9fafb] dark:bg-[#0d1117] px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-[#141923] dark:text-[#eef2f6] truncate">
                            {c.facility}
                          </div>
                          <div className="text-xs text-[#667085] dark:text-[#8b95a7]">
                            {c.shiftCount} shift{c.shiftCount === 1 ? '' : 's'}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-sm font-semibold font-mono tabular-nums text-amber-800 dark:text-amber-400">
                            {formatMoney(c.totalPending, ledger.cur)}
                          </div>
                          <button
                            type="button"
                            onClick={() => openPdfExport({ clinic: c.facility })}
                            className="text-[11px] font-medium text-[#0f766e] dark:text-[#2dd4bf] hover:underline"
                          >
                            Invoice PDF
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Recent Shifts */}
              <ShiftTable
                shifts={ledger.shifts}
                cur={ledger.cur}
                compact
                onAddShift={() => {
                  setInlineEditingShift(null);
                  setInlineFocusSignal((n) => n + 1);
                }}
                onImport={() => setImportModalOpen(true)}
                onEditShift={(s) => {
                  setInlineEditingShift(s);
                  setInlineFocusSignal((n) => n + 1);
                }}
                onToggleStatus={handleToggleStatus}
                onDeleteShift={handleDeleteShift}
                onViewAll={() => setActiveNav('shifts')}
              />
            </div>
          )}

          {activeNav === 'shifts' && (
            <ShiftTable
              shifts={ledger.shifts}
              cur={ledger.cur}
              onAddShift={() => {
                setEditingShift(null);
                setShiftModalOpen(true);
              }}
              onImport={() => setImportModalOpen(true)}
              onEditShift={(s) => {
                setEditingShift(s);
                setShiftModalOpen(true);
              }}
              onToggleStatus={handleToggleStatus}
              onDeleteShift={handleDeleteShift}
              onBulkStatus={handleBulkStatus}
              onBulkDelete={handleBulkDelete}
              onExportFilteredPdf={(subset) => openPdfExport({ shifts: subset })}
            />
          )}

          {activeNav === 'analytics' && (
            <AnalyticsView
              shifts={ledger.shifts}
              cur={ledger.cur}
              range={ledger.range}
              onRangeChange={(range) => setLedger((prev) => ({ ...prev, range }))}
              isDark={isDark}
              onExportClinicPdf={(facility) => openPdfExport({ clinic: facility })}
            />
          )}

          {activeNav === 'settings' && (
            <SettingsView
              cur={ledger.cur}
              profile={ledger.profile}
              shiftCount={ledger.shifts.length}
              onCurrencyChange={(cur) => setLedger((prev) => ({ ...prev, cur }))}
              onSaveProfile={handleSaveProfile}
              onExportExcel={() => {
                const { blob, filename } = buildExcelWorkbookBlob(ledger.shifts, ledger.cur);
                triggerBlobDownload(blob, filename);
                showToast('Exported Excel workbook');
              }}
              onExportCsv={() => {
                const { blob, filename } = buildCsvBlob(ledger.shifts);
                triggerBlobDownload(blob, filename);
                showToast('Exported CSV file');
              }}
              onExportJson={handleExportJsonLocal}
              onImportJson={handleImportJsonLocal}
              onOpenImport={() => setImportModalOpen(true)}
              onClearAll={handleClearAll}
            />
          )}
        </main>
      </div>

      {/* Modals & Toasts */}
      <ShiftFormModal
        open={shiftModalOpen}
        editingShift={editingShift}
        shifts={ledger.shifts}
        cur={ledger.cur}
        onClose={() => {
          setShiftModalOpen(false);
          setEditingShift(null);
        }}
        onSave={handleSaveShift}
      />

      <ImportModal
        open={importModalOpen}
        existingShifts={ledger.shifts}
        cur={ledger.cur}
        onClose={() => setImportModalOpen(false)}
        onImport={handleImportShifts}
      />

      <PdfExportModal
        open={pdfModalOpen}
        shifts={ledger.shifts}
        presetShifts={pdfPresetShifts}
        presetClinic={pdfPresetClinic}
        cur={ledger.cur}
        profile={ledger.profile}
        onClose={() => {
          setPdfModalOpen(false);
          setPdfPresetShifts(null);
          setPdfPresetClinic(null);
        }}
        onOpenSettings={() => setActiveNav('settings')}
      />

      <ConfirmDialog
        state={confirmState}
        onClose={() => setConfirmState(null)}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
