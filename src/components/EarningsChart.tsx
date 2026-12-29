import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3 } from 'lucide-react';
import { ChartRange, CurrencyCode, LocumShift, MonthlyBucket } from '../types/locum';
import {
  buildMonthlyBuckets,
  formatCompactMoney,
  formatHours,
  formatMoney,
  getAvailableYears,
} from '../lib/calculations';

type ChartMode = 'monthly' | 'cumulative' | 'hours';

interface EarningsChartProps {
  shifts: LocumShift[];
  cur: CurrencyCode;
  range: ChartRange;
  onRangeChange: (range: ChartRange) => void;
  isDark: boolean;
  height?: number;
  title?: string;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: MonthlyBucket }>;
  cur: CurrencyCode;
  mode: ChartMode;
}

const ChartTooltip: React.FC<CustomTooltipProps> = ({ active, payload, cur, mode }) => {
  if (!active || !payload || payload.length === 0) return null;
  const b = payload[0].payload;
  return (
    <div className="rounded-lg border border-[#e4e7ec] dark:border-[#2a3344] bg-white dark:bg-[#141923] px-3.5 py-2.5 shadow-lg text-xs">
      <div className="font-semibold text-[#141923] dark:text-[#eef2f6] mb-1.5">
        {b.fullLabel}
      </div>
      {mode === 'hours' ? (
        <div className="space-y-1 font-mono tabular-nums">
          <div className="flex items-center justify-between gap-4">
            <span className="font-sans text-[#667085] dark:text-[#9aa5b8]">Hours</span>
            <span className="font-medium text-[#0f766e] dark:text-[#2dd4bf]">{formatHours(b.hours)}</span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="font-sans text-[#667085] dark:text-[#9aa5b8]">Shifts</span>
            <span className="text-[#141923] dark:text-[#eef2f6]">{b.shifts}</span>
          </div>
          <div className="flex items-center justify-between gap-4 pt-1 border-t border-[#e4e7ec] dark:border-[#252d3d]">
            <span className="font-sans text-[#667085] dark:text-[#9aa5b8]">Earnings</span>
            <span className="font-medium text-[#141923] dark:text-[#eef2f6]">{formatMoney(b.total, cur)}</span>
          </div>
        </div>
      ) : (
        <div className="space-y-1 font-mono tabular-nums">
          <div className="flex items-center justify-between gap-4">
            <span className="font-sans text-emerald-700 dark:text-emerald-400">Received</span>
            <span className="text-[#141923] dark:text-[#eef2f6]">{formatMoney(b.paid, cur)}</span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="font-sans text-amber-700 dark:text-amber-400">Awaiting</span>
            <span className="text-[#141923] dark:text-[#eef2f6]">{formatMoney(b.pending, cur)}</span>
          </div>
          <div className="flex items-center justify-between gap-4 pt-1 border-t border-[#e4e7ec] dark:border-[#252d3d]">
            <span className="font-sans font-medium text-[#475467] dark:text-[#cbd5e1]">
              {mode === 'cumulative' ? 'Cumulative' : 'Month total'}
            </span>
            <span className="font-semibold text-[#141923] dark:text-[#eef2f6]">
              {formatMoney(mode === 'cumulative' ? b.cumulative : b.total, cur)}
            </span>
          </div>
          {b.shifts > 0 && (
            <div className="text-[11px] font-sans text-[#667085] dark:text-[#8b95a7] pt-0.5">
              {b.shifts} shift{b.shifts === 1 ? '' : 's'} · {formatHours(b.hours)}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const EarningsChart: React.FC<EarningsChartProps> = ({
  shifts,
  cur,
  range,
  onRangeChange,
  isDark,
  height = 260,
  title = 'Earnings over time',
}) => {
  const [mode, setMode] = useState<ChartMode>('monthly');

  const years = useMemo(() => getAvailableYears(shifts), [shifts]);
  const buckets = useMemo(() => buildMonthlyBuckets(shifts, range), [shifts, range]);
  const rangeTotal = useMemo(
    () => buckets.reduce((acc, b) => acc + b.total, 0),
    [buckets]
  );
  const rangeHours = useMemo(
    () => buckets.reduce((acc, b) => acc + b.hours, 0),
    [buckets]
  );
  const hasData = buckets.some((b) => b.total > 0 || b.hours > 0);

  const axisColor = isDark ? '#8b95a7' : '#667085';
  const gridColor = isDark ? '#1e2636' : '#eaecf0';
  const paidColor = isDark ? '#34d399' : '#059669';
  const pendColor = isDark ? '#fbbf24' : '#d97706';
  const accentColor = isDark ? '#2dd4bf' : '#0f766e';

  return (
    <div className="rounded-xl bg-white dark:bg-[#141923] border border-[#e4e7ec] dark:border-[#252d3d] p-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
        <div>
          <h2 className="text-[15px] font-semibold text-[#141923] dark:text-[#eef2f6]">
            {title}
          </h2>
          <p className="text-xs text-[#667085] dark:text-[#9aa5b8] mt-0.5 font-mono tabular-nums">
            {mode === 'hours'
              ? `${formatHours(rangeHours)} logged in selected period`
              : `${formatMoney(rangeTotal, cur)} · ${formatHours(rangeHours)} in period`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex items-center p-0.5 rounded-lg bg-[#f2f4f7] dark:bg-[#0d1117] border border-[#e4e7ec] dark:border-[#252d3d]"
            role="group"
            aria-label="Chart view"
          >
            {(
              [
                { id: 'monthly', label: 'Monthly' },
                { id: 'cumulative', label: 'Cumulative' },
                { id: 'hours', label: 'Hours' },
              ] as { id: ChartMode; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setMode(opt.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  mode === opt.id
                    ? 'bg-white dark:bg-[#1e2636] text-[#141923] dark:text-white shadow-xs'
                    : 'text-[#667085] dark:text-[#9aa5b8] hover:text-[#141923] dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <select
            value={range}
            onChange={(e) => onRangeChange(e.target.value)}
            aria-label="Chart date range"
            className="h-8 px-2.5 text-xs font-medium rounded-lg border border-[#d0d5dd] dark:border-[#2e3748] bg-white dark:bg-[#141923] text-[#344054] dark:text-[#d0d7e3] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/30"
          >
            <option value="6">Last 6 months</option>
            <option value="12">Last 12 months</option>
            <option value="all">All time</option>
            {years.map((y) => (
              <option key={y} value={y}>
                Year {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      {!hasData ? (
        <div
          className="flex flex-col items-center justify-center text-center rounded-lg bg-[#f9fafb] dark:bg-[#0d1117]/60 border border-dashed border-[#e4e7ec] dark:border-[#252d3d]"
          style={{ height }}
        >
          <BarChart3 className="h-7 w-7 text-[#98a2b3] dark:text-[#4b5563] mb-2" />
          <p className="text-sm font-medium text-[#344054] dark:text-[#cbd5e1]">
            No earnings recorded in this period
          </p>
          <p className="text-xs text-[#667085] dark:text-[#8b95a7] mt-1 max-w-xs">
            Add a locum shift or import an Excel/CSV ledger to visualize monthly and cumulative income.
          </p>
        </div>
      ) : (
        <>
          <div style={{ width: '100%', height }}>
            <ResponsiveContainer width="100%" height="100%">
              {mode === 'cumulative' ? (
                <AreaChart data={buckets} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="locumCumGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={accentColor} stopOpacity={0.28} />
                      <stop offset="100%" stopColor={accentColor} stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: axisColor, fontSize: 11 }}
                    axisLine={{ stroke: gridColor }}
                    tickLine={false}
                    interval={buckets.length > 14 ? Math.ceil(buckets.length / 10) : 0}
                  />
                  <YAxis
                    tick={{ fill: axisColor, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={58}
                    tickFormatter={(v) => formatCompactMoney(Number(v), cur)}
                  />
                  <Tooltip content={<ChartTooltip cur={cur} mode={mode} />} />
                  <Area
                    type="monotone"
                    dataKey="cumulative"
                    stroke={accentColor}
                    strokeWidth={2.25}
                    fill="url(#locumCumGrad)"
                    activeDot={{ r: 5, fill: accentColor }}
                  />
                </AreaChart>
              ) : mode === 'hours' ? (
                <BarChart data={buckets} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: axisColor, fontSize: 11 }}
                    axisLine={{ stroke: gridColor }}
                    tickLine={false}
                    interval={buckets.length > 14 ? Math.ceil(buckets.length / 10) : 0}
                  />
                  <YAxis
                    tick={{ fill: axisColor, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={42}
                    tickFormatter={(v) => `${v}h`}
                  />
                  <Tooltip
                    content={<ChartTooltip cur={cur} mode={mode} />}
                    cursor={{ fill: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.04)' }}
                  />
                  <Bar
                    dataKey="hours"
                    fill={accentColor}
                    radius={[5, 5, 0, 0]}
                    maxBarSize={38}
                  />
                </BarChart>
              ) : (
                <BarChart data={buckets} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: axisColor, fontSize: 11 }}
                    axisLine={{ stroke: gridColor }}
                    tickLine={false}
                    interval={buckets.length > 14 ? Math.ceil(buckets.length / 10) : 0}
                  />
                  <YAxis
                    tick={{ fill: axisColor, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={58}
                    tickFormatter={(v) => formatCompactMoney(Number(v), cur)}
                  />
                  <Tooltip
                    content={<ChartTooltip cur={cur} mode={mode} />}
                    cursor={{ fill: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.04)' }}
                  />
                  <Bar
                    dataKey="paid"
                    stackId="a"
                    fill={paidColor}
                    radius={[0, 0, 0, 0]}
                    maxBarSize={38}
                  />
                  <Bar
                    dataKey="pending"
                    stackId="a"
                    fill={pendColor}
                    radius={[5, 5, 0, 0]}
                    maxBarSize={38}
                  />
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>

          {mode === 'monthly' && (
            <div className="mt-3 flex items-center justify-end gap-5 text-xs text-[#667085] dark:text-[#9aa5b8]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#059669] dark:bg-[#34d399]" />
                Received
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#d97706] dark:bg-[#fbbf24]" />
                Awaiting payment
              </span>
            </div>
          )}
        </>
      )}
    </div>
  );
};
