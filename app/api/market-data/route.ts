import { getMarketData } from "@/lib/market-data";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET() {
  return NextResponse.json(await getMarketData());
}
