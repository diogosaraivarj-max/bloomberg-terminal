/** Calculations over real price history. Each returns null when there is not enough data. */
import type { Bar, Chart } from "./yahoo-finance";

const TRADING_DAYS = 252;
export const VOL_WINDOW = 20;

export const percentChange = (from: number, to: number) => (to / from - 1) * 100;

/** Splits bars into trading sessions, oldest first. */
export function groupSessions(bars: Bar[]): Bar[][] {
  const sessions = new Map<string, Bar[]>();
  for (const bar of bars) {
    const session = sessions.get(bar.date);
    if (session) session.push(bar);
    else sessions.set(bar.date, [bar]);
  }
  return [...sessions.values()];
}

/** Close of the session before the one the quote belongs to. */
export function previousClose(quote: Chart, daily: Chart | null): number | null {
  const earlier = (bars: Bar[]) => bars.filter((bar) => bar.date < quote.date).at(-1);
  const fromDaily = daily ? earlier(daily.bars) : undefined;
  const fromIntraday = earlier(quote.bars);
  // Daily bars carry the official close, but sometimes lack the latest session.
  const close =
    fromDaily && (!fromIntraday || fromDaily.date >= fromIntraday.date)
      ? fromDaily.close
      : (fromIntraday?.close ?? null);

  // Yahoo's published change settles it when the bars miss the official close.
  if (quote.changePercent === null) return close;
  const published = quote.price / (1 + quote.changePercent / 100);
  return close !== null && Math.abs(close / published - 1) < 0.00002 ? close : published;
}

/** Last close of the year before `date`. */
export function lastYearClose(daily: Chart, date: string): number | null {
  const yearStart = `${date.slice(0, 4)}-01-01`;
  return daily.bars.filter((bar) => bar.date < yearStart).at(-1)?.close ?? null;
}

/**
 * Volume traded so far this session against the average of the previous sessions
 * at the same point, in percent.
 */
export function volumeVersusAverage(quote: Chart, barSeconds = 1800): number | null {
  const sessions = groupSessions(quote.bars);
  const current = sessions.at(-1);
  if (!current || current[0].date !== quote.date) return null;

  // The bar still being traded has only part of its volume, so leave it out.
  const complete = current.filter((bar) => bar.t + barSeconds <= quote.time);
  if (complete.length === 0) return null;
  const elapsed = complete[complete.length - 1].t - current[0].t;
  const volumeUntil = (session: Bar[]) =>
    session
      .filter((bar) => bar.t - session[0].t <= elapsed)
      .reduce((sum, bar) => sum + bar.volume, 0);

  const today = volumeUntil(current);
  const previous = sessions
    .slice(0, -1)
    .map(volumeUntil)
    .filter((volume) => volume > 0);
  if (today <= 0 || previous.length < 2) return null;
  return percentChange(previous.reduce((a, b) => a + b, 0) / previous.length, today);
}

export function logReturns(closes: number[]): number[] {
  return closes.slice(1).map((close, i) => Math.log(close / closes[i]));
}

function standardDeviation(values: number[]): number {
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  return Math.sqrt(values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / (values.length - 1));
}

/** Annualized volatility, in percent, of the last `window` daily returns. */
export function historicalVolatility(closes: number[], window: number): number | null {
  if (closes.length < window + 1) return null;
  return standardDeviation(logReturns(closes.slice(-(window + 1)))) * Math.sqrt(TRADING_DAYS) * 100;
}

/** Relative Strength Index with Wilder's smoothing. */
export function relativeStrength(closes: number[], period = 14): number | null {
  if (closes.length < period + 1) return null;
  let gain = 0;
  let loss = 0;
  for (let i = 1; i < closes.length; i++) {
    const change = closes[i] - closes[i - 1];
    const up = Math.max(change, 0);
    const down = Math.max(-change, 0);
    if (i <= period) {
      gain += up / period;
      loss += down / period;
    } else {
      gain = (gain * (period - 1) + up) / period;
      loss = (loss * (period - 1) + down) / period;
    }
  }
  if (gain + loss === 0) return 50;
  return (100 * gain) / (gain + loss);
}

export function correlation(a: number[], b: number[]): number | null {
  if (a.length !== b.length || a.length < 10) return null;
  const meanA = a.reduce((x, y) => x + y, 0) / a.length;
  const meanB = b.reduce((x, y) => x + y, 0) / b.length;
  let covariance = 0;
  let varianceA = 0;
  let varianceB = 0;
  for (let i = 0; i < a.length; i++) {
    covariance += (a[i] - meanA) * (b[i] - meanB);
    varianceA += (a[i] - meanA) ** 2;
    varianceB += (b[i] - meanB) ** 2;
  }
  const scale = Math.sqrt(varianceA * varianceB);
  return scale === 0 ? null : covariance / scale;
}
