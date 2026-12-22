import { findIndex, getRmi } from "@/lib/market-data";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

const rangeSchema = z.enum(["1D", "1W", "1M", "3M", "YTD", "1Y"]);

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const security = findIndex(params.get("security") ?? "");
  const benchmark = findIndex(params.get("benchmark") ?? "");
  const range = rangeSchema.safeParse(params.get("range"));
  if (!security || !benchmark || !range.success) {
    return NextResponse.json({ error: "Invalid security, benchmark or range" }, { status: 400 });
  }

  const series = await getRmi(security, benchmark, range.data);
  if (!series) {
    return NextResponse.json({ error: "Price history is unavailable right now" }, { status: 503 });
  }
  return NextResponse.json(series);
}
