"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ArrowDown, ArrowLeft, ArrowUp, RefreshCw, TrendingDown, TrendingUp } from "lucide-react";
import { useState } from "react";
import { BloombergButton } from "../core/bloomberg-button";
import { formatNumber } from "../lib/format";
import { REGION_NAMES } from "../lib/regions";
import { bloombergColors } from "../lib/theme-config";
import type { MarketData, RegionKey, VolatilityMetrics } from "../types";
import { Sparkline } from "../ui/sparkline";

interface VolatilityData extends VolatilityMetrics {
  id: string;
  region: string;
  regionKey: RegionKey;
  value: number | null;
  pctChange: number | null;
}

interface VolatilityViewProps {
  isDarkMode: boolean;
  onBack: () => void;
  marketData?: MarketData;
  onRefresh: () => void;
  isLoading: boolean;
}

export default function VolatilityView({
  isDarkMode,
  onBack,
  marketData,
  onRefresh,
  isLoading,
}: VolatilityViewProps) {
  const [filterType, setFilterType] = useState<"all" | "high" | "low">("all");
  const [sortField, setSortField] = useState<"historicalVol" | "volRatio" | "dailyRange">(
    "historicalVol"
  );
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [showRegions, setShowRegions] = useState<Record<string, boolean>>({
    americas: true,
    emea: true,
    asiaPacific: true,
  });

  const colors = isDarkMode ? bloombergColors.dark : bloombergColors.light;

  // Metrics come from the server, calculated from daily closes
  const volatilityData: VolatilityData[] = (
    Object.entries(REGION_NAMES) as [RegionKey, string][]
  ).flatMap(([regionKey, region]) =>
    (marketData?.[regionKey] ?? []).flatMap(({ id, value, pctChange, volatility }) =>
      volatility ? [{ ...volatility, id, region, regionKey, value, pctChange }] : []
    )
  );

  // Filter and sort volatility data
  const getFilteredAndSortedData = () => {
    return volatilityData
      .filter((item) => {
        // Filter by region
        if (!showRegions[item.regionKey]) {
          return false;
        }

        // Filter by volatility level
        if (filterType === "high" && item.historicalVol < 15) {
          return false;
        }
        if (filterType === "low" && item.historicalVol >= 15) {
          return false;
        }

        return true;
      })
      .sort((a, b) => {
        // Sort by selected field
        const aValue = a[sortField];
        const bValue = b[sortField];

        // Unavailable values go last in either order
        if (aValue === null || bValue === null) {
          return Number(aValue === null) - Number(bValue === null);
        }
        return sortOrder === "asc" ? aValue - bValue : bValue - aValue;
      });
  };

  const handleFilterChange = (type: "all" | "high" | "low") => {
    setFilterType(type);
  };

  const handleSortFieldChange = (field: "historicalVol" | "volRatio" | "dailyRange") => {
    if (sortField === field) {
      // Toggle sort order if clicking the same field
      setSortOrder(sortOrder === "desc" ? "asc" : "desc");
    } else {
      // Set new field and default to descending
      setSortField(field);
      setSortOrder("desc");
    }
  };

  const handleRegionToggle = (region: string) => {
    setShowRegions((prev) => ({
      ...prev,
      [region]: !prev[region],
    }));
  };

  // Get color class based on volatility level
  const getVolatilityColorClass = (vol: number) => {
    if (vol >= 25) return `text-[${colors.negative}] font-bold`;
    if (vol >= 15) return `text-[${colors.negative}]`;
    if (vol >= 10) return `text-[${colors.accent}]`;
    return `text-[${colors.positive}]`;
  };

  // Get background class based on volatility level
  const getVolatilityBgClass = (vol: number) => {
    if (vol >= 25) return "bg-red-900/20";
    if (vol >= 15) return "bg-red-900/10";
    if (vol >= 10) return "bg-amber-900/10";
    return "bg-green-900/10";
  };

  // Get trend icon
  const getTrendIcon = (trend: VolatilityMetrics["volTrend"]) => {
    if (trend === "up") return <TrendingUp className={`h-3 w-3 text-[${colors.negative}]`} />;
    if (trend === "down") return <TrendingDown className={`h-3 w-3 text-[${colors.positive}]`} />;
    return <span className="text-gray-500">—</span>;
  };

  const filteredData = getFilteredAndSortedData();

  return (
    <div className={`min-h-screen font-mono bg-[${colors.background}] text-[${colors.text}]`}>
      {/* Header */}
      <div className={`flex items-center gap-2 bg-[${colors.surface}] px-2 py-1`}>
        <BloombergButton color="default" onClick={onBack}>
          <ArrowLeft className="h-3 w-3 mr-1" />
          BACK
        </BloombergButton>
        <span className="text-sm font-bold">GLOBAL VOLATILITY</span>
        <div className="ml-auto flex items-center gap-2">
          <BloombergButton
            color={filterType === "all" ? "accent" : "default"}
            onClick={() => handleFilterChange("all")}
          >
            ALL
          </BloombergButton>
          <BloombergButton
            color={filterType === "high" ? "red" : "default"}
            onClick={() => handleFilterChange("high")}
          >
            HIGH VOL
          </BloombergButton>
          <BloombergButton
            color={filterType === "low" ? "green" : "default"}
            onClick={() => handleFilterChange("low")}
          >
            LOW VOL
          </BloombergButton>
          <BloombergButton color="accent" onClick={onRefresh} disabled={isLoading}>
            {isLoading ? <RefreshCw className="h-3 w-3 animate-spin" /> : "REFR"}
          </BloombergButton>
        </div>
      </div>

      {/* Filter Bar */}
      <div
        className={`flex flex-wrap items-center gap-2 bg-[${colors.surface}] px-2 py-1 text-[${colors.accent}] text-xs sm:text-sm`}
      >
        <span>Regions:</span>
        <div className="flex items-center gap-1">
          <Checkbox
            id="americas-vol"
            checked={showRegions.americas}
            onCheckedChange={() => handleRegionToggle("americas")}
            className="h-3 w-3 rounded-none border-gray-500 data-[state=checked]:bg-gray-500"
          />
          <label htmlFor="americas-vol">Americas</label>
        </div>
        <div className="flex items-center gap-1">
          <Checkbox
            id="emea-vol"
            checked={showRegions.emea}
            onCheckedChange={() => handleRegionToggle("emea")}
            className="h-3 w-3 rounded-none border-gray-500 data-[state=checked]:bg-gray-500"
          />
          <label htmlFor="emea-vol">EMEA</label>
        </div>
        <div className="flex items-center gap-1">
          <Checkbox
            id="asiaPacific-vol"
            checked={showRegions.asiaPacific}
            onCheckedChange={() => handleRegionToggle("asiaPacific")}
            className="h-3 w-3 rounded-none border-gray-500 data-[state=checked]:bg-gray-500"
          />
          <label htmlFor="asiaPacific-vol">Asia/Pacific</label>
        </div>

        <span className="ml-4">Sort By:</span>
        <BloombergButton
          color={sortField === "historicalVol" ? "accent" : "default"}
          onClick={() => handleSortFieldChange("historicalVol")}
          className="flex items-center gap-1"
        >
          HV
          {sortField === "historicalVol" &&
            (sortOrder === "desc" ? (
              <ArrowDown className="h-3 w-3 ml-1" />
            ) : (
              <ArrowUp className="h-3 w-3 ml-1" />
            ))}
        </BloombergButton>
        <BloombergButton
          color={sortField === "volRatio" ? "accent" : "default"}
          onClick={() => handleSortFieldChange("volRatio")}
          className="flex items-center gap-1"
        >
          RATIO
          {sortField === "volRatio" &&
            (sortOrder === "desc" ? (
              <ArrowDown className="h-3 w-3 ml-1" />
            ) : (
              <ArrowUp className="h-3 w-3 ml-1" />
            ))}
        </BloombergButton>
        <BloombergButton
          color={sortField === "dailyRange" ? "accent" : "default"}
          onClick={() => handleSortFieldChange("dailyRange")}
          className="flex items-center gap-1"
        >
          RANGE
          {sortField === "dailyRange" &&
            (sortOrder === "desc" ? (
              <ArrowDown className="h-3 w-3 ml-1" />
            ) : (
              <ArrowUp className="h-3 w-3 ml-1" />
            ))}
        </BloombergButton>
      </div>

      {/* Main Content */}
      <div className="overflow-x-auto">
        <Table className="w-full border-separate border-spacing-0">
          <TableHeader>
            <TableRow className={`bg-[${colors.surface}]`}>
              <TableHead className="px-2 py-1 text-left font-bold">Market</TableHead>
              <TableHead className="px-2 py-1 text-center">Region</TableHead>
              <TableHead className="px-2 py-1 text-right">Hist Vol</TableHead>
              <TableHead className="px-2 py-1 text-right">Impl Vol</TableHead>
              <TableHead className="px-2 py-1 text-center">Trend</TableHead>
              <TableHead className="px-2 py-1 text-right">Vol Ratio</TableHead>
              <TableHead className="px-2 py-1 text-right">Daily Range</TableHead>
              <TableHead className="px-2 py-1 text-right hidden sm:table-cell">
                Weekly Range
              </TableHead>
              <TableHead className="px-2 py-1 text-center hidden md:table-cell">
                Vol Chart
              </TableHead>
              <TableHead className="px-2 py-1 text-right hidden md:table-cell">RSI</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredData.length === 0 ? (
              <TableRow>
                <TableCell colSpan={10} className="text-center py-4">
                  {volatilityData.length > 0
                    ? "No indices match the current filter criteria"
                    : "Volatility data is unavailable right now"}
                </TableCell>
              </TableRow>
            ) : (
              filteredData.map((item, index) => (
                <TableRow
                  key={`${item.id}-${index}`}
                  className={`border-b border-[${colors.border}] ${getVolatilityBgClass(item.historicalVol)}`}
                >
                  <TableCell className="px-2 py-1">
                    <div className="flex flex-col">
                      <span className={`text-[${colors.accent}] text-xs`}>{item.id}</span>
                      <span className={`text-[${colors.textSecondary}] text-xs`}>
                        {formatNumber(item.value)} (
                        {formatNumber(item.pctChange, { sign: true, suffix: "%" })})
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="px-2 py-1 text-center text-xs">{item.region}</TableCell>
                  <TableCell
                    className={`px-2 py-1 text-right text-xs ${getVolatilityColorClass(item.historicalVol)}`}
                  >
                    {formatNumber(item.historicalVol, { suffix: "%" })}
                  </TableCell>
                  <TableCell
                    className={`px-2 py-1 text-right text-xs ${item.impliedVol === null ? "" : getVolatilityColorClass(item.impliedVol)}`}
                  >
                    {formatNumber(item.impliedVol, { suffix: "%" })}
                  </TableCell>
                  <TableCell className="px-2 py-1 text-center">
                    {getTrendIcon(item.volTrend)}
                  </TableCell>
                  <TableCell className="px-2 py-1 text-right text-xs">
                    {formatNumber(item.volRatio, { suffix: "x" })}
                  </TableCell>
                  <TableCell className="px-2 py-1 text-right text-xs">
                    {formatNumber(item.dailyRange, { suffix: "%" })}
                  </TableCell>
                  <TableCell className="px-2 py-1 text-right text-xs hidden sm:table-cell">
                    {formatNumber(item.weeklyRange, { suffix: "%" })}
                  </TableCell>
                  <TableCell className="px-2 py-1 w-[100px] hidden md:table-cell">
                    <div className="flex justify-center">
                      <Sparkline
                        data1={[]}
                        data2={item.history}
                        width={80}
                        height={20}
                        color1={colors.sparklineGray}
                        color2={item.historicalVol >= 15 ? colors.negative : colors.positive}
                      />
                    </div>
                  </TableCell>
                  <TableCell className="px-2 py-1 text-right hidden md:table-cell">
                    <div className="w-16">
                      <Progress value={item.rsi} max={100} className="h-2" />
                      <div className="text-xs mt-1 text-right">{formatNumber(item.rsi)}</div>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
