import React, { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { CurrencyCode, LocumShift, PaymentStatus } from '../types/locum';
import {
  formatMoney,
  getClinicSuggestions,
  round2,
  todayIso,
} from '../lib/calculations';

interface ShiftFormModalProps {
  open: boolean;
  editingShift: LocumShift | null;
  shifts: LocumShift[];
  cur: CurrencyCode;
  onClose: () => void;
  onSave: (shift: Omit<LocumShift, 'id'>, existingId?: string) => void;
}

export const ShiftFormModal: React.FC<ShiftFormModalProps> = ({
  open,
  editingShift,
  shifts,
  cur,
  onClose,
  onSave,
}) => {
  const [facility, setFacility] = useState('');
  const [department, setDepartment] = useState('');
  const [date, setDate] = useState(todayIso());
  const [hours, setHours] = useState('8');
  const [rate, setRate] = useState('');
  const [incentive, setIncentive] = useState('');
  const [status, setStatus] = useState<PaymentStatus>('pend');
  const [paymentDate, setPaymentDate] = useState('');
  const [invoiceRef, setInvoiceRef] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  const suggestions = useMemo(() => getClinicSuggestions(shifts), [shifts]);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingShift) {
      setFacility(editingShift.facility);
      setDepartment(editingShift.department || '');
      setDate(editingShift.date);
      setHours(String(editingShift.hours));
      setRate(String(editingShift.rate));
      setIncentive(editingShift.incentive ? String(editingShift.incentive) : '');
      setStatus(editingShift.status);
      setPaymentDate(editingShift.paymentDate || '');
      setInvoiceRef(editingShift.invoiceRef || '');
      setNotes(editingShift.notes || '');
    } else {
      setFacility('');
      setDepartment('');
      setDate(todayIso());
      setHours('8');
      setRate('');
      setIncentive('');
      setStatus('pend');
      setPaymentDate('');
      setInvoiceRef('');
      setNotes('');
    }
  }, [open, editingShift]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const h = Number(hours) || 0;
  const r = Number(rate) || 0;
  const inc = Number(incentive) || 0;
  const previewTotal = round2(h * r + inc);

  const handleFacilityChange = (val: string) => {
    setFacility(val);
    if (!editingShift) {
      const match = suggestions.find((s) => s.facility.toLowerCase() === val.trim().toLowerCase());
      if (match) {
        if (!rate) setRate(String(match.lastRate));
        if (!department && match.department) setDepartment(match.department);
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!facility.trim()) {
      setError('Please enter a clinic or hospital name.');
      return;
    }
    if (!date) {
      setError('Please select a shift date.');
      return;
    }
    const hrsNum = Number(hours);
    const rateNum = Number(rate);
    const incNum = Number(incentive || 0);
    if (!Number.isFinite(hrsNum) || hrsNum < 0) {
      setError('Hours must be 0 or greater.');
      return;
    }
    if (!Number.isFinite(rateNum) || rateNum < 0) {
      setError('Hourly rate must be 0 or greater.');
      return;
    }
    if (!Number.isFinite(incNum) || incNum < 0) {
      setError('Procedure incentive must be 0 or greater.');
      return;
    }

    onSave(
      {
        facility: facility.trim(),
        department: department.trim() || undefined,
        date,
        hours: round2(hrsNum),
        rate: round2(rateNum),
        incentive: round2(incNum),
        status,
        paymentDate: status === 'paid' && paymentDate ? paymentDate : undefined,
        invoiceRef: invoiceRef.trim() || undefined,
        notes: notes.trim() || undefined,
      },
      editingShift?.id
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shift-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-xl bg-white dark:bg-[#141923] border border-[#e4e7ec] dark:border-[#252d3d] shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#e4e7ec] dark:border-[#252d3d]">
          <div>
            <h2
              id="shift-modal-title"
              className="text-base font-semibold text-[#141923] dark:text-[#eef2f6]"
            >
              {editingShift ? 'Edit shift' : 'Add locum shift'}
            </h2>
            <p className="text-xs text-[#667085] dark:text-[#9aa5b8] mt-0.5">
              Estimated payout updates live as you enter hours and rate.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-[#667085] hover:text-[#141923] hover:bg-[#f2f4f7] dark:text-[#9aa5b8] dark:hover:text-white dark:hover:bg-[#1e2636]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#344054] dark:text-[#cbd5e1] mb-1.5">
              Clinic / hospital *
            </label>
            <input
              list="clinic-suggestions-list"
              value={facility}
              onChange={(e) => handleFacilityChange(e.target.value)}
              placeholder="e.g. Klinik Sentral"
              autoFocus
              required
              className="w-full h-10 px-3 text-sm rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] bg-white dark:bg-[#0d1117] text-[#141923] dark:text-[#eef2f6] placeholder:text-[#98a2b3] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 focus:border-[#0f766e]"
            />
            <datalist id="clinic-suggestions-list">
              {suggestions.map((s) => (
                <option key={s.facility} value={s.facility} />
              ))}
            </datalist>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-[#344054] dark:text-[#cbd5e1] mb-1.5">
                Date *
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="w-full h-10 px-3 text-sm font-mono tabular-nums rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] bg-white dark:bg-[#0d1117] text-[#141923] dark:text-[#eef2f6] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 focus:border-[#0f766e]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#344054] dark:text-[#cbd5e1] mb-1.5">
                Department / shift type
              </label>
              <input
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="e.g. GP Outpatient, ED"
                className="w-full h-10 px-3 text-sm rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] bg-white dark:bg-[#0d1117] text-[#141923] dark:text-[#eef2f6] placeholder:text-[#98a2b3] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 focus:border-[#0f766e]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-[#344054] dark:text-[#cbd5e1] mb-1.5">
                Hours *
              </label>
              <input
                type="number"
                step="0.25"
                min="0"
                value={hours}
                onChange={(e) => setHours(e.target.value)}
                required
                className="w-full h-10 px-3 text-sm font-mono tabular-nums rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] bg-white dark:bg-[#0d1117] text-[#141923] dark:text-[#eef2f6] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 focus:border-[#0f766e]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#344054] dark:text-[#cbd5e1] mb-1.5">
                Hourly rate ({cur}) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={rate}
                onChange={(e) => setRate(e.target.value)}
                placeholder="40.00"
                required
                className="w-full h-10 px-3 text-sm font-mono tabular-nums rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] bg-white dark:bg-[#0d1117] text-[#141923] dark:text-[#eef2f6] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 focus:border-[#0f766e]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#344054] dark:text-[#cbd5e1] mb-1.5">
                Incentive ({cur})
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={incentive}
                onChange={(e) => setIncentive(e.target.value)}
                placeholder="0.00"
                className="w-full h-10 px-3 text-sm font-mono tabular-nums rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] bg-white dark:bg-[#0d1117] text-[#141923] dark:text-[#eef2f6] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 focus:border-[#0f766e]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-[#344054] dark:text-[#cbd5e1] mb-1.5">
                Payment status
              </label>
              <select
                value={status}
                onChange={(e) => {
                  const val = e.target.value as PaymentStatus;
                  setStatus(val);
                  if (val === 'paid' && !paymentDate) {
                    setPaymentDate(todayIso());
                  }
                }}
                className="w-full h-10 px-3 text-sm rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] bg-white dark:bg-[#0d1117] text-[#141923] dark:text-[#eef2f6] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 focus:border-[#0f766e]"
              >
                <option value="pend">Awaiting payment</option>
                <option value="paid">Paid</option>
              </select>
            </div>

            {status === 'paid' ? (
              <div>
                <label className="block text-xs font-medium text-[#344054] dark:text-[#cbd5e1] mb-1.5">
                  Payment date
                </label>
                <input
                  type="date"
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  className="w-full h-10 px-3 text-sm font-mono tabular-nums rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] bg-white dark:bg-[#0d1117] text-[#141923] dark:text-[#eef2f6] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 focus:border-[#0f766e]"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-[#344054] dark:text-[#cbd5e1] mb-1.5">
                  Invoice / reference #
                </label>
                <input
                  value={invoiceRef}
                  onChange={(e) => setInvoiceRef(e.target.value)}
                  placeholder="Optional"
                  className="w-full h-10 px-3 text-sm font-mono rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] bg-white dark:bg-[#0d1117] text-[#141923] dark:text-[#eef2f6] placeholder:text-[#98a2b3] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 focus:border-[#0f766e]"
                />
              </div>
            )}
          </div>

          {status === 'paid' && (
            <div>
              <label className="block text-xs font-medium text-[#344054] dark:text-[#cbd5e1] mb-1.5">
                Invoice / reference #
              </label>
              <input
                value={invoiceRef}
                onChange={(e) => setInvoiceRef(e.target.value)}
                placeholder="Optional"
                className="w-full h-10 px-3 text-sm font-mono rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] bg-white dark:bg-[#0d1117] text-[#141923] dark:text-[#eef2f6] placeholder:text-[#98a2b3] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 focus:border-[#0f766e]"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#344054] dark:text-[#cbd5e1] mb-1.5">
              Notes
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Procedures performed, contact person, or payment notes..."
              className="w-full px-3 py-2 text-sm rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] bg-white dark:bg-[#0d1117] text-[#141923] dark:text-[#eef2f6] placeholder:text-[#98a2b3] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 focus:border-[#0f766e] resize-none"
            />
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-[#e4e7ec] dark:border-[#252d3d]">
            <div>
              <span className="text-xs text-[#667085] dark:text-[#9aa5b8] block">Total shift payout</span>
              <span className="text-lg font-bold font-mono tabular-nums text-[#0f766e] dark:text-[#2dd4bf]">
                {formatMoney(previewTotal, cur)}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] text-[#344054] dark:text-[#d0d7e3] hover:bg-[#f9fafb] dark:hover:bg-[#1c2331] transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-medium rounded-lg bg-[#0f766e] hover:bg-[#115e59] text-white dark:bg-[#14b8a6] dark:text-[#042f2e] dark:hover:bg-[#2dd4bf] transition-colors"
              >
                {editingShift ? 'Update shift' : 'Save shift'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
