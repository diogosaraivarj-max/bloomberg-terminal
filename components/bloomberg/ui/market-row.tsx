"use client";

import { TableCell, TableRow } from "@/components/ui/table";
import { useAtom } from "jotai";
import { SparklineCell } from ".";
import {
  currentViewAtom,
  filtersAtom,
  rmiBenchmarkIndexAtom,
  rmiSelectedRegionAtom,
  rmiSelectedSecurityAtom,
  show10DAtom,
  showAvatAtom,
  showCADAtom,
  showFuturesAtom,
  showMoversAtom,
  showRatiosAtom,
  showVolatilityAtom,
  showYTDAtom,
} from "../atoms";
import { formatNumber, formatQuoteTime, signColor } from "../lib/format";
import { bloombergColors, cn } from "../lib/theme-config";
import type { MarketItem, RegionKey } from "../types";

type MarketRowProps = {
  item: MarketItem;
  region: RegionKey;
  isDarkMode: boolean;
  updatedCells: Record<string, boolean>;
  updatedSparklines: Record<string, boolean>;
};

export function MarketRow({
  item,
  region,
  isDarkMode,
  updatedCells,
  updatedSparklines,
}: MarketRowProps) {
  // Jotai atoms for filter state
  const [filters] = useAtom(filtersAtom);
  const [showCAD] = useAtom(showCADAtom);
  const [showYTD] = useAtom(showYTDAtom);
  const [showAvat] = useAtom(showAvatAtom);
  const [show10D] = useAtom(show10DAtom);
  const [showMovers] = useAtom(showMoversAtom);
  const [showVolatility] = useAtom(showVolatilityAtom);
  const [showRatios] = useAtom(showRatiosAtom);
  const [showFutures] = useAtom(showFuturesAtom);
  // Jotai atoms for navigation
  const [, setCurrentView] = useAtom(currentViewAtom);
  const [, setSelectedRegion] = useAtom(rmiSelectedRegionAtom);
  const [, setSelectedSecurity] = useAtom(rmiSelectedSecurityAtom);
  const [, setBenchmarkIndex] = useAtom(rmiBenchmarkIndexAtom);

  const colors = isDarkMode ? bloombergColors.dark : bloombergColors.light;
  const fixedColumnClass = "w-[120px] sm:w-[140px] whitespace-nowrap overflow-hidden text-ellipsis";

  // Handle RMI cell click to navigate to RMI view
  const handleRmiClick = () => {
    // Set the region based on the current row's region
    setSelectedRegion(region);
    // Set the selected security and default benchmark
    setSelectedSecurity(item.id);
    setBenchmarkIndex("S&P 500"); // Default benchmark
    // Navigate to RMI view
    setCurrentView("rmi");
  };

  const ytdInCurrency = showCAD ? item.ytdCad : item.ytdCur;

  return (
    <TableRow className={`border-b border-[${colors.border}]`}>
      <TableCell
        className={cn(`sticky left-0 bg-[${colors.background}] px-2 py-1`, fixedColumnClass)}
      >
        <div className="flex items-center gap-2">
          <span className={`text-[${colors.textSecondary}] text-xs`}>{item.num}</span>
          <span className={`text-[${colors.accent}] text-xs`}>{item.id}</span>
        </div>
      </TableCell>
      <TableCell
        className="px-2 py-1 text-center text-xs cursor-pointer hover:underline"
        style={{ color: colors.accent }}
        onClick={handleRmiClick}
        title="Click to view RMI analysis"
      >
        {item.rmi || "—"}
      </TableCell>

      <SparklineCell
        item={item}
        region={region}
        isDarkMode={isDarkMode}
        isHighlighted={updatedSparklines[`${region}-${item.id}`]}
      />

      <TableCell
        className={cn(
          `px-2 py-1 text-right text-[${isDarkMode ? "#f5f5b8" : "#8b7500"}] text-xs`,
          updatedCells[`${region}-${item.id}-value`] &&
            "bg-yellow-300 dark:bg-yellow-900 transition-colors duration-500"
        )}
      >
        <span title={item.stale ? "Source failing: last known quote" : undefined}>
          {formatNumber(item.value)}
          {item.stale && "*"}
        </span>
      </TableCell>
      <TableCell
        className={cn(
          "px-2 py-1 text-right text-xs",
          updatedCells[`${region}-${item.id}-change`] &&
            "bg-yellow-300 dark:bg-yellow-900 transition-colors duration-500"
        )}
        style={{ color: signColor(showYTD ? item.ytd : item.change, colors) }}
      >
        {showYTD ? (
          <span title={`Daily change: ${formatNumber(item.change, { sign: true })}`}>
            {formatNumber(item.ytd, { sign: true, suffix: "%" })}
          </span>
        ) : (
          formatNumber(item.change, { sign: true })
        )}
      </TableCell>
      <TableCell
        className={cn(
          "px-2 py-1 text-right text-xs",
          updatedCells[`${region}-${item.id}-pctChange`] &&
            "bg-yellow-300 dark:bg-yellow-900 transition-colors duration-500"
        )}
        style={{ color: signColor(item.pctChange, colors) }}
      >
        {formatNumber(item.pctChange, { sign: true, suffix: "%" })}
      </TableCell>
      <TableCell
        className={cn(
          `px-2 py-1 text-right text-xs ${showAvat ? "sm:table-cell" : "hidden"}`,
          updatedCells[`${region}-${item.id}-avat`] &&
            "bg-yellow-300 dark:bg-yellow-900 transition-colors duration-500"
        )}
        style={{ color: signColor(item.avat, colors) }}
      >
        {formatNumber(item.avat, { suffix: "%" })}
      </TableCell>
      <TableCell
        className={cn(
          `px-2 py-1 text-right text-[${isDarkMode ? "#f5f5b8" : "#8b7500"}] text-xs hidden sm:table-cell`,
          updatedCells[`${region}-${item.id}-time`] &&
            "bg-yellow-300 dark:bg-yellow-900 transition-colors duration-500"
        )}
      >
        {formatQuoteTime(item.time)}
      </TableCell>
      <TableCell
        className={cn(
          "px-2 py-1 text-right text-xs hidden md:table-cell",
          updatedCells[`${region}-${item.id}-ytd`] &&
            "bg-yellow-300 dark:bg-yellow-900 transition-colors duration-500"
        )}
        style={{ color: signColor(item.ytd, colors) }}
      >
        {formatNumber(item.ytd, { suffix: "%" })}
      </TableCell>
      <TableCell
        className={cn(
          "px-2 py-1 text-right text-xs hidden md:table-cell",
          updatedCells[`${region}-${item.id}-ytdCur`] &&
            "bg-yellow-300 dark:bg-yellow-900 transition-colors duration-500"
        )}
        style={{ color: signColor(ytdInCurrency, colors) }}
      >
        {formatNumber(ytdInCurrency, { suffix: "%" })}
      </TableCell>
    </TableRow>
  );
}
