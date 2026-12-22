import type { MarketData, NewsItem, RmiRange, RmiSeries } from "../types";

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(body?.error ?? `Request failed: ${response.status}`);
  }
  return body as T;
}

export const fetchMarketData = () => getJson<MarketData>("/api/market-data");

export const fetchRmi = (security: string, benchmark: string, range: RmiRange) =>
  getJson<RmiSeries>(`/api/rmi?${new URLSearchParams({ security, benchmark, range })}`);

export const fetchNews = async (query: string) =>
  (await getJson<{ news: NewsItem[] }>(`/api/news?${new URLSearchParams({ q: query })}`)).news;
