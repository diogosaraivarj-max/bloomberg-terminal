"use client";

import { TableCell } from "@/components/ui/table";
import { useAtom } from "jotai";
import { show10DAtom } from "../atoms";
import { bloombergColors, cn } from "../lib/theme-config";
import type { MarketItem } from "../types";
import { Sparkline } from "./sparkline";

type SparklineCellProps = {
  item: MarketItem;
  region: string;
  isDarkMode: boolean;
  isHighlighted: boolean;
};

export function SparklineCell({ item, region, isDarkMode, isHighlighted }: SparklineCellProps) {
  // Jotai atom for 10D filter state
  const [show10D] = useAtom(show10DAtom);
  const colors = isDarkMode ? bloombergColors.dark : bloombergColors.light;

  const hasGain = show10D
    ? (item.historicalData10D.at(-1) ?? 0) > (item.historicalData10D[0] ?? 0)
    : (item.change ?? 0) > 0;

  return (
    <TableCell
      className={cn(
        `relative px-2 py-1 w-[100px] bg-[${colors.surface}]`,
        isHighlighted && "bg-blue-300 dark:bg-blue-900 transition-colors duration-500"
      )}
    >
      <div className="flex justify-center">
        <Sparkline
          data1={show10D ? [] : item.sparkline1}
          data2={show10D ? item.historicalData10D : item.sparkline2}
          width={80}
          height={20}
          color1={colors.sparklineGray}
          color2={hasGain ? colors.positive : colors.negative}
        />
        {show10D && <div className="absolute top-0 right-0 text-[8px] text-gray-500">10D</div>}
      </div>
    </TableCell>
  );
}
