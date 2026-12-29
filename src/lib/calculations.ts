import {
  ChartRange,
  ClinicSummary,
  CurrencyCode,
  DEFAULT_PROFILE,
  INITIAL_STATE,
  LedgerState,
  LocumShift,
  MonthlyBucket,
} from '../types/locum';

export const STORAGE_KEY = 'locum-personal-v1';

export function loadLedgerState(): LedgerState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_STATE;
    const parsed = JSON.parse(raw) as Partial<LedgerState>;
    const shifts = Array.isArray(parsed.shifts)
      ? parsed.shifts.map(normalizeShift).filter((s): s is LocumShift => s !== null)
      : [];
    return {
      ...INITIAL_STATE,
      ...parsed,
      shifts,
      cur: (parsed.cur as CurrencyCode) || 'RM',
      theme: parsed.theme || '',
      range: parsed.range || '12',
      profile: {
        ...DEFAULT_PROFILE,
        ...(parsed.profile || {}),
      },
    };
  } catch {
    return INITIAL_STATE;
  }
}

export function saveLedgerState(state: LedgerState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function normalizeShift(input: Partial<LocumShift>): LocumShift | null {
  const facility = String(input.facility ?? '').trim();
  const date = String(input.date ?? '').trim();
  const hours = Number(input.hours);
  const rate = Number(input.rate);
  if (!facility || !date || !Number.isFinite(hours) || hours < 0 || !Number.isFinite(rate) || rate < 0) {
    return null;
  }
  return {
    id: input.id ? String(input.id) : generateShiftId(),
    facility,
    date,
    hours,
    rate,
    incentive: Number.isFinite(Number(input.incentive)) ? Math.max(0, Number(input.incentive)) : 0,
    status: input.status === 'paid' ? 'paid' : 'pend',
    department: input.department ? String(input.department).trim() : undefined,
    paymentDate: input.paymentDate ? String(input.paymentDate).trim() : undefined,
    invoiceRef: input.invoiceRef ? String(input.invoiceRef).trim() : undefined,
    notes: input.notes ? String(input.notes).trim() : undefined,
    createdAt: input.createdAt,
    updatedAt: input.updatedAt,
  };
}

export function generateShiftId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function shiftTotal(s: Pick<LocumShift, 'hours' | 'rate' | 'incentive'>): number {
  return round2(s.hours * s.rate + (s.incentive || 0));
}

export function shiftBase(s: Pick<LocumShift, 'hours' | 'rate'>): number {
  return round2(s.hours * s.rate);
}

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function formatMoney(n: number, cur: CurrencyCode): string {
  return `${cur} ${n.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatCompactMoney(n: number, cur: CurrencyCode): string {
  if (Math.abs(n) >= 1000000) return `${cur} ${(n / 1000000).toFixed(2)}M`;
  if (Math.abs(n) >= 1000) return `${cur} ${(n / 1000).toFixed(1)}k`;
  return `${cur} ${Math.round(n)}`;
}

export function formatShortDate(dateStr: string): string {
  if (!dateStr) return '—';
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatHours(h: number): string {
  return Number.isInteger(h) ? `${h}h` : `${h.toFixed(1)}h`;
}

export function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function computeSummary(shifts: LocumShift[]) {
  let totalEarned = 0;
  let totalPaid = 0;
  let totalHours = 0;
  let totalIncentive = 0;
  let paidCount = 0;
  let pendingCount = 0;

  for (const s of shifts) {
    const t = shiftTotal(s);
    totalEarned += t;
    totalHours += s.hours;
    totalIncentive += s.incentive || 0;
    if (s.status === 'paid') {
      totalPaid += t;
      paidCount += 1;
    } else {
      pendingCount += 1;
    }
  }

  const totalPending = round2(totalEarned - totalPaid);
  const collectionRate = totalEarned > 0 ? Math.round((totalPaid / totalEarned) * 100) : 0;
  const effectiveHourlyRate = totalHours > 0 ? round2(totalEarned / totalHours) : 0;
  const avgShiftEarnings = shifts.length > 0 ? round2(totalEarned / shifts.length) : 0;

  return {
    totalEarned: round2(totalEarned),
    totalPaid: round2(totalPaid),
    totalPending,
    totalHours: round2(totalHours),
    totalIncentive: round2(totalIncentive),
    shiftCount: shifts.length,
    paidCount,
    pendingCount,
    collectionRate,
    effectiveHourlyRate,
    avgShiftEarnings,
  };
}

export function getAvailableYears(shifts: LocumShift[]): string[] {
  const years = new Set<string>([String(new Date().getFullYear())]);
  for (const s of shifts) {
    if (s.date && /^\d{4}/.test(s.date)) {
      years.add(s.date.slice(0, 4));
    }
  }
  return Array.from(years).sort().reverse();
}

export function buildMonthlyBuckets(shifts: LocumShift[], range: ChartRange): MonthlyBucket[] {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  const currentKey = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}`;

  const monthKeys: string[] = [];

  if (range === '6' || range === '12') {
    const count = range === '6' ? 6 : 12;
    for (let i = count - 1; i >= 0; i -= 1) {
      const d = new Date(currentYear, currentMonth - i, 1);
      monthKeys.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
    }
  } else if (range === 'all') {
    if (shifts.length === 0) {
      for (let i = 11; i >= 0; i -= 1) {
        const d = new Date(currentYear, currentMonth - i, 1);
        monthKeys.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
      }
    } else {
      const sortedDates = shifts
        .map((s) => s.date.slice(0, 7))
        .filter((k) => /^\d{4}-\d{2}$/.test(k))
        .sort();
      const startKey = sortedDates[0] || currentKey;
      const endKey = sortedDates[sortedDates.length - 1] > currentKey
        ? sortedDates[sortedDates.length - 1]
        : currentKey;

      const [sy, sm] = startKey.split('-').map(Number);
      const [ey, em] = endKey.split('-').map(Number);
      let y = sy;
      let m = sm - 1;
      let guard = 0;
      while ((y < ey || (y === ey && m <= em - 1)) && guard < 120) {
        monthKeys.push(`${y}-${String(m + 1).padStart(2, '0')}`);
        m += 1;
        if (m > 11) {
          m = 0;
          y += 1;
        }
        guard += 1;
      }
    }
  } else if (/^\d{4}$/.test(range)) {
    for (let m = 0; m < 12; m += 1) {
      monthKeys.push(`${range}-${String(m + 1).padStart(2, '0')}`);
    }
  } else {
    for (let i = 11; i >= 0; i -= 1) {
      const d = new Date(currentYear, currentMonth - i, 1);
      monthKeys.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
    }
  }

  const bucketMap = new Map<string, MonthlyBucket>();
  const spanMultipleYears = new Set(monthKeys.map((k) => k.slice(0, 4))).size > 1;

  for (const key of monthKeys) {
    const [y, m] = key.split('-').map(Number);
    const d = new Date(y, m - 1, 1);
    const shortMonth = d.toLocaleDateString('en-US', { month: 'short' });
    const fullLabel = d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    bucketMap.set(key, {
      key,
      label: spanMultipleYears ? `${shortMonth} '${String(y).slice(2)}` : shortMonth,
      fullLabel,
      paid: 0,
      pending: 0,
      total: 0,
      cumulative: 0,
      hours: 0,
      shifts: 0,
      incentive: 0,
      isCurrent: key === currentKey,
    });
  }

  for (const s of shifts) {
    const key = s.date.slice(0, 7);
    const b = bucketMap.get(key);
    if (!b) continue;
    const t = shiftTotal(s);
    b.total = round2(b.total + t);
    if (s.status === 'paid') {
      b.paid = round2(b.paid + t);
    } else {
      b.pending = round2(b.pending + t);
    }
    b.hours = round2(b.hours + s.hours);
    b.shifts += 1;
    b.incentive = round2(b.incentive + (s.incentive || 0));
  }

  let running = 0;
  return monthKeys.map((k) => {
    const b = bucketMap.get(k)!;
    running = round2(running + b.total);
    b.cumulative = running;
    return b;
  });
}

export function buildClinicSummaries(shifts: LocumShift[]): ClinicSummary[] {
  const map = new Map<string, ClinicSummary & { rateSum: number }>();

  for (const s of shifts) {
    const key = s.facility.trim().toLowerCase();
    const existing = map.get(key);
    const base = shiftBase(s);
    const inc = s.incentive || 0;
    const t = round2(base + inc);
    if (!existing) {
      map.set(key, {
        facility: s.facility.trim(),
        shiftCount: 1,
        totalHours: round2(s.hours),
        totalBase: base,
        totalIncentive: inc,
        totalEarned: t,
        totalPaid: s.status === 'paid' ? t : 0,
        totalPending: s.status === 'pend' ? t : 0,
        avgRate: s.rate,
        effectiveRate: s.hours > 0 ? round2(t / s.hours) : 0,
        lastShiftDate: s.date,
        rateSum: s.rate,
      });
    } else {
      existing.shiftCount += 1;
      existing.totalHours = round2(existing.totalHours + s.hours);
      existing.totalBase = round2(existing.totalBase + base);
      existing.totalIncentive = round2(existing.totalIncentive + inc);
      existing.totalEarned = round2(existing.totalEarned + t);
      if (s.status === 'paid') {
        existing.totalPaid = round2(existing.totalPaid + t);
      } else {
        existing.totalPending = round2(existing.totalPending + t);
      }
      existing.rateSum += s.rate;
      existing.avgRate = round2(existing.rateSum / existing.shiftCount);
      existing.effectiveRate = existing.totalHours > 0 ? round2(existing.totalEarned / existing.totalHours) : 0;
      if (s.date > existing.lastShiftDate) {
        existing.lastShiftDate = s.date;
      }
    }
  }

  return Array.from(map.values())
    .map(({ rateSum: _ignore, ...rest }) => rest)
    .sort((a, b) => b.totalEarned - a.totalEarned);
}

export function getClinicSuggestions(shifts: LocumShift[]): { facility: string; lastRate: number; department?: string }[] {
  const sorted = [...shifts].sort((a, b) => b.date.localeCompare(a.date));
  const seen = new Set<string>();
  const out: { facility: string; lastRate: number; department?: string }[] = [];
  for (const s of sorted) {
    const key = s.facility.trim().toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push({ facility: s.facility.trim(), lastRate: s.rate, department: s.department });
    }
  }
  return out;
}

export function shiftFingerprint(s: Pick<LocumShift, 'facility' | 'date' | 'hours' | 'rate'>): string {
  return `${s.facility.trim().toLowerCase()}|${s.date}|${Number(s.hours)}|${round2(Number(s.rate))}`;
}
