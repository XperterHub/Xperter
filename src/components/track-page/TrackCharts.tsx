import { useEffect, useRef, useState } from "react";
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatCurrency, formatPercent } from "@/lib/track-tracker";

export interface CategorySpendChartDatum {
  name: string;
  fullName: string;
  spent: number;
  transactionCount?: number;
  share?: number;
}

export interface DailySpendChartDatum {
  day: string;
  date: string;
  spent: number;
  balanceLeft: number;
  invested: number;
}

export interface PaymentMethodChartDatum {
  method: string;
  spent: number;
  share: number;
  transactionCount: number;
}

function getResponsiveChartHeight(width: number): number {
  if (width > 0 && width < 520) return 240;
  if (width > 0 && width < 760) return 280;
  return 320;
}

function getSafeInitialChartWidth(): number {
  if (typeof window !== "undefined" && window.innerWidth > 0) {
    return Math.max(260, Math.min(760, window.innerWidth - 64));
  }
  return 340;
}

function useChartContainerWidth(watchKey: string | number) {
  const [mounted, setMounted] = useState(false);
  const [width, setWidth] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
    const el = containerRef.current;
    if (!el) return;
    const syncWidth = () => {
      if (el.clientWidth > 0) {
        setWidth(el.clientWidth);
      }
    };
    syncWidth();
    window.addEventListener("resize", syncWidth);
    window.addEventListener("orientationchange", syncWidth);
    let ro: ResizeObserver | undefined;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(syncWidth);
      ro.observe(el);
    }
    return () => {
      window.removeEventListener("resize", syncWidth);
      window.removeEventListener("orientationchange", syncWidth);
      ro?.disconnect();
    };
  }, [watchKey]);

  const resolvedWidth = width > 0 ? width : getSafeInitialChartWidth();
  const chartHeight = getResponsiveChartHeight(resolvedWidth);
  return { containerRef, mounted, width, resolvedWidth, chartHeight };
}

export function DailySpendChart({
  data,
  currencySymbol,
  watchKey = "daily",
}: {
  data: DailySpendChartDatum[];
  currencySymbol: string;
  watchKey?: string;
}) {
  const { containerRef, mounted, width, resolvedWidth, chartHeight } = useChartContainerWidth(watchKey);
  const compact = resolvedWidth < 480;

  const chartElement = (
    <ComposedChart
      width={resolvedWidth}
      height={chartHeight}
      data={data}
      margin={{ top: 14, right: compact ? 8 : 16, left: compact ? -6 : 4, bottom: 4 }}
    >
      <defs>
        <linearGradient id="trackBalanceFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--color-chart-2)" stopOpacity={0.28} />
          <stop offset="100%" stopColor="var(--color-chart-2)" stopOpacity={0.0} />
        </linearGradient>
        <linearGradient id="trackDailySpendBar" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--color-chart-1)" stopOpacity={0.95} />
          <stop offset="100%" stopColor="var(--color-chart-1)" stopOpacity={0.55} />
        </linearGradient>
      </defs>
      <CartesianGrid
        strokeDasharray="3 3"
        stroke="currentColor"
        strokeOpacity={0.09}
        vertical={false}
      />
      <XAxis
        dataKey="day"
        tick={{ fontSize: compact ? 10 : 11, fill: "currentColor", opacity: 0.72 }}
        axisLine={false}
        tickLine={false}
      />
      <YAxis
        tick={{ fontSize: compact ? 10 : 11, fill: "currentColor", opacity: 0.72 }}
        axisLine={false}
        tickLine={false}
        width={compact ? 44 : 60}
        tickFormatter={(v) => `${currencySymbol}${v}`}
      />
      <Tooltip
        cursor={{ fill: "currentColor", fillOpacity: 0.05 }}
        content={({ active, payload }) => {
          if (!active || !payload?.length) return null;
          const item = payload[0]?.payload as DailySpendChartDatum;
          return (
            <div className="glass rounded-2xl border border-glass-edge px-3.5 py-2.5 text-xs text-foreground shadow-xl">
              <p className="font-semibold tabular-nums">{item.date}</p>
              <p className="mt-1 tabular-nums">
                Spent: <strong>{formatCurrency(item.spent, currencySymbol)}</strong>
              </p>
              {item.invested > 0 && (
                <p className="tabular-nums text-emerald-700 dark:text-emerald-300">
                  Invested: {formatCurrency(item.invested, currencySymbol)}
                </p>
              )}
              <p className="tabular-nums text-muted-foreground">
                Remaining Balance: {formatCurrency(item.balanceLeft, currencySymbol)}
              </p>
            </div>
          );
        }}
      />
      <Area
        type="monotone"
        dataKey="balanceLeft"
        fill="url(#trackBalanceFill)"
        stroke="none"
        isAnimationActive={false}
      />
      <Bar
        dataKey="spent"
        fill="url(#trackDailySpendBar)"
        radius={[8, 8, 2, 2]}
        maxBarSize={22}
        isAnimationActive={false}
      />
      <Line
        type="monotone"
        dataKey="balanceLeft"
        stroke="var(--color-chart-2)"
        strokeWidth={2.25}
        dot={false}
        activeDot={{ r: 4, strokeWidth: 0 }}
        isAnimationActive={false}
      />
    </ComposedChart>
  );

  return (
    <div ref={containerRef} className="h-[240px] w-full sm:h-[280px] lg:h-[320px]">
      {mounted &&
        (width > 0 ? (
          chartElement
        ) : (
          <ResponsiveContainer
            width="100%"
            height={chartHeight}
            initialDimension={{ width: resolvedWidth, height: chartHeight }}
          >
            {chartElement}
          </ResponsiveContainer>
        ))}
    </div>
  );
}

export function CategorySpendChart({
  data,
  currencySymbol,
  watchKey,
}: {
  data: CategorySpendChartDatum[];
  currencySymbol: string;
  watchKey: string;
}) {
  const { containerRef, mounted, width, resolvedWidth, chartHeight } = useChartContainerWidth(watchKey);
  const compact = resolvedWidth < 480;

  const chartElement = (
    <BarChart
      width={resolvedWidth}
      height={chartHeight}
      data={data}
      margin={{ top: 14, right: compact ? 8 : 16, left: compact ? -6 : 4, bottom: 8 }}
    >
      <defs>
        <linearGradient id="trackCategoryBarGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--color-chart-2)" stopOpacity={0.95} />
          <stop offset="100%" stopColor="var(--color-chart-2)" stopOpacity={0.5} />
        </linearGradient>
      </defs>
      <CartesianGrid
        strokeDasharray="3 3"
        stroke="currentColor"
        strokeOpacity={0.09}
        vertical={false}
      />
      <XAxis
        dataKey="name"
        interval={compact && data.length > 5 ? "preserveStartEnd" : 0}
        tick={{ fontSize: compact ? 10 : 11, fill: "currentColor", opacity: 0.78 }}
        axisLine={false}
        tickLine={false}
      />
      <YAxis
        tick={{ fontSize: compact ? 10 : 11, fill: "currentColor", opacity: 0.72 }}
        axisLine={false}
        tickLine={false}
        width={compact ? 44 : 60}
        tickFormatter={(v) => `${currencySymbol}${v}`}
      />
      <Tooltip
        cursor={{ fill: "currentColor", fillOpacity: 0.05 }}
        content={({ active, payload }) => {
          if (!active || !payload?.length) return null;
          const item = payload[0]?.payload as CategorySpendChartDatum;
          return (
            <div className="glass rounded-2xl border border-glass-edge px-3.5 py-2.5 text-xs text-foreground shadow-xl">
              <p className="font-semibold">{item.fullName}</p>
              <p className="mt-1 tabular-nums">
                Spent:{" "}
                <span className="font-semibold">{formatCurrency(item.spent, currencySymbol)}</span>
              </p>
              {typeof item.share === "number" && (
                <p className="tabular-nums text-muted-foreground">
                  Share: {formatPercent(item.share, 1)}
                  {typeof item.transactionCount === "number"
                    ? ` · ${item.transactionCount} txn${item.transactionCount === 1 ? "" : "s"}`
                    : ""}
                </p>
              )}
            </div>
          );
        }}
      />
      <Bar
        dataKey="spent"
        fill="url(#trackCategoryBarGrad)"
        radius={[12, 12, 4, 4]}
        maxBarSize={54}
        isAnimationActive={false}
      />
    </BarChart>
  );

  return (
    <div ref={containerRef} className="h-[240px] w-full sm:h-[280px] lg:h-[320px]">
      {mounted &&
        (width > 0 ? (
          chartElement
        ) : (
          <ResponsiveContainer
            width="100%"
            height={chartHeight}
            initialDimension={{ width: resolvedWidth, height: chartHeight }}
          >
            {chartElement}
          </ResponsiveContainer>
        ))}
    </div>
  );
}

const PAYMENT_PALETTE = [
  "var(--color-chart-1)",
  "var(--color-chart-2)",
  "var(--color-chart-3)",
  "var(--color-chart-4)",
  "var(--color-chart-5)",
  "var(--color-primary)",
];

export function PaymentMethodsChart({
  data,
  currencySymbol,
  watchKey = "payment",
}: {
  data: PaymentMethodChartDatum[];
  currencySymbol: string;
  watchKey?: string;
}) {
  const { containerRef, mounted, width, resolvedWidth, chartHeight } = useChartContainerWidth(watchKey);
  const compact = resolvedWidth < 480;

  const chartElement = (
    <BarChart
      width={resolvedWidth}
      height={chartHeight}
      data={data}
      margin={{ top: 14, right: compact ? 8 : 16, left: compact ? -6 : 4, bottom: 8 }}
    >
      <CartesianGrid
        strokeDasharray="3 3"
        stroke="currentColor"
        strokeOpacity={0.09}
        vertical={false}
      />
      <XAxis
        dataKey="method"
        interval={compact && data.length > 4 ? "preserveStartEnd" : 0}
        tick={{ fontSize: compact ? 10 : 11, fill: "currentColor", opacity: 0.78 }}
        axisLine={false}
        tickLine={false}
      />
      <YAxis
        tick={{ fontSize: compact ? 10 : 11, fill: "currentColor", opacity: 0.72 }}
        axisLine={false}
        tickLine={false}
        width={compact ? 44 : 60}
        tickFormatter={(v) => `${currencySymbol}${v}`}
      />
      <Tooltip
        cursor={{ fill: "currentColor", fillOpacity: 0.05 }}
        content={({ active, payload }) => {
          if (!active || !payload?.length) return null;
          const item = payload[0]?.payload as PaymentMethodChartDatum;
          return (
            <div className="glass rounded-2xl border border-glass-edge px-3.5 py-2.5 text-xs text-foreground shadow-xl">
              <p className="font-semibold">{item.method}</p>
              <p className="mt-1 tabular-nums">
                Spent:{" "}
                <span className="font-semibold">{formatCurrency(item.spent, currencySymbol)}</span>
              </p>
              <p className="tabular-nums text-muted-foreground">
                {formatPercent(item.share, 1)} · {item.transactionCount} transaction
                {item.transactionCount === 1 ? "" : "s"}
              </p>
            </div>
          );
        }}
      />
      <Bar dataKey="spent" radius={[12, 12, 4, 4]} maxBarSize={56} isAnimationActive={false}>
        {data.map((entry, idx) => (
          <Cell
            key={entry.method}
            fill={PAYMENT_PALETTE[idx % PAYMENT_PALETTE.length] ?? "var(--color-chart-1)"}
            fillOpacity={0.9}
          />
        ))}
      </Bar>
    </BarChart>
  );

  return (
    <div ref={containerRef} className="h-[240px] w-full sm:h-[280px] lg:h-[320px]">
      {mounted &&
        (width > 0 ? (
          chartElement
        ) : (
          <ResponsiveContainer
            width="100%"
            height={chartHeight}
            initialDimension={{ width: resolvedWidth, height: chartHeight }}
          >
            {chartElement}
          </ResponsiveContainer>
        ))}
    </div>
  );
}
