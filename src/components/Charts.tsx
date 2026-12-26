import React from 'react';

export interface CategorySlice {
  label: string;
  value: number;
  color: string;
}

export const CategoryPieChart: React.FC<{ slices: CategorySlice[]; emptyLabel: string }> = ({
  slices,
  emptyLabel,
}) => {
  const total = slices.reduce((sum, s) => sum + s.value, 0);

  if (total <= 0) {
    return (
      <div className="flex h-48 items-center justify-center text-sm text-slate-400">
        {emptyLabel}
      </div>
    );
  }

  let cumulative = 0;
  const radius = 64;
  const circumference = 2 * Math.PI * radius;

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row">
      <div className="relative h-44 w-44 shrink-0">
        <svg viewBox="0 0 180 180" className="h-full w-full -rotate-90">
          {slices.map((slice, idx) => {
            if (slice.value <= 0) return null;
            const fraction = slice.value / total;
            const dash = fraction * circumference;
            const offset = -cumulative * circumference;
            cumulative += fraction;
            return (
              <circle
                key={idx}
                cx="90"
                cy="90"
                r={radius}
                fill="transparent"
                stroke={slice.color}
                strokeWidth="26"
                strokeDasharray={`${dash} ${circumference}`}
                strokeDashoffset={offset}
              />
            );
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[11px] font-medium text-slate-500">Total</span>
          <span className="font-mono-tabular text-sm font-bold text-slate-900">
            ₹{Math.round(total).toLocaleString('en-IN')}
          </span>
        </div>
      </div>

      <div className="w-full flex-1 space-y-2.5">
        {slices.map((s, idx) => {
          const pct = total > 0 ? Math.round((s.value / total) * 100) : 0;
          return (
            <div key={idx} className="flex items-center justify-between gap-3 border-b border-slate-100 pb-2 last:border-none last:pb-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="h-3 w-3 shrink-0 rounded-sm"
                  style={{ backgroundColor: s.color }}
                />
                <span className="truncate text-sm font-medium text-slate-700">{s.label}</span>
              </div>
              <div className="text-right font-mono-tabular shrink-0">
                <span className="text-sm font-bold text-slate-900">
                  ₹{Math.round(s.value).toLocaleString('en-IN')}
                </span>
                <span className="ml-1.5 text-xs text-slate-500">{pct}%</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export interface VehicleFuelBar {
  vehicleNumber: string;
  amount: number;
  litres: number;
}

export const VehicleFuelBarChart: React.FC<{ bars: VehicleFuelBar[]; emptyLabel: string }> = ({
  bars,
  emptyLabel,
}) => {
  if (!bars.length) {
    return (
      <div className="flex h-48 items-center justify-center text-sm text-slate-400">
        {emptyLabel}
      </div>
    );
  }

  const maxAmount = Math.max(...bars.map((b) => b.amount), 1);

  return (
    <div className="space-y-3">
      {bars.map((bar) => {
        const widthPct = Math.max(6, Math.round((bar.amount / maxAmount) * 100));
        return (
          <div key={bar.vehicleNumber} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono-tabular font-semibold text-slate-800">
                {bar.vehicleNumber}
              </span>
              <span className="font-mono-tabular text-slate-600">
                ₹{Math.round(bar.amount).toLocaleString('en-IN')} · {bar.litres.toFixed(1)} L
              </span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-md bg-slate-100">
              <div
                className="h-full rounded-md bg-blue-700 transition-all duration-300"
                style={{ width: `${widthPct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};
