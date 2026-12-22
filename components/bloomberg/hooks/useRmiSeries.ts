"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchRmi } from "../api/market-data";
import type { RmiRange } from "../types";

/** History of one index relative to another. */
export function useRmiSeries(security?: string, benchmark?: string, range: RmiRange = "1M") {
  return useQuery({
    queryKey: ["rmi", security, benchmark, range],
    queryFn: () => fetchRmi(security as string, benchmark as string, range),
    enabled: !!security && !!benchmark,
    staleTime: 60000,
    refetchOnWindowFocus: false,
  });
}
