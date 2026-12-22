import type { MarketData, MarketItem } from "../types";

/** Shown wherever the source gave no figure. Never replace it with an estimate. */
export const UNAVAILABLE = "N/A";

export function formatNumber(
  value: number | null | undefined,
  { sign = false, suffix = "" }: { sign?: boolean; suffix?: string } = {}
): string {
  if (typeof value !== "number") return UNAVAILABLE;
  return `${sign && value > 0 ? "+" : ""}${value.toFixed(2)}${suffix}`;
}

/** Color for a gain or loss; undefined (inherit) if zero or unavailable. */
export function signColor(
  value: number | null | undefined,
  colors: { positive: string; negative: string }
): string | undefined {
  if (!value) return undefined;
  return value > 0 ? colors.positive : colors.negative;
}

/** Local time for a trade made today, otherwise its date. */
export function formatQuoteTime(iso: string | null): string {
  if (!iso) return UNAVAILABLE;
  const date = new Date(iso);
  return date.toDateString() === new Date().toDateString()
    ? date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false })
    : date.toLocaleDateString("en-US", { month: "2-digit", day: "2-digit" });
}

const round = (value: number | null | undefined) =>
  typeof value === "number" ? Number(value.toFixed(2)) : null;

/** The figures the AI needs, without chart series, to fit the prompt's size limit. */
export function summarizeItem(item: MarketItem | undefined) {
  if (!item) return null;
  return {
    id: item.id,
    value: round(item.value),
    pctChange: round(item.pctChange),
    ytdPct: round(item.ytd),
    volPct: round(item.volatility?.historicalVol),
    rsi: round(item.volatility?.rsi),
    time: item.time,
  };
}

export function summarizeMarket(data: MarketData | undefined) {
  if (!data) return null;
  return {
    americas: data.americas.map(summarizeItem),
    emea: data.emea.map(summarizeItem),
    asiaPacific: data.asiaPacific.map(summarizeItem),
  };
}
