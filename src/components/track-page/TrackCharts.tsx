import { useEffect, useRef, useState } from "react";
import {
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
import { formatCurrency } from "@/lib/track-tracker";

export interface CategorySpendChartDatum {
  name: string;
  fullName: string;
  spent: number;
  budget: number;
  status: string;
}

export interface DailySpendChartDatum {
  day: string;
  date: string;
  spent: number;
  balanceLeft: number;
  invested: number;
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
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(syncWidth);
      ro.observe(el);
      return () => ro.disconnect();
    }
    return undefined;
  }, [watchKey]);

  return { containerRef, mounted, width };
}

export function CategorySpendChart({
  data,
  hasAnyBudgets,
  currencySymbol,
  watchKey,
}: {
  data: CategorySpendChartDatum[];
  hasAnyBudgets: boolean;
  currencySymbol: string;
  watchKey: string;
}) {
  const { containerRef, mounted, width } = useChartContainerWidth(watchKey);

  const chartElement = (
    <BarChart
      width={width > 0 ? width : 520}
      height={220}
      data={data}
      margin={{ top: 8, right: 10, left: 0, bottom: 4 }}
    >
      <CartesianGrid
        strokeDasharray="3 3"
        stroke="currentColor"
        strokeOpacity={0.1}
        vertical={false}
      />
      <XAxis
        dataKey="name"
        interval={0}
        tick={{ fontSize: 10, fill: "currentColor", opacity: 0.78 }}
        axisLine={false}
        tickLine={false}
      />
      <YAxis
        tick={{ fontSize: 11, fill: "currentColor", opacity: 0.72 }}
        axisLine={false}
        tickLine={false}
        width={52}
        tickFormatter={(v) => `${currencySymbol}${v}`}
      />
      <Tooltip
        cursor={{ fill: "currentColor", fillOpacity: 0.06 }}
        content={({ active, payload }) => {
          if (!active || !payload?.length) return null;
          const item = payload[0]?.payload as CategorySpendChartDatum;
          return (
            <div className="glass rounded-2xl border border-glass-edge px-3 py-2 text-xs text-foreground shadow-xl">
              <p className="font-semibold">{item.fullName}</p>
              <p className="mt-1 tabular-nums">
                Spent: <span className="font-semibold">{formatCurrency(item.spent, currencySymbol)}</span>
              </p>
              {item.budget > 0 && (
                <p className="tabular-nums text-muted-foreground">
                  Budget: {formatCurrency(item.budget, currencySymbol)}
                </p>
              )}
              <p className="mt-0.5 text-[10px] text-muted-foreground">{item.status}</p>
            </div>
          );
        }}
      />
      {hasAnyBudgets && (
        <Bar
          dataKey="budget"
          fill="currentColor"
          fillOpacity={0.14}
          radius={[8, 8, 3, 3]}
          maxBarSize={24}
          isAnimationActive={false}
        />
      )}
      <Bar
        dataKey="spent"
        radius={[10, 10, 4, 4]}
        maxBarSize={hasAnyBudgets ? 26 : 44}
        isAnimationActive={false}
      >
        {data.map((entry) => (
          <Cell
            key={entry.fullName}
            fill={
              entry.status === "Over budget"
                ? "var(--color-destructive)"
                : entry.status === "Warning"
                  ? "var(--color-chart-4)"
                  : "var(--color-chart-2)"
            }
          />
        ))}
      </Bar>
    </BarChart>
  );

  return (
    <div ref={containerRef} className="h-[220px] w-full">
      {mounted &&
        (width > 0 ? (
          chartElement
        ) : (
          <ResponsiveContainer
            width="100%"
            height={220}
            initialDimension={{ width: 520, height: 220 }}
          >
            {chartElement}
          </ResponsiveContainer>
        ))}
    </div>
  );
}

export function DailySpendChart({
  data,
  currencySymbol,
}: {
  data: DailySpendChartDatum[];
  currencySymbol: string;
}) {
  const { containerRef, mounted, width } = useChartContainerWidth("daily");

  const chartElement = (
    <ComposedChart
      width={width > 0 ? width : 640}
      height={220}
      data={data}
      margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
    >
      <CartesianGrid
        strokeDasharray="3 3"
        stroke="currentColor"
        strokeOpacity={0.1}
        vertical={false}
      />
      <XAxis
        dataKey="day"
        tick={{ fontSize: 10, fill: "currentColor", opacity: 0.7 }}
        axisLine={false}
        tickLine={false}
      />
      <YAxis
        tick={{ fontSize: 10, fill: "currentColor", opacity: 0.7 }}
        axisLine={false}
        tickLine={false}
        width={54}
        tickFormatter={(v) => `${currencySymbol}${v}`}
      />
      <Tooltip
        content={({ active, payload }) => {
          if (!active || !payload?.length) return null;
          const item = payload[0]?.payload as DailySpendChartDatum;
          return (
            <div className="glass rounded-2xl border border-glass-edge px-3 py-2 text-xs text-foreground shadow-xl">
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
                Balance Left: {formatCurrency(item.balanceLeft, currencySymbol)}
              </p>
            </div>
          );
        }}
      />
      <Bar
        dataKey="spent"
        fill="var(--color-chart-1)"
        radius={[6, 6, 2, 2]}
        maxBarSize={20}
        isAnimationActive={false}
      />
      <Line
        type="monotone"
        dataKey="balanceLeft"
        stroke="var(--color-chart-2)"
        strokeWidth={2}
        dot={false}
        isAnimationActive={false}
      />
    </ComposedChart>
  );

  return (
    <div ref={containerRef} className="h-[220px] w-full">
      {mounted &&
        (width > 0 ? (
          chartElement
        ) : (
          <ResponsiveContainer
            width="100%"
            height={220}
            initialDimension={{ width: 640, height: 220 }}
          >
            {chartElement}
          </ResponsiveContainer>
        ))}
    </div>
  );
}
