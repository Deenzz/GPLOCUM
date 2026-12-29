import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChartRange, CurrencyCode, LocumShift } from '../types/locum';
import {
  buildClinicSummaries,
  buildMonthlyBuckets,
  computeSummary,
  formatCompactMoney,
  formatHours,
  formatMoney,
  formatShortDate,
} from '../lib/calculations';
import { EarningsChart } from './EarningsChart';

interface AnalyticsViewProps {
  shifts: LocumShift[];
  cur: CurrencyCode;
  range: ChartRange;
  onRangeChange: (range: ChartRange) => void;
  isDark: boolean;
  onExportClinicPdf: (facility: string) => void;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  shifts,
  cur,
  range,
  onRangeChange,
  isDark,
  onExportClinicPdf,
}) => {
  const summary = useMemo(() => computeSummary(shifts), [shifts]);
  const clinics = useMemo(() => buildClinicSummaries(shifts), [shifts]);
  const allBuckets = useMemo(() => buildMonthlyBuckets(shifts, 'all'), [shifts]);

  const bestMonth = useMemo(() => {
    const active = allBuckets.filter((b) => b.total > 0);
    if (!active.length) return null;
    return active.reduce((best, b) => (b.total > best.total ? b : best), active[0]);
  }, [allBuckets]);

  const topClinicsChart = useMemo(() => clinics.slice(0, 8), [clinics]);

  const axisColor = isDark ? '#8b95a7' : '#667085';
  const gridColor = isDark ? '#1e2636' : '#eaecf0';
  const paidColor = isDark ? '#34d399' : '#059669';
  const pendColor = isDark ? '#fbbf24' : '#d97706';

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl bg-white dark:bg-[#141923] border border-[#e4e7ec] dark:border-[#252d3d] p-5">
          <div className="text-xs font-medium text-[#667085] dark:text-[#9aa5b8]">
            Effective hourly rate
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#141923] dark:text-[#eef2f6]">
            {formatMoney(summary.effectiveHourlyRate, cur)}
          </div>
          <div className="mt-1 text-xs text-[#667085] dark:text-[#8b95a7]">
            Includes procedure incentives
          </div>
        </div>

        <div className="rounded-xl bg-white dark:bg-[#141923] border border-[#e4e7ec] dark:border-[#252d3d] p-5">
          <div className="text-xs font-medium text-[#667085] dark:text-[#9aa5b8]">
            Collection rate
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            {summary.collectionRate}%
          </div>
          <div className="mt-1 text-xs text-[#667085] dark:text-[#8b95a7]">
            {summary.paidCount} paid · {summary.pendingCount} awaiting
          </div>
        </div>

        <div className="rounded-xl bg-white dark:bg-[#141923] border border-[#e4e7ec] dark:border-[#252d3d] p-5">
          <div className="text-xs font-medium text-[#667085] dark:text-[#9aa5b8]">
            Total incentives
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#0f766e] dark:text-[#2dd4bf]">
            {formatMoney(summary.totalIncentive, cur)}
          </div>
          <div className="mt-1 text-xs text-[#667085] dark:text-[#8b95a7]">
            Average {formatMoney(summary.avgShiftEarnings, cur)} per shift
          </div>
        </div>

        <div className="rounded-xl bg-white dark:bg-[#141923] border border-[#e4e7ec] dark:border-[#252d3d] p-5">
          <div className="text-xs font-medium text-[#667085] dark:text-[#9aa5b8]">
            Highest month
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#141923] dark:text-[#eef2f6]">
            {bestMonth ? formatMoney(bestMonth.total, cur) : formatMoney(0, cur)}
          </div>
          <div className="mt-1 text-xs text-[#667085] dark:text-[#8b95a7]">
            {bestMonth ? `${bestMonth.fullLabel} · ${formatHours(bestMonth.hours)}` : 'No shifts yet'}
          </div>
        </div>
      </div>

      <EarningsChart
        shifts={shifts}
        cur={cur}
        range={range}
        onRangeChange={onRangeChange}
        isDark={isDark}
        height={320}
        title="Monthly and cumulative earnings trend"
      />

      <div className="rounded-xl bg-white dark:bg-[#141923] border border-[#e4e7ec] dark:border-[#252d3d] overflow-hidden">
        <div className="p-5 border-b border-[#e4e7ec] dark:border-[#252d3d]">
          <h2 className="text-[15px] font-semibold text-[#141923] dark:text-[#eef2f6]">
            Earnings by clinic / hospital
          </h2>
          <p className="text-xs text-[#667085] dark:text-[#9aa5b8] mt-0.5">
            Compare pay rates, hours, and outstanding balances across every facility you cover.
          </p>
        </div>

        {clinics.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#667085] dark:text-[#9aa5b8]">
            Add or import shifts to see your per-clinic earnings breakdown.
          </div>
        ) : (
          <>
            <div className="p-5 border-b border-[#e4e7ec] dark:border-[#252d3d]">
              <div style={{ width: '100%', height: Math.max(180, topClinicsChart.length * 42) }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={topClinicsChart}
                    layout="vertical"
                    margin={{ top: 0, right: 16, left: 8, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal={false} />
                    <XAxis
                      type="number"
                      tick={{ fill: axisColor, fontSize: 11 }}
                      axisLine={{ stroke: gridColor }}
                      tickLine={false}
                      tickFormatter={(v) => formatCompactMoney(Number(v), cur)}
                    />
                    <YAxis
                      type="category"
                      dataKey="facility"
                      width={140}
                      tick={{ fill: isDark ? '#cbd5e1' : '#344054', fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      formatter={(val, name) => [
                        formatMoney(Number(val), cur),
                        name === 'totalPaid' ? 'Received' : 'Awaiting',
                      ]}
                      contentStyle={{
                        backgroundColor: isDark ? '#141923' : '#ffffff',
                        borderColor: isDark ? '#2a3344' : '#e4e7ec',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="totalPaid" stackId="c" fill={paidColor} barSize={20} />
                    <Bar dataKey="totalPending" stackId="c" fill={pendColor} radius={[0, 4, 4, 0]} barSize={20} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#e4e7ec] dark:border-[#252d3d] bg-[#f9fafb] dark:bg-[#0d1117]/60 text-[11px] font-semibold text-[#667085] dark:text-[#8b95a7]">
                    <th className="pl-5 pr-3 py-3">Clinic / hospital</th>
                    <th className="px-3 py-3 text-right">Shifts</th>
                    <th className="px-3 py-3 text-right">Hours</th>
                    <th className="px-3 py-3 text-right">Effective rate</th>
                    <th className="px-3 py-3 text-right">Received</th>
                    <th className="px-3 py-3 text-right">Still owed</th>
                    <th className="px-3 py-3 text-right">Total</th>
                    <th className="pr-5 pl-3 py-3 text-right">Invoice</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eaecf0] dark:divide-[#1e2636] text-sm">
                  {clinics.map((c) => (
                    <tr key={c.facility} className="hover:bg-[#f9fafb] dark:hover:bg-[#19202e]">
                      <td className="pl-5 pr-3 py-3">
                        <div className="font-medium text-[#141923] dark:text-[#eef2f6]">
                          {c.facility}
                        </div>
                        <div className="text-xs text-[#667085] dark:text-[#8b95a7]">
                          Last shift {formatShortDate(c.lastShiftDate)}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-[#475467] dark:text-[#cbd5e1]">
                        {c.shiftCount}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-[#475467] dark:text-[#cbd5e1]">
                        {formatHours(c.totalHours)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-[#475467] dark:text-[#cbd5e1]">
                        {formatMoney(c.effectiveRate, cur)}/h
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                        {formatMoney(c.totalPaid, cur)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-amber-800 dark:text-amber-400">
                        {c.totalPending > 0 ? formatMoney(c.totalPending, cur) : '—'}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums font-semibold text-[#141923] dark:text-[#eef2f6]">
                        {formatMoney(c.totalEarned, cur)}
                      </td>
                      <td className="pr-5 pl-3 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => onExportClinicPdf(c.facility)}
                          className="text-xs font-medium text-[#0f766e] dark:text-[#2dd4bf] hover:underline whitespace-nowrap"
                        >
                          Export PDF
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
