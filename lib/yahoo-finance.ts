/**
 * Client for Yahoo Finance's public endpoints. They need no key, but they are unofficial:
 * they can change without notice, and some exchanges are delayed by 15 minutes or more.
 */
import { type CacheResult, cached } from "./cache";

const HOSTS = ["https://query1.finance.yahoo.com", "https://query2.finance.yahoo.com"];
const TIMEOUT_MS = 6000;
const MINUTE = 60_000;

export interface Bar {
  /** Bar start, in seconds since the epoch. */
  t: number;
  /** Trading date (YYYY-MM-DD) in the exchange's time zone. */
  date: string;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface Chart {
  currency: string | null;
  price: number;
  /** Change since the previous close as published by Yahoo, rounded to 3 decimals. */
  changePercent: number | null;
  /** Time of the last trade, in seconds since the epoch. */
  time: number;
  /** Trading date of the last trade in the exchange's time zone. */
  date: string;
  dayHigh: number | null;
  dayLow: number | null;
  bars: Bar[];
}

export interface YahooNewsItem {
  title: string;
  link: string;
  publisher?: string;
  providerPublishTime?: number;
}

async function yahooGet(path: string): Promise<unknown> {
  let lastError: unknown;
  for (const host of HOSTS) {
    try {
      const response = await fetch(host + path, {
        cache: "no-store",
        headers: { "User-Agent": "Mozilla/5.0", Accept: "application/json" },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!response.ok) throw new Error(`Yahoo Finance answered ${response.status}`);
      return await response.json();
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

const isNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

interface RawChart {
  chart?: {
    result?: Array<{
      meta?: Record<string, unknown>;
      timestamp?: number[];
      indicators?: { quote?: Array<Record<string, Array<number | null> | undefined>> };
    }> | null;
    error?: { description?: string } | null;
  };
}

export function parseChart(raw: unknown): Chart {
  const chart = (raw as RawChart)?.chart;
  const result = chart?.result?.[0];
  const meta = result?.meta;
  if (!result || !meta) throw new Error(chart?.error?.description ?? "Empty chart");

  const { regularMarketPrice: price, regularMarketTime: time } = meta;
  if (!isNumber(price) || !isNumber(time) || price <= 0) throw new Error("Chart has no price");

  const dateFormat = new Intl.DateTimeFormat("en-CA", {
    timeZone: typeof meta.exchangeTimezoneName === "string" ? meta.exchangeTimezoneName : "UTC",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const toDate = (seconds: number) => dateFormat.format(new Date(seconds * 1000));

  const quote = result.indicators?.quote?.[0] ?? {};
  const bars: Bar[] = [];
  (result.timestamp ?? []).forEach((t, i) => {
    const close = quote.close?.[i];
    // Yahoo leaves nulls where nothing traded.
    if (!isNumber(close) || close <= 0) return;
    const high = quote.high?.[i];
    const low = quote.low?.[i];
    const volume = quote.volume?.[i];
    bars.push({
      t,
      date: toDate(t),
      close,
      high: isNumber(high) ? high : close,
      low: isNumber(low) ? low : close,
      volume: isNumber(volume) ? volume : 0,
    });
  });

  return {
    currency: typeof meta.currency === "string" ? meta.currency : null,
    price,
    changePercent: isNumber(meta.regularMarketChangePercent)
      ? meta.regularMarketChangePercent
      : null,
    time,
    date: toDate(time),
    dayHigh: isNumber(meta.regularMarketDayHigh) ? meta.regularMarketDayHigh : null,
    dayLow: isNumber(meta.regularMarketDayLow) ? meta.regularMarketDayLow : null,
    bars,
  };
}

function getChart(symbol: string, range: string, interval: string, ttlMs: number, staleMs: number) {
  return cached(`yahoo:v2:${symbol}:${range}:${interval}`, { ttlMs, maxStaleMs: staleMs }, () =>
    yahooGet(
      `/v8/finance/chart/${encodeURIComponent(symbol)}?range=${range}&interval=${interval}`
    ).then(parseChart)
  );
}

/** Latest quote plus 30-minute bars for the last five sessions. */
export function getIntraday(symbol: string): Promise<CacheResult<Chart> | null> {
  return getChart(symbol, "5d", "30m", 20_000, 15 * MINUTE);
}

/** Two years of daily bars, enough to always include last year's final close. */
export function getDaily(symbol: string): Promise<CacheResult<Chart> | null> {
  return getChart(symbol, "2y", "1d", 30 * MINUTE, 6 * 60 * MINUTE);
}

export async function searchNews(query: string): Promise<YahooNewsItem[]> {
  const params = new URLSearchParams({ q: query, newsCount: "20", quotesCount: "0" });
  const data = (await yahooGet(`/v1/finance/search?${params}`)) as { news?: YahooNewsItem[] };
  if (!Array.isArray(data.news)) throw new Error("Yahoo Finance returned no news list");
  return data.news;
}
