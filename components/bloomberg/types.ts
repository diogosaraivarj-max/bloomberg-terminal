export type RegionKey = "americas" | "emea" | "asiaPacific";

export interface VolatilityMetrics {
  /** Annualized 20-day volatility, in percent. */
  historicalVol: number;
  /** From the index's own volatility index (e.g. VIX); null if it has none. */
  impliedVol: number | null;
  /** 20-day volatility divided by one-year volatility. */
  volRatio: number | null;
  volTrend: "up" | "down" | "stable" | null;
  /** High-low range as a percentage of the previous close. */
  dailyRange: number | null;
  /** High-low range of the last five sessions, in percent. */
  weeklyRange: number | null;
  rsi: number | null;
  /** 20-day volatility over the last ten sessions. */
  history: number[];
}

/** One market index. A null field means the source had no data for it. */
export type MarketItem = {
  id: string;
  num: string;
  rmi: string;
  value: number | null;
  change: number | null;
  pctChange: number | null;
  /** Session volume against the average at the same time of day, in percent. */
  avat: number | null;
  /** Time of the last trade, ISO 8601. */
  time: string | null;
  ytd: number | null;
  /** Year-to-date return converted to US dollars. */
  ytdCur: number | null;
  /** Year-to-date return converted to Canadian dollars. */
  ytdCad: number | null;
  /** Previous session, then current session. */
  sparkline1: number[];
  sparkline2: number[];
  historicalData10D: number[];
  volatility: VolatilityMetrics | null;
  /** True when the source is failing and this is the last quote it gave. */
  stale?: boolean;
};

export type MarketData = Record<RegionKey, MarketItem[]> & {
  lastUpdated: string;
  dataSource: "yahoo-finance" | "unavailable";
};

export type RmiRange = "1D" | "1W" | "1M" | "3M" | "YTD" | "1Y";

export interface RmiPoint {
  /** ISO timestamp for intraday ranges, YYYY-MM-DD for daily ones. */
  time: string;
  value: number;
  benchmark: number;
  /** Security relative to benchmark; 100 at the first point. */
  rmi: number;
}

export interface RmiSeries {
  points: RmiPoint[];
  correlation: number | null;
}

export interface NewsItem {
  title: string;
  summary: string;
  url: string;
  source: string;
  /** ISO 8601, or null if the source gave none. */
  publishedAt: string | null;
}

export interface FilterState {
  showMovers: boolean;
  showVolatility: boolean;
  showRatios: boolean;
  showFutures: boolean;
  showAvat: boolean;
  show10D: boolean;
  showYTD: boolean;
  showCAD: boolean;
}
