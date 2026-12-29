import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { CurrencyCode, LocumShift, PaymentStatus } from '../types/locum';
import {
  formatMoney,
  getClinicSuggestions,
  round2,
  todayIso,
} from '../lib/calculations';

interface InlineShiftFormProps {
  shifts: LocumShift[];
  editingShift: LocumShift | null;
  cur: CurrencyCode;
  focusSignal?: number;
  onSave: (shift: Omit<LocumShift, 'id'>, existingId?: string) => void;
  onCancelEdit: () => void;
}

export const InlineShiftForm: React.FC<InlineShiftFormProps> = ({
  shifts,
  editingShift,
  cur,
  focusSignal = 0,
  onSave,
  onCancelEdit,
}) => {
  const facilityInputRef = useRef<HTMLInputElement | null>(null);
  const [facility, setFacility] = useState('');
  const [date, setDate] = useState(todayIso());
  const [hours, setHours] = useState('8');
  const [rate, setRate] = useState('');
  const [incentive, setIncentive] = useState('');
  const [status, setStatus] = useState<PaymentStatus>('pend');
  const [department, setDepartment] = useState('');
  const [paymentDate, setPaymentDate] = useState('');
  const [invoiceRef, setInvoiceRef] = useState('');
  const [notes, setNotes] = useState('');
  const [showMore, setShowMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const suggestions = useMemo(() => getClinicSuggestions(shifts), [shifts]);

  const resetFields = () => {
    setFacility('');
    setDate(todayIso());
    setHours('8');
    setRate('');
    setIncentive('');
    setStatus('pend');
    setDepartment('');
    setPaymentDate('');
    setInvoiceRef('');
    setNotes('');
    setError(null);
  };

  useEffect(() => {
    if (editingShift) {
      setFacility(editingShift.facility);
      setDate(editingShift.date);
      setHours(String(editingShift.hours));
      setRate(String(editingShift.rate));
      setIncentive(editingShift.incentive ? String(editingShift.incentive) : '');
      setStatus(editingShift.status);
      setDepartment(editingShift.department || '');
      setPaymentDate(editingShift.paymentDate || '');
      setInvoiceRef(editingShift.invoiceRef || '');
      setNotes(editingShift.notes || '');
      setError(null);
      if (editingShift.department || editingShift.paymentDate || editingShift.invoiceRef || editingShift.notes) {
        setShowMore(true);
      }
      facilityInputRef.current?.focus();
    } else {
      resetFields();
    }
  }, [editingShift]);

  useEffect(() => {
    if (focusSignal > 0) {
      facilityInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      facilityInputRef.current?.focus();
    }
  }, [focusSignal]);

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
      setError('Enter a clinic or hospital name.');
      return;
    }
    if (!date) {
      setError('Select a shift date.');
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
      setError('Incentive must be 0 or greater.');
      return;
    }

    onSave(
      {
        facility: facility.trim(),
        date,
        hours: round2(hrsNum),
        rate: round2(rateNum),
        incentive: round2(incNum),
        status,
        department: department.trim() || undefined,
        paymentDate: status === 'paid' && paymentDate ? paymentDate : undefined,
        invoiceRef: invoiceRef.trim() || undefined,
        notes: notes.trim() || undefined,
      },
      editingShift?.id
    );

    if (editingShift) {
      onCancelEdit();
    } else {
      resetFields();
      facilityInputRef.current?.focus();
    }
  };

  return (
    <div className="rounded-xl bg-white dark:bg-[#141923] border border-[#e4e7ec] dark:border-[#252d3d] p-5 h-full flex flex-col">
      <div className="flex items-center justify-between gap-2 mb-4">
        <div>
          <h2 className="text-[15px] font-semibold text-[#141923] dark:text-[#eef2f6]">
            {editingShift ? 'Edit shift' : 'Add a shift'}
          </h2>
          <p className="text-xs text-[#667085] dark:text-[#9aa5b8] mt-0.5 font-mono tabular-nums">
            Total {formatMoney(previewTotal, cur)}
          </p>
        </div>
        {editingShift && (
          <button
            type="button"
            onClick={onCancelEdit}
            className="text-xs font-medium text-[#667085] hover:text-[#141923] dark:text-[#9aa5b8] dark:hover:text-white underline"
          >
            Cancel edit
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="flex-1 flex flex-col gap-3">
        {error && (
          <div className="rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-[#475467] dark:text-[#cbd5e1] mb-1">
            Clinic / hospital
          </label>
          <input
            ref={facilityInputRef}
            list="inline-clinic-suggestions"
            value={facility}
            onChange={(e) => handleFacilityChange(e.target.value)}
            placeholder="e.g. Klinik Sentral"
            required
            className="w-full h-9 px-3 text-sm rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] bg-[#f9fafb] dark:bg-[#0d1117] text-[#141923] dark:text-[#eef2f6] placeholder:text-[#98a2b3] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 focus:border-[#0f766e]"
          />
          <datalist id="inline-clinic-suggestions">
            {suggestions.map((s) => (
              <option key={s.facility} value={s.facility} />
            ))}
          </datalist>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-[#475467] dark:text-[#cbd5e1] mb-1">
              Date
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
              className="w-full h-9 px-2.5 text-sm font-mono tabular-nums rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] bg-[#f9fafb] dark:bg-[#0d1117] text-[#141923] dark:text-[#eef2f6] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 focus:border-[#0f766e]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#475467] dark:text-[#cbd5e1] mb-1">
              Hours
            </label>
            <input
              type="number"
              step="0.25"
              min="0"
              value={hours}
              onChange={(e) => setHours(e.target.value)}
              placeholder="8"
              required
              className="w-full h-9 px-2.5 text-sm font-mono tabular-nums rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] bg-[#f9fafb] dark:bg-[#0d1117] text-[#141923] dark:text-[#eef2f6] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 focus:border-[#0f766e]"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-[#475467] dark:text-[#cbd5e1] mb-1">
              Hourly rate ({cur})
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={rate}
              onChange={(e) => setRate(e.target.value)}
              placeholder="40"
              required
              className="w-full h-9 px-2.5 text-sm font-mono tabular-nums rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] bg-[#f9fafb] dark:bg-[#0d1117] text-[#141923] dark:text-[#eef2f6] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 focus:border-[#0f766e]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#475467] dark:text-[#cbd5e1] mb-1">
              Procedure incentive
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={incentive}
              onChange={(e) => setIncentive(e.target.value)}
              placeholder="Optional"
              className="w-full h-9 px-2.5 text-sm font-mono tabular-nums rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] bg-[#f9fafb] dark:bg-[#0d1117] text-[#141923] dark:text-[#eef2f6] placeholder:text-[#98a2b3] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 focus:border-[#0f766e]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#475467] dark:text-[#cbd5e1] mb-1">
            Status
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
            className="w-full h-9 px-2.5 text-sm rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] bg-[#f9fafb] dark:bg-[#0d1117] text-[#141923] dark:text-[#eef2f6] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30 focus:border-[#0f766e]"
          >
            <option value="pend">Awaiting payment</option>
            <option value="paid">Paid</option>
          </select>
        </div>

        <button
          type="button"
          onClick={() => setShowMore((prev) => !prev)}
          className="inline-flex items-center gap-1 self-start text-xs font-medium text-[#667085] hover:text-[#141923] dark:text-[#9aa5b8] dark:hover:text-white transition-colors"
        >
          {showMore ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          {showMore ? 'Hide optional details' : 'More details (department, ref, notes)'}
        </button>

        {showMore && (
          <div className="space-y-3 pt-1">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#475467] dark:text-[#cbd5e1] mb-1">
                  Department
                </label>
                <input
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="GP, ED, etc."
                  className="w-full h-9 px-2.5 text-xs rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] bg-[#f9fafb] dark:bg-[#0d1117] text-[#141923] dark:text-[#eef2f6]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#475467] dark:text-[#cbd5e1] mb-1">
                  {status === 'paid' ? 'Payment date' : 'Invoice ref'}
                </label>
                {status === 'paid' ? (
                  <input
                    type="date"
                    value={paymentDate}
                    onChange={(e) => setPaymentDate(e.target.value)}
                    className="w-full h-9 px-2.5 text-xs font-mono rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] bg-[#f9fafb] dark:bg-[#0d1117] text-[#141923] dark:text-[#eef2f6]"
                  />
                ) : (
                  <input
                    value={invoiceRef}
                    onChange={(e) => setInvoiceRef(e.target.value)}
                    placeholder="Optional"
                    className="w-full h-9 px-2.5 text-xs font-mono rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] bg-[#f9fafb] dark:bg-[#0d1117] text-[#141923] dark:text-[#eef2f6]"
                  />
                )}
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475467] dark:text-[#cbd5e1] mb-1">
                Notes
              </label>
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional procedure or payment notes"
                className="w-full h-9 px-2.5 text-xs rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] bg-[#f9fafb] dark:bg-[#0d1117] text-[#141923] dark:text-[#eef2f6]"
              />
            </div>
          </div>
        )}

        <div className="mt-auto pt-2 flex items-center gap-2">
          <button
            type="submit"
            className="flex-1 h-10 px-4 text-sm font-semibold rounded-lg bg-[#0f766e] hover:bg-[#115e59] text-white dark:bg-[#14b8a6] dark:text-[#042f2e] dark:hover:bg-[#2dd4bf] transition-colors"
          >
            {editingShift ? 'Update shift' : 'Save shift'}
          </button>
          {editingShift && (
            <button
              type="button"
              onClick={onCancelEdit}
              className="h-10 px-3.5 text-sm font-medium rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] text-[#344054] dark:text-[#d0d7e3] hover:bg-[#f9fafb] dark:hover:bg-[#1c2331] transition-colors"
            >
              Cancel
            </button>
          )}
        </div>
      </form>
    </div>
  );
};
