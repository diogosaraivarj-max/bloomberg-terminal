import type { NewsItem } from "@/components/bloomberg/types";
import { cached } from "./cache";
import { searchNews } from "./yahoo-finance";

const MINUTE = 60_000;

// Alpha Vantage only filters by these topics; other searches go to Yahoo Finance.
const ALPHA_VANTAGE_TOPICS: Record<string, string> = {
  market: "financial_markets",
  markets: "financial_markets",
  earnings: "earnings",
  ipo: "ipo",
  mergers: "mergers_and_acquisitions",
  economy: "economy_macro",
  crypto: "blockchain",
  energy: "energy_transportation",
  technology: "technology",
  finance: "finance",
};

function isHttpUrl(url: unknown): url is string {
  return typeof url === "string" && /^https?:\/\//i.test(url);
}

/** Alpha Vantage dates look like 20260102T153000 and are in UTC. */
function parseAlphaVantageDate(value: string | undefined): string | null {
  const match = value?.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?$/);
  if (!match) return null;
  const [, year, month, day, hour, minute, second = "00"] = match;
  return `${year}-${month}-${day}T${hour}:${minute}:${second}Z`;
}

async function fetchAlphaVantage(topic: string, apiKey: string): Promise<NewsItem[]> {
  const params = new URLSearchParams({
    function: "NEWS_SENTIMENT",
    topics: topic,
    apikey: apiKey,
  });
  const response = await fetch(`https://www.alphavantage.co/query?${params}`, {
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`Alpha Vantage answered ${response.status}`);
  const data = (await response.json()) as { feed?: Array<Record<string, string>> };
  // Without a feed, the answer is a notice about the key or the daily limit.
  if (!Array.isArray(data.feed)) throw new Error("Alpha Vantage refused the request");
  return data.feed
    .filter((item) => item.title && isHttpUrl(item.url))
    .slice(0, 20)
    .map((item) => ({
      title: item.title,
      summary: item.summary ?? "",
      url: item.url,
      source: item.source ?? "",
      publishedAt: parseAlphaVantageDate(item.time_published),
    }));
}

async function fetchYahoo(query: string): Promise<NewsItem[]> {
  const news = await searchNews(query);
  return news
    .filter((item) => item.title && isHttpUrl(item.link))
    .map((item) => ({
      title: item.title,
      summary: "",
      url: item.link,
      source: item.publisher ?? "Yahoo Finance",
      publishedAt: item.providerPublishTime
        ? new Date(item.providerPublishTime * 1000).toISOString()
        : null,
    }));
}

/** Returns null if no source answered. */
export async function getNews(query: string): Promise<NewsItem[] | null> {
  const term = query.toLowerCase();
  const apiKey = process.env.ALPHA_VANTAGE_API_KEY;
  const topic = Object.hasOwn(ALPHA_VANTAGE_TOPICS, term) ? ALPHA_VANTAGE_TOPICS[term] : null;

  if (apiKey && topic) {
    // Long cache: the free plan has a small daily quota.
    const result = await cached(`news:v1:av:${topic}`, { ttlMs: 60 * MINUTE, maxStaleMs: 0 }, () =>
      fetchAlphaVantage(topic, apiKey)
    );
    if (result && result.value.length > 0) return result.value;
  }

  const result = await cached(
    `news:v1:yahoo:${term}`,
    { ttlMs: 5 * MINUTE, maxStaleMs: 60 * MINUTE },
    () => fetchYahoo(term)
  );
  return result?.value ?? null;
}
