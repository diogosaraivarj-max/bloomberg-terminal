import type {
  MarketData,
  MarketItem,
  RegionKey,
  RmiPoint,
  RmiRange,
  RmiSeries,
  VolatilityMetrics,
} from "@/components/bloomberg/types";
import {
  VOL_WINDOW,
  correlation,
  groupSessions,
  historicalVolatility,
  lastYearClose,
  logReturns,
  percentChange,
  previousClose,
  relativeStrength,
  volumeVersusAverage,
} from "./market-metrics";
import { type Chart, getDaily, getIntraday } from "./yahoo-finance";

interface IndexConfig {
  id: string;
  symbol: string;
  /** Volatility index that gives this market's implied volatility. */
  volSymbol?: string;
  /** For markets where Yahoo leaves the currency out. */
  currency?: string;
}

const INDICES: Record<RegionKey, IndexConfig[]> = {
  americas: [
    { id: "DOW JONES", symbol: "^DJI", volSymbol: "^VXD" },
    { id: "S&P 500", symbol: "^GSPC", volSymbol: "^VIX" },
    { id: "NASDAQ", symbol: "^IXIC" },
    { id: "S&P/TSX Comp", symbol: "^GSPTSE" },
    { id: "S&P/BMV IPC", symbol: "^MXX" },
    { id: "IBOVESPA", symbol: "^BVSP" },
  ],
  emea: [
    { id: "Euro Stoxx 50", symbol: "^STOXX50E", currency: "EUR" },
    { id: "FTSE 100", symbol: "^FTSE" },
    { id: "CAC 40", symbol: "^FCHI" },
    { id: "DAX", symbol: "^GDAXI" },
    { id: "IBEX 35", symbol: "^IBEX" },
    { id: "FTSE MIB", symbol: "FTSEMIB.MI" },
    { id: "OMX STKH30", symbol: "^OMX" },
    { id: "SWISS MKT", symbol: "^SSMI" },
  ],
  asiaPacific: [
    { id: "NIKKEI", symbol: "^N225" },
    { id: "HANG SENG", symbol: "^HSI" },
    { id: "CSI 300", symbol: "000300.SS" },
    { id: "S&P/ASX 200", symbol: "^AXJO" },
  ],
};

const REGIONS = Object.keys(INDICES) as RegionKey[];
const CONCURRENCY = 6;

async function mapLimited<T, R>(items: T[], fn: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await fn(items[index]);
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  return results;
}

/** How much one unit of `currency` gained against US dollars this year, as a ratio. */
async function dollarFactor(currency: string | null, date: string): Promise<number | null> {
  if (!currency) return null;
  if (currency === "USD") return 1;
  // "XXX=X" quotes units of XXX per US dollar.
  const fx = await getDaily(`${currency}=X`);
  const start = fx ? lastYearClose(fx.value, date) : null;
  return fx && start ? start / fx.value.price : null;
}

function volatilityMetrics(
  quote: Chart,
  daily: Chart | null,
  prevClose: number | null,
  impliedVol: number | null
): VolatilityMetrics | null {
  if (!daily) return null;
  const closes = daily.bars.map((bar) => bar.close);
  const historicalVol = historicalVolatility(closes, VOL_WINDOW);
  if (historicalVol === null) return null;

  const history: number[] = [];
  for (let back = 9; back >= 0; back--) {
    const value = historicalVolatility(closes.slice(0, closes.length - back), VOL_WINDOW);
    if (value !== null) history.push(value);
  }

  const yearVol = historicalVolatility(closes, 250);
  const weekAgo = history.at(-6);
  const week = daily.bars.slice(-5);
  const weekLow = Math.min(...week.map((bar) => bar.low));
  const weekHigh = Math.max(...week.map((bar) => bar.high));

  let volTrend: VolatilityMetrics["volTrend"] = null;
  if (weekAgo) {
    const ratio = historicalVol / weekAgo;
    volTrend = ratio > 1.05 ? "up" : ratio < 0.95 ? "down" : "stable";
  }

  return {
    historicalVol,
    impliedVol,
    volRatio: yearVol ? historicalVol / yearVol : null,
    volTrend,
    dailyRange:
      prevClose !== null && quote.dayHigh !== null && quote.dayLow !== null
        ? ((quote.dayHigh - quote.dayLow) / prevClose) * 100
        : null,
    weeklyRange: percentChange(weekLow, weekHigh),
    rsi: relativeStrength(closes),
    history,
  };
}

async function loadItem(config: IndexConfig, num: string): Promise<MarketItem> {
  const [quoteResult, dailyResult, implied] = await Promise.all([
    getIntraday(config.symbol),
    getDaily(config.symbol),
    config.volSymbol ? getIntraday(config.volSymbol) : null,
  ]);

  const item: MarketItem = {
    id: config.id,
    num,
    rmi: "□",
    value: null,
    change: null,
    pctChange: null,
    avat: null,
    time: null,
    ytd: null,
    ytdCur: null,
    ytdCad: null,
    sparkline1: [],
    sparkline2: [],
    historicalData10D: [],
    volatility: null,
  };
  if (!quoteResult) return item;

  const quote = quoteResult.value;
  const daily = dailyResult?.value ?? null;
  const prevClose = previousClose(quote, daily);
  const yearStart = daily ? lastYearClose(daily, quote.date) : null;
  const currency = quote.currency ?? config.currency ?? null;
  const [localInUsd, cadInUsd] = await Promise.all([
    dollarFactor(currency, quote.date),
    dollarFactor("CAD", quote.date),
  ]);
  const yearRatio = yearStart ? quote.price / yearStart : null;
  const sessions = groupSessions(quote.bars);

  return {
    ...item,
    value: quote.price,
    change: prevClose !== null ? quote.price - prevClose : null,
    pctChange: prevClose !== null ? percentChange(prevClose, quote.price) : null,
    avat: volumeVersusAverage(quote),
    time: new Date(quote.time * 1000).toISOString(),
    ytd: yearRatio !== null ? (yearRatio - 1) * 100 : null,
    ytdCur: yearRatio !== null && localInUsd ? (yearRatio * localInUsd - 1) * 100 : null,
    ytdCad:
      yearRatio !== null && currency === "CAD"
        ? (yearRatio - 1) * 100
        : yearRatio !== null && localInUsd && cadInUsd
          ? ((yearRatio * localInUsd) / cadInUsd - 1) * 100
          : null,
    sparkline1: sessions.at(-2)?.map((bar) => bar.close) ?? [],
    sparkline2: sessions.at(-1)?.map((bar) => bar.close) ?? [],
    historicalData10D: daily?.bars.slice(-10).map((bar) => bar.close) ?? [],
    volatility: volatilityMetrics(quote, daily, prevClose, implied?.value.price ?? null),
    stale: quoteResult.stale,
  };
}

export async function getMarketData(): Promise<MarketData> {
  const requests = REGIONS.flatMap((region, r) =>
    INDICES[region].map((config, i) => ({ region, config, num: `${r + 1}${i + 1})` }))
  );
  const items = await mapLimited(requests, ({ config, num }) => loadItem(config, num));
  const inRegion = (region: RegionKey) => items.filter((_, i) => requests[i].region === region);

  return {
    americas: inRegion("americas"),
    emea: inRegion("emea"),
    asiaPacific: inRegion("asiaPacific"),
    lastUpdated: new Date().toISOString(),
    dataSource: items.some((item) => item.value !== null) ? "yahoo-finance" : "unavailable",
  };
}

const HALF_HOUR = 1800;

/** Closes keyed so that two markets can be matched: by date, or by half hour when intraday. */
function closesByTime(chart: Chart, range: RmiRange): Map<string, number> {
  if (range === "1D" || range === "1W") {
    const bars = range === "1D" ? (groupSessions(chart.bars).at(-1) ?? []) : chart.bars;
    return new Map(
      bars.map((bar) => [
        new Date(Math.floor(bar.t / HALF_HOUR) * HALF_HOUR * 1000).toISOString(),
        bar.close,
      ])
    );
  }

  let start: string;
  if (range === "YTD") {
    // Start from last year's final close, as the YTD column does.
    const yearStart = `${chart.date.slice(0, 4)}-01-01`;
    start = chart.bars.filter((bar) => bar.date < yearStart).at(-1)?.date ?? yearStart;
  } else {
    const days = { "1M": 31, "3M": 92, "1Y": 366 }[range];
    start = new Date((chart.time - days * 86_400) * 1000).toISOString().slice(0, 10);
  }
  return new Map(chart.bars.filter((bar) => bar.date >= start).map((bar) => [bar.date, bar.close]));
}

export function buildRmi(security: Chart, benchmark: Chart, range: RmiRange): RmiSeries {
  const benchmarkCloses = closesByTime(benchmark, range);
  const points: RmiPoint[] = [];
  for (const [time, value] of closesByTime(security, range)) {
    const other = benchmarkCloses.get(time);
    if (other === undefined) continue;
    const base = points[0] ?? { value, benchmark: other };
    const rmi = (value / base.value / (other / base.benchmark)) * 100;
    points.push({ time, value, benchmark: other, rmi });
  }
  return {
    points,
    correlation: correlation(
      logReturns(points.map((point) => point.value)),
      logReturns(points.map((point) => point.benchmark))
    ),
  };
}

export const findIndex = (id: string) =>
  REGIONS.flatMap((region) => INDICES[region]).find((config) => config.id === id);

/** Returns null if either market is unavailable. */
export async function getRmi(
  security: IndexConfig,
  benchmark: IndexConfig,
  range: RmiRange
): Promise<RmiSeries | null> {
  const load = range === "1D" || range === "1W" ? getIntraday : getDaily;
  const [a, b] = await Promise.all([load(security.symbol), load(benchmark.symbol)]);
  return a && b ? buildRmi(a.value, b.value, range) : null;
}
