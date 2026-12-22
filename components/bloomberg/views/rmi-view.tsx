"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAtom } from "jotai";
import { ArrowLeft } from "lucide-react";
import { useEffect } from "react";
import {
  currentViewAtom,
  isDarkModeAtom,
  rmiBenchmarkIndexAtom,
  rmiSelectedRegionAtom,
  rmiSelectedSecurityAtom,
} from "../atoms";
import { BloombergButton } from "../core/bloomberg-button";
import { useMarketDataQuery } from "../hooks/useMarketDataQuery";
import { useRmiSeries } from "../hooks/useRmiSeries";
import { formatNumber, signColor } from "../lib/format";
import { bloombergColors } from "../lib/theme-config";
import type { MarketItem } from "../types";
import { AiMarketAnalysis } from "../ui/ai-market-analysis";
import { RmiChart } from "../ui/rmi-chart";

export function RmiView() {
  // Global state
  const [isDarkMode] = useAtom(isDarkModeAtom);
  const [, setCurrentView] = useAtom(currentViewAtom);
  const colors = isDarkMode ? bloombergColors.dark : bloombergColors.light;
  const { marketData, isLoading, refreshData } = useMarketDataQuery();

  // RMI-specific state
  const [selectedRegion, setSelectedRegion] = useAtom(rmiSelectedRegionAtom);
  const [selectedSecurity, setSelectedSecurity] = useAtom(rmiSelectedSecurityAtom);
  const [benchmarkIndex, setBenchmarkIndex] = useAtom(rmiBenchmarkIndexAtom);

  // Get all available securities for the selected region
  const securities: MarketItem[] = marketData?.[selectedRegion] ?? [];
  const allIndices: MarketItem[] = marketData
    ? [...marketData.americas, ...marketData.emea, ...marketData.asiaPacific]
    : [];

  // Table and analysis always use daily closes, whatever range the chart shows
  const { data: history } = useRmiSeries(selectedSecurity, benchmarkIndex, "3M");
  const historyPoints = history?.points ?? [];
  const currentRmi = historyPoints.at(-1)?.rmi;
  const recentRows = historyPoints
    .map((point, i) => ({
      ...point,
      change: i > 0 ? point.rmi - historyPoints[i - 1].rmi : null,
    }))
    .slice(-10)
    .reverse();

  // Keep the selection valid: a security of this region, and a different benchmark
  useEffect(() => {
    if (!marketData) return;
    const ids = marketData[selectedRegion].map((item) => item.id);
    if (!ids.includes(selectedSecurity)) {
      setSelectedSecurity(ids[0]);
      return;
    }
    if (!benchmarkIndex || benchmarkIndex === selectedSecurity) {
      setBenchmarkIndex(selectedSecurity === "S&P 500" ? "DOW JONES" : "S&P 500");
    }
  }, [
    marketData,
    selectedRegion,
    selectedSecurity,
    benchmarkIndex,
    setSelectedSecurity,
    setBenchmarkIndex,
  ]);

  // Handle back button click
  const handleBack = () => {
    setCurrentView("market");
  };

  // Handle loading state
  if (isLoading) {
    return (
      <div className="p-4" style={{ backgroundColor: colors.background }}>
        <h2 className="text-lg font-bold mb-4">Relative Market Index</h2>
        <Skeleton className="h-[400px] w-full" />
      </div>
    );
  }

  // Handle error state
  if (!marketData) {
    return (
      <div className="p-4" style={{ backgroundColor: colors.background, color: colors.text }}>
        <h2 className="text-lg font-bold mb-4">Relative Market Index</h2>
        <div className="p-4 border rounded-sm" style={{ borderColor: colors.border }}>
          <p>Error loading market data. Please try again later.</p>
          <BloombergButton color="accent" className="mt-4" onClick={() => refreshData()}>
            RETRY
          </BloombergButton>
        </div>
      </div>
    );
  }

  // Find the selected security and benchmark
  const selectedSecurityData = securities.find((item: MarketItem) => item.id === selectedSecurity);
  const benchmarkData = allIndices.find((item: MarketItem) => item.id === benchmarkIndex);

  // Only state what the data supports
  const insights: string[] = [];
  if (selectedSecurityData && benchmarkData) {
    if (currentRmi !== undefined) {
      const lead = currentRmi - 100;
      insights.push(
        `RMI over the last 3 months is ${currentRmi.toFixed(2)}: ${selectedSecurityData.id} ${
          lead >= 0 ? "outperformed" : "underperformed"
        } ${benchmarkData.id} by ${Math.abs(lead).toFixed(2)}%.`
      );
    }
    const securityVol = selectedSecurityData.volatility?.historicalVol;
    const benchmarkVol = benchmarkData.volatility?.historicalVol;
    if (securityVol !== undefined && benchmarkVol !== undefined) {
      insights.push(
        `Annualized 20-day volatility: ${securityVol.toFixed(2)}% against ${benchmarkVol.toFixed(2)}% for the benchmark.`
      );
    }
    if (selectedSecurityData.ytd !== null && benchmarkData.ytd !== null) {
      insights.push(
        `Year-to-date return: ${selectedSecurityData.ytd.toFixed(2)}% against ${benchmarkData.ytd.toFixed(2)}% for the benchmark, each in its own currency.`
      );
    }
  }

  return (
    <div className="p-4" style={{ backgroundColor: colors.background, color: colors.text }}>
      <div className="flex justify-between items-center mb-4">
        <div className="flex items-center gap-3">
          <BloombergButton color="red" onClick={handleBack} className="flex items-center gap-1">
            <ArrowLeft className="h-3 w-3" />
            BACK
          </BloombergButton>
          <h2 className="text-lg font-bold">Relative Market Index</h2>
        </div>

        <div className="flex items-center gap-4">
          <div>
            <label htmlFor="region-select" className="block text-xs mb-1">
              Region
            </label>
            <Select
              value={selectedRegion}
              onValueChange={(value) =>
                setSelectedRegion(value as "americas" | "emea" | "asiaPacific")
              }
            >
              <SelectTrigger
                id="region-select"
                className="w-[180px] h-8 text-xs font-mono rounded-none border focus:ring-0 focus:ring-offset-0"
                style={{
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  color: colors.text,
                }}
              >
                <SelectValue placeholder="Select region" />
              </SelectTrigger>
              <SelectContent
                className="rounded-none border font-mono text-xs"
                style={{
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  color: colors.text,
                }}
              >
                <SelectItem
                  value="americas"
                  className="rounded-none focus:bg-[#333333] focus:text-white"
                >
                  AMERICAS
                </SelectItem>
                <SelectItem
                  value="emea"
                  className="rounded-none focus:bg-[#333333] focus:text-white"
                >
                  EMEA
                </SelectItem>
                <SelectItem
                  value="asiaPacific"
                  className="rounded-none focus:bg-[#333333] focus:text-white"
                >
                  ASIA PACIFIC
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <label htmlFor="security-select" className="block text-xs mb-1">
              Security
            </label>
            <Select value={selectedSecurity} onValueChange={setSelectedSecurity}>
              <SelectTrigger
                id="security-select"
                className="w-[180px] h-8 text-xs font-mono rounded-none border focus:ring-0 focus:ring-offset-0"
                style={{
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  color: colors.text,
                }}
              >
                <SelectValue placeholder="Select security" />
              </SelectTrigger>
              <SelectContent
                className="rounded-none border font-mono text-xs max-h-[200px]"
                style={{
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  color: colors.text,
                }}
              >
                {securities.map((item: MarketItem) => (
                  <SelectItem
                    key={item.id}
                    value={item.id}
                    className="rounded-none focus:bg-[#333333] focus:text-white"
                  >
                    {item.id}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <label htmlFor="benchmark-select" className="block text-xs mb-1">
              Benchmark
            </label>
            <Select value={benchmarkIndex} onValueChange={setBenchmarkIndex}>
              <SelectTrigger
                id="benchmark-select"
                className="w-[180px] h-8 text-xs font-mono rounded-none border focus:ring-0 focus:ring-offset-0"
                style={{
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  color: colors.text,
                }}
              >
                <SelectValue placeholder="Select benchmark" />
              </SelectTrigger>
              <SelectContent
                className="rounded-none border font-mono text-xs max-h-[200px]"
                style={{
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  color: colors.text,
                }}
              >
                {allIndices
                  .filter((item: MarketItem) => item.id !== selectedSecurity)
                  .map((item: MarketItem) => (
                    <SelectItem
                      key={item.id}
                      value={item.id}
                      className="rounded-none focus:bg-[#333333] focus:text-white"
                    >
                      {item.id}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      <Tabs defaultValue="chart" className="w-full">
        <TabsList
          className="mb-4 w-full flex h-8 rounded-none border-b border-[#333333] bg-transparent p-0 font-mono text-xs"
          style={{ borderColor: colors.border }}
        >
          <TabsTrigger
            value="chart"
            className="flex-1 rounded-none border-r data-[state=active]:bg-[#1e1e1e] data-[state=active]:text-[#ff9900] data-[state=active]:shadow-none px-3 py-1 h-full ring-offset-0"
            style={{
              borderColor: colors.border,
              backgroundColor: colors.surface,
              color: colors.text,
            }}
          >
            CHART
          </TabsTrigger>
          <TabsTrigger
            value="table"
            className="flex-1 rounded-none border-r data-[state=active]:bg-[#1e1e1e] data-[state=active]:text-[#ff9900] data-[state=active]:shadow-none px-3 py-1 h-full ring-offset-0"
            style={{
              borderColor: colors.border,
              backgroundColor: colors.surface,
              color: colors.text,
            }}
          >
            TABLE
          </TabsTrigger>
          <TabsTrigger
            value="analysis"
            className="flex-1 rounded-none data-[state=active]:bg-[#1e1e1e] data-[state=active]:text-[#ff9900] data-[state=active]:shadow-none px-3 py-1 h-full ring-offset-0"
            style={{
              backgroundColor: colors.surface,
              color: colors.text,
            }}
          >
            ANALYSIS
          </TabsTrigger>
        </TabsList>

        <TabsContent value="chart" className="space-y-4">
          {selectedSecurityData && (
            <RmiChart
              marketItem={selectedSecurityData}
              benchmarkItem={benchmarkData ?? undefined}
              height={400}
            />
          )}

          <div className="grid grid-cols-2 gap-4">
            <div
              className="p-4 border rounded-sm"
              style={{ borderColor: colors.border, backgroundColor: colors.surface }}
            >
              <h3 className="text-sm font-bold mb-2">Security Details</h3>
              {selectedSecurityData && (
                <table className="w-full text-xs">
                  <tbody>
                    <tr>
                      <td className="py-1 font-medium">ID:</td>
                      <td>{selectedSecurityData.id}</td>
                    </tr>
                    <tr>
                      <td className="py-1 font-medium">Value:</td>
                      <td>{formatNumber(selectedSecurityData.value)}</td>
                    </tr>
                    <tr>
                      <td className="py-1 font-medium">Change:</td>
                      <td style={{ color: signColor(selectedSecurityData.change, colors) }}>
                        {formatNumber(selectedSecurityData.change)} (
                        {formatNumber(selectedSecurityData.pctChange, { suffix: "%" })})
                      </td>
                    </tr>
                    <tr>
                      <td className="py-1 font-medium">YTD:</td>
                      <td>{formatNumber(selectedSecurityData.ytd, { suffix: "%" })}</td>
                    </tr>
                    <tr>
                      <td className="py-1 font-medium">RMI (3M):</td>
                      <td>{formatNumber(currentRmi)}</td>
                    </tr>
                  </tbody>
                </table>
              )}
            </div>

            <div
              className="p-4 border rounded-sm"
              style={{ borderColor: colors.border, backgroundColor: colors.surface }}
            >
              <h3 className="text-sm font-bold mb-2">Benchmark Details</h3>
              {benchmarkData && (
                <table className="w-full text-xs">
                  <tbody>
                    <tr>
                      <td className="py-1 font-medium">ID:</td>
                      <td>{benchmarkData?.id}</td>
                    </tr>
                    <tr>
                      <td className="py-1 font-medium">Value:</td>
                      <td>{formatNumber(benchmarkData.value)}</td>
                    </tr>
                    <tr>
                      <td className="py-1 font-medium">Change:</td>
                      <td style={{ color: signColor(benchmarkData.change, colors) }}>
                        {formatNumber(benchmarkData.change)} (
                        {formatNumber(benchmarkData.pctChange, { suffix: "%" })})
                      </td>
                    </tr>
                    <tr>
                      <td className="py-1 font-medium">YTD:</td>
                      <td>{formatNumber(benchmarkData.ytd, { suffix: "%" })}</td>
                    </tr>
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="table" className="space-y-4">
          <div
            className="p-4 border rounded-sm"
            style={{ borderColor: colors.border, backgroundColor: colors.surface }}
          >
            <h3 className="text-sm font-bold mb-2">RMI Historical Data</h3>
            <p className="text-xs mb-4">
              Historical RMI values comparing {selectedSecurityData?.id} to{" "}
              {benchmarkData?.id ?? "N/A"}
            </p>

            <table className="w-full text-xs">
              <thead>
                <tr className="border-b" style={{ borderColor: colors.border }}>
                  <th className="py-2 text-left">Date</th>
                  <th className="py-2 text-right">{selectedSecurityData?.id}</th>
                  <th className="py-2 text-right">{benchmarkData?.id ?? "BENCHMARK"}</th>
                  <th className="py-2 text-right">RMI</th>
                  <th className="py-2 text-right">Change</th>
                </tr>
              </thead>
              <tbody>
                {recentRows.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-4 text-center">
                      Price history is unavailable
                    </td>
                  </tr>
                )}
                {recentRows.map((row) => (
                  <tr key={row.time} className="border-b" style={{ borderColor: colors.border }}>
                    <td className="py-2">
                      {new Date(row.time).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        timeZone: "UTC",
                      })}
                    </td>
                    <td className="py-2 text-right">{formatNumber(row.value)}</td>
                    <td className="py-2 text-right">{formatNumber(row.benchmark)}</td>
                    <td className="py-2 text-right">{formatNumber(row.rmi)}</td>
                    <td
                      className="py-2 text-right"
                      style={{ color: signColor(row.change, colors) }}
                    >
                      {formatNumber(row.change, { sign: true })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </TabsContent>

        <TabsContent value="analysis" className="space-y-4">
          <div
            className="p-4 border rounded-sm"
            style={{ borderColor: colors.border, backgroundColor: colors.surface }}
          >
            <h3 className="text-sm font-bold mb-2">RMI Analysis</h3>
            <p className="text-xs mb-4">
              The Relative Market Index (RMI) measures the performance of {selectedSecurityData?.id}{" "}
              relative to {benchmarkData?.id}.
            </p>

            <h4 className="text-xs font-bold mt-4 mb-2">Key Insights</h4>
            <ul className="list-disc pl-5 text-xs space-y-2">
              {insights.map((insight) => (
                <li key={insight}>{insight}</li>
              ))}
              {insights.length === 0 && <li>Not enough data for this pair right now.</li>}
            </ul>

            <h4 className="text-xs font-bold mt-4 mb-2">Correlation Analysis</h4>
            <div className="h-4 w-full bg-gray-200 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${Math.abs(history?.correlation ?? 0) * 100}%`,
                  backgroundColor: colors.accent,
                }}
              />
            </div>
            <p className="text-xs mt-1">
              Correlation of daily returns, last 3 months: {formatNumber(history?.correlation)}
            </p>
          </div>

          {/* AI Market Analysis */}
          <AiMarketAnalysis
            selectedSecurity={selectedSecurityData}
            benchmarkSecurity={benchmarkData}
            colors={colors}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
