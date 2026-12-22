"use client";

import { useAtom } from "jotai";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  type TooltipProps,
  XAxis,
  YAxis,
} from "recharts";
import { isDarkModeAtom, rmiTimeRangeAtom } from "../atoms";
import { useRmiSeries } from "../hooks/useRmiSeries";
import { bloombergColors } from "../lib/theme-config";
import type { MarketItem, RmiRange } from "../types";

interface RmiChartProps {
  marketItem: MarketItem;
  benchmarkItem?: MarketItem;
  height?: number;
}

export function RmiChart({ marketItem, benchmarkItem, height = 300 }: RmiChartProps) {
  const [isDarkMode] = useAtom(isDarkModeAtom);
  const [timeRange, setTimeRange] = useAtom(rmiTimeRangeAtom);
  const colors = isDarkMode ? bloombergColors.dark : bloombergColors.light;
  const {
    data: series,
    isPending,
    error,
  } = useRmiSeries(marketItem.id, benchmarkItem?.id, timeRange);
  const data = series?.points ?? [];
  const hasData = data.length >= 2;

  // Determine if RMI is trending up or down
  const lastRmi = data.at(-1)?.rmi ?? 100;
  const rmiColor = lastRmi >= 100 ? colors.positive : colors.negative;

  const formatTime = (time: string) => {
    // Dates are the exchange's own, so show them without shifting time zones
    if (time.length === 10) {
      return new Date(time).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        timeZone: "UTC",
      });
    }
    const date = new Date(time);
    const clock = date.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    return timeRange === "1D"
      ? clock
      : `${date.toLocaleDateString("en-US", { month: "short", day: "numeric" })} ${clock}`;
  };

  // Custom tooltip to show both RMI and actual values
  const CustomTooltip = ({ active, payload }: TooltipProps<number, string>) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div
          className="p-2 rounded-sm shadow-md"
          style={{
            backgroundColor: colors.surface,
            borderColor: colors.border,
            color: colors.text,
          }}
        >
          <p className="text-xs font-bold">{formatTime(data.time)}</p>
          <p className="text-xs" style={{ color: rmiColor }}>
            RMI: {data.rmi.toFixed(2)}
          </p>
          <p className="text-xs">
            {marketItem.id}: {data.value.toFixed(2)}
          </p>
          {benchmarkItem && (
            <p className="text-xs">
              {benchmarkItem.id}: {data.benchmark?.toFixed(2)}
            </p>
          )}
        </div>
      );
    }
    return null;
  };

  return (
    <div
      className="p-4 border rounded-sm"
      style={{ borderColor: colors.border, backgroundColor: colors.surface }}
    >
      <div className="flex justify-between items-center mb-4">
        <div>
          <h3 className="text-sm font-bold">{marketItem.id} Relative Market Index</h3>
          <p className="text-xs" style={{ color: colors.textSecondary }}>
            vs {benchmarkItem?.id ?? "N/A"}
          </p>
        </div>
        <div className="flex gap-2">
          {(["1D", "1W", "1M", "3M", "YTD", "1Y"] as RmiRange[]).map((range) => (
            <button
              type="button"
              key={range}
              onClick={() => setTimeRange(range)}
              className={`text-xs px-2 py-1 rounded-sm ${timeRange === range ? "font-bold" : ""}`}
              style={{
                backgroundColor: timeRange === range ? colors.accent : "transparent",
                color: timeRange === range ? "#fff" : colors.text,
              }}
            >
              {range}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          {hasData && (
            <>
              <span className="text-sm font-bold" style={{ color: rmiColor }}>
                {lastRmi.toFixed(2)}
              </span>
              <span className="text-xs" style={{ color: rmiColor }}>
                {lastRmi >= 100 ? "▲" : "▼"} {Math.abs(lastRmi - 100).toFixed(2)}%
              </span>
            </>
          )}
        </div>
        <div className="text-xs" style={{ color: colors.textSecondary }}>
          Base: 100.00
        </div>
      </div>

      {!hasData ? (
        <div className="flex items-center justify-center text-xs" style={{ height }}>
          {error
            ? error.message
            : isPending && benchmarkItem
              ? "Loading price history..."
              : "These two markets have no matching prices in this period"}
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={height}>
          <AreaChart data={data} margin={{ top: 5, right: 5, left: 5, bottom: 5 }}>
            <defs>
              <linearGradient id="rmiGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={rmiColor} stopOpacity={0.8} />
                <stop offset="95%" stopColor={rmiColor} stopOpacity={0.1} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke={colors.border} />
            <XAxis
              dataKey="time"
              tickFormatter={formatTime}
              minTickGap={24}
              tick={{ fontSize: 10, fill: colors.text }}
              tickLine={{ stroke: colors.border }}
              axisLine={{ stroke: colors.border }}
            />
            <YAxis
              tick={{ fontSize: 10, fill: colors.text }}
              tickLine={{ stroke: colors.border }}
              axisLine={{ stroke: colors.border }}
              domain={["dataMin - 1", "dataMax + 1"]}
              tickFormatter={(value: number) => value.toFixed(1)}
            />
            <Tooltip content={<CustomTooltip />} />
            <Area
              type="monotone"
              dataKey="rmi"
              stroke={rmiColor}
              fillOpacity={1}
              fill="url(#rmiGradient)"
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      )}

      <div className="mt-2 text-xs" style={{ color: colors.textSecondary }}>
        Last trade: {marketItem.time ? new Date(marketItem.time).toLocaleString() : "N/A"}
      </div>
    </div>
  );
}
