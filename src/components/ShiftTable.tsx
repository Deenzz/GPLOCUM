import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Check,
  Clock,
  FileDown,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { CurrencyCode, LocumShift, PaymentStatus } from '../types/locum';
import {
  formatHours,
  formatMoney,
  formatShortDate,
  shiftTotal,
} from '../lib/calculations';

type SortKey = 'date' | 'facility' | 'hours' | 'total' | 'status';

interface ShiftTableProps {
  shifts: LocumShift[];
  cur: CurrencyCode;
  compact?: boolean;
  onAddShift: () => void;
  onImport: () => void;
  onEditShift: (shift: LocumShift) => void;
  onToggleStatus: (id: string) => void;
  onDeleteShift: (shift: LocumShift) => void;
  onBulkStatus?: (ids: string[], status: PaymentStatus) => void;
  onBulkDelete?: (ids: string[]) => void;
  onExportFilteredPdf?: (filteredShifts: LocumShift[]) => void;
  onViewAll?: () => void;
}

export const ShiftTable: React.FC<ShiftTableProps> = ({
  shifts,
  cur,
  compact = false,
  onAddShift,
  onImport,
  onEditShift,
  onToggleStatus,
  onDeleteShift,
  onBulkStatus,
  onBulkDelete,
  onExportFilteredPdf,
  onViewAll,
}) => {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | PaymentStatus>('all');
  const [facilityFilter, setFacilityFilter] = useState('all');
  const [monthFilter, setMonthFilter] = useState('all');
  const [sortKey, setSortKey] = useState<SortKey>('date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const facilities = useMemo(
    () => Array.from(new Set(shifts.map((s) => s.facility.trim()))).sort((a, b) => a.localeCompare(b)),
    [shifts]
  );

  const months = useMemo(
    () => Array.from(new Set(shifts.map((s) => s.date.slice(0, 7)))).filter(Boolean).sort().reverse(),
    [shifts]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = shifts.filter((s) => {
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (facilityFilter !== 'all' && s.facility.trim() !== facilityFilter) return false;
      if (monthFilter !== 'all' && s.date.slice(0, 7) !== monthFilter) return false;
      if (q) {
        const hay = `${s.facility} ${s.department || ''} ${s.notes || ''} ${s.invoiceRef || ''} ${
          s.status === 'paid' ? 'paid received' : 'awaiting pending unpaid owed'
        }`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'date') cmp = a.date.localeCompare(b.date);
      else if (sortKey === 'facility') cmp = a.facility.localeCompare(b.facility);
      else if (sortKey === 'hours') cmp = a.hours - b.hours;
      else if (sortKey === 'total') cmp = shiftTotal(a) - shiftTotal(b);
      else if (sortKey === 'status') cmp = a.status.localeCompare(b.status);
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return compact ? list.slice(0, 8) : list;
  }, [shifts, query, statusFilter, facilityFilter, monthFilter, sortKey, sortDir, compact]);

  const filteredTotal = useMemo(
    () => filtered.reduce((acc, s) => acc + shiftTotal(s), 0),
    [filtered]
  );

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'facility' ? 'asc' : 'desc');
    }
  };

  const allVisibleSelected = filtered.length > 0 && filtered.every((s) => selectedIds.has(s.id));

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filtered.map((s) => s.id)));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectedArray = useMemo(
    () => filtered.filter((s) => selectedIds.has(s.id)),
    [filtered, selectedIds]
  );

  const formatMonthOption = (ym: string) => {
    const [y, m] = ym.split('-').map(Number);
    if (!y || !m) return ym;
    return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
  };

  return (
    <div className="rounded-xl bg-white dark:bg-[#141923] border border-[#e4e7ec] dark:border-[#252d3d] overflow-hidden">
      <div className="p-5 border-b border-[#e4e7ec] dark:border-[#252d3d]">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-semibold text-[#141923] dark:text-[#eef2f6]">
              {compact ? 'Recent shifts' : 'Shift ledger'}
            </h2>
            {shifts.length > 0 && (
              <p className="text-xs text-[#667085] dark:text-[#9aa5b8] mt-0.5 font-mono tabular-nums">
                Showing {filtered.length} of {shifts.length} · {formatMoney(filteredTotal, cur)}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2">
            {!compact && onExportFilteredPdf && filtered.length > 0 && (
              <button
                type="button"
                onClick={() => onExportFilteredPdf(filtered)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] text-[#344054] dark:text-[#d0d7e3] hover:bg-[#f9fafb] dark:hover:bg-[#1c2331] transition-colors whitespace-nowrap shrink-0"
              >
                <FileDown className="h-3.5 w-3.5" />
                PDF filtered
              </button>
            )}
            {compact && onViewAll && shifts.length > 0 && (
              <button
                type="button"
                onClick={onViewAll}
                className="text-xs font-medium text-[#0f766e] dark:text-[#2dd4bf] hover:underline whitespace-nowrap shrink-0"
              >
                View all shifts
              </button>
            )}
          </div>
        </div>

        {shifts.length > 0 && !compact && (
          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#98a2b3]" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search clinic, department, invoice, or notes..."
                aria-label="Search shifts"
                className="w-full h-9 pl-9 pr-3 text-sm rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] bg-[#f9fafb] dark:bg-[#0d1117] text-[#141923] dark:text-[#eef2f6] placeholder:text-[#98a2b3] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 focus:border-[#0f766e]"
              />
            </div>

            <div className="inline-flex items-center p-0.5 rounded-lg bg-[#f2f4f7] dark:bg-[#0d1117] border border-[#e4e7ec] dark:border-[#252d3d]">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'paid', label: 'Paid' },
                  { id: 'pend', label: 'Awaiting' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    statusFilter === tab.id
                      ? 'bg-white dark:bg-[#1e2636] text-[#141923] dark:text-white shadow-xs'
                      : 'text-[#667085] dark:text-[#9aa5b8] hover:text-[#141923] dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {facilities.length > 1 && (
              <select
                value={facilityFilter}
                onChange={(e) => setFacilityFilter(e.target.value)}
                aria-label="Filter by clinic"
                className="h-9 px-2.5 text-xs font-medium rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] bg-white dark:bg-[#0d1117] text-[#344054] dark:text-[#d0d7e3]"
              >
                <option value="all">All clinics</option>
                {facilities.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            )}

            {months.length > 1 && (
              <select
                value={monthFilter}
                onChange={(e) => setMonthFilter(e.target.value)}
                aria-label="Filter by month"
                className="h-9 px-2.5 text-xs font-medium rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] bg-white dark:bg-[#0d1117] text-[#344054] dark:text-[#d0d7e3]"
              >
                <option value="all">All months</option>
                {months.map((m) => (
                  <option key={m} value={m}>
                    {formatMonthOption(m)}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}

        {!compact && selectedArray.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#f0fdfa] dark:bg-teal-950/30 border border-[#ccfbf1] dark:border-teal-900/50 px-3.5 py-2 text-xs">
            <span className="font-medium text-[#115e59] dark:text-teal-200">
              {selectedArray.length} shift{selectedArray.length === 1 ? '' : 's'} selected
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {onBulkStatus && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      onBulkStatus(selectedArray.map((s) => s.id), 'paid');
                      setSelectedIds(new Set());
                    }}
                    className="px-2.5 py-1 font-medium rounded-md bg-emerald-700 text-white hover:bg-emerald-800 transition-colors"
                  >
                    Mark Paid
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onBulkStatus(selectedArray.map((s) => s.id), 'pend');
                      setSelectedIds(new Set());
                    }}
                    className="px-2.5 py-1 font-medium rounded-md bg-amber-600 text-white hover:bg-amber-700 transition-colors"
                  >
                    Mark Awaiting
                  </button>
                </>
              )}
              {onExportFilteredPdf && (
                <button
                  type="button"
                  onClick={() => onExportFilteredPdf(selectedArray)}
                  className="px-2.5 py-1 font-medium rounded-md border border-[#99f6e4] dark:border-teal-800 text-[#0f766e] dark:text-teal-200 hover:bg-white dark:hover:bg-[#141923] transition-colors"
                >
                  Export PDF
                </button>
              )}
              {onBulkDelete && (
                <button
                  type="button"
                  onClick={() => {
                    onBulkDelete(selectedArray.map((s) => s.id));
                    setSelectedIds(new Set());
                  }}
                  className="px-2.5 py-1 font-medium rounded-md text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                >
                  Delete
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedIds(new Set())}
                className="px-2 py-1 text-[#667085] dark:text-[#9aa5b8] hover:underline"
              >
                Clear
              </button>
            </div>
          </div>
        )}
      </div>

      {shifts.length === 0 ? (
        <div className="px-6 py-14 text-center">
          <p className="text-sm font-medium text-[#141923] dark:text-[#eef2f6]">
            No shifts logged yet
          </p>
          <p className="text-xs text-[#667085] dark:text-[#9aa5b8] mt-1 max-w-sm mx-auto">
            Add your first locum shift manually or import an existing Excel/CSV spreadsheet to start tracking earnings and pending payments.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={onAddShift}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg bg-[#0f766e] hover:bg-[#115e59] text-white dark:bg-[#14b8a6] dark:text-[#042f2e] dark:hover:bg-[#2dd4bf] transition-colors"
            >
              <Plus className="h-4 w-4" />
              Add first shift
            </button>
            <button
              type="button"
              onClick={onImport}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] text-[#344054] dark:text-[#d0d7e3] hover:bg-[#f9fafb] dark:hover:bg-[#1c2331] transition-colors"
            >
              <Upload className="h-4 w-4" />
              Import Excel / CSV
            </button>
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="px-6 py-12 text-center">
          <p className="text-sm font-medium text-[#344054] dark:text-[#cbd5e1]">
            No shifts match your current filters
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setStatusFilter('all');
              setFacilityFilter('all');
              setMonthFilter('all');
            }}
            className="mt-3 text-xs font-medium text-[#0f766e] dark:text-[#2dd4bf] hover:underline"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left">
            <thead>
              <tr className="border-b border-[#e4e7ec] dark:border-[#252d3d] bg-[#f9fafb] dark:bg-[#0d1117]/60 text-[11px] font-semibold text-[#667085] dark:text-[#8b95a7]">
                {!compact && (
                  <th className="w-10 pl-5 pr-2 py-3">
                    <input
                      type="checkbox"
                      checked={allVisibleSelected}
                      onChange={toggleSelectAll}
                      aria-label="Select all visible shifts"
                      className="h-3.5 w-3.5 rounded accent-[#0f766e]"
                    />
                  </th>
                )}
                <th className={`${compact ? 'pl-5' : ''} px-3 py-3`}>
                  <button
                    type="button"
                    onClick={() => handleSort('facility')}
                    className="inline-flex items-center gap-1 hover:text-[#141923] dark:hover:text-white"
                  >
                    Clinic / hospital
                    <ArrowUpDown className="h-3 w-3 opacity-60" />
                  </button>
                </th>
                <th className="px-3 py-3">
                  <button
                    type="button"
                    onClick={() => handleSort('date')}
                    className="inline-flex items-center gap-1 hover:text-[#141923] dark:hover:text-white"
                  >
                    Date
                    <ArrowUpDown className="h-3 w-3 opacity-60" />
                  </button>
                </th>
                <th className="px-3 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('hours')}
                    className="inline-flex items-center gap-1 hover:text-[#141923] dark:hover:text-white ml-auto"
                  >
                    Hours
                    <ArrowUpDown className="h-3 w-3 opacity-60" />
                  </button>
                </th>
                <th className="px-3 py-3 text-right">Rate</th>
                <th className="px-3 py-3 text-right">Incentive</th>
                <th className="px-3 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('total')}
                    className="inline-flex items-center gap-1 hover:text-[#141923] dark:hover:text-white ml-auto"
                  >
                    Total
                    <ArrowUpDown className="h-3 w-3 opacity-60" />
                  </button>
                </th>
                <th className="px-3 py-3">
                  <button
                    type="button"
                    onClick={() => handleSort('status')}
                    className="inline-flex items-center gap-1 hover:text-[#141923] dark:hover:text-white"
                  >
                    Status
                    <ArrowUpDown className="h-3 w-3 opacity-60" />
                  </button>
                </th>
                <th className="pr-5 pl-2 py-3 text-right w-24">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eaecf0] dark:divide-[#1e2636] text-sm">
              {filtered.map((s) => {
                const isSelected = selectedIds.has(s.id);
                return (
                  <tr
                    key={s.id}
                    className={`transition-colors hover:bg-[#f9fafb] dark:hover:bg-[#19202e] ${
                      isSelected ? 'bg-[#f0fdfa]/60 dark:bg-teal-950/20' : ''
                    }`}
                  >
                    {!compact && (
                      <td className="pl-5 pr-2 py-3">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectOne(s.id)}
                          aria-label={`Select shift at ${s.facility} on ${s.date}`}
                          className="h-3.5 w-3.5 rounded accent-[#0f766e]"
                        />
                      </td>
                    )}
                    <td className={`${compact ? 'pl-5' : ''} px-3 py-3`}>
                      <div className="font-medium text-[#141923] dark:text-[#eef2f6]">
                        {s.facility}
                      </div>
                      {(s.department || s.invoiceRef || s.notes) && (
                        <div className="text-xs text-[#667085] dark:text-[#8b95a7] truncate max-w-[260px]">
                          {[s.department, s.invoiceRef, s.notes].filter(Boolean).join(' · ')}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-3 font-mono tabular-nums text-xs text-[#475467] dark:text-[#cbd5e1] whitespace-nowrap">
                      {formatShortDate(s.date)}
                      {s.status === 'paid' && s.paymentDate && (
                        <div className="text-[11px] text-[#667085] dark:text-[#8b95a7]">
                          Paid {formatShortDate(s.paymentDate)}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-[#344054] dark:text-[#cbd5e1]">
                      {formatHours(s.hours)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-[#475467] dark:text-[#9aa5b8]">
                      {formatMoney(s.rate, cur)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-[#475467] dark:text-[#9aa5b8]">
                      {s.incentive > 0 ? formatMoney(s.incentive, cur) : '—'}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums font-semibold text-[#141923] dark:text-[#eef2f6]">
                      {formatMoney(shiftTotal(s), cur)}
                    </td>
                    <td className="px-3 py-3">
                      <button
                        type="button"
                        onClick={() => onToggleStatus(s.id)}
                        title="Click to toggle payment status"
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                          s.status === 'paid'
                            ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-950/80'
                            : 'bg-amber-50 text-amber-800 hover:bg-amber-100 dark:bg-amber-950/50 dark:text-amber-300 dark:hover:bg-amber-950/80'
                        }`}
                      >
                        {s.status === 'paid' ? (
                          <>
                            <Check className="h-3 w-3" />
                            Paid
                          </>
                        ) : (
                          <>
                            <Clock className="h-3 w-3" />
                            Awaiting
                          </>
                        )}
                      </button>
                    </td>
                    <td className="pr-5 pl-2 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEditShift(s)}
                          aria-label={`Edit shift at ${s.facility}`}
                          title="Edit shift"
                          className="p-1.5 rounded-md text-[#667085] hover:text-[#141923] hover:bg-[#f2f4f7] dark:text-[#9aa5b8] dark:hover:text-white dark:hover:bg-[#252d3d] transition-colors"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteShift(s)}
                          aria-label={`Delete shift at ${s.facility}`}
                          title="Delete shift"
                          className="p-1.5 rounded-md text-[#667085] hover:text-rose-700 hover:bg-rose-50 dark:text-[#9aa5b8] dark:hover:text-rose-300 dark:hover:bg-rose-950/40 transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
