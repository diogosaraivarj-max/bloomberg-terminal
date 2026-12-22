import { getNews } from "@/lib/news";
import { type NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const query = (request.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 100) || "market";
  const news = await getNews(query);
  if (!news) {
    return NextResponse.json({ error: "News is unavailable right now" }, { status: 503 });
  }
  return NextResponse.json({ news });
}
