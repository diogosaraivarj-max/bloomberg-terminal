"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ExternalLink, RefreshCw } from "lucide-react";
import { type FormEvent, useState } from "react";
import { fetchNews } from "../api/market-data";
import { BloombergButton } from "../core/bloomberg-button";
import { bloombergColors } from "../lib/theme-config";

interface NewsViewProps {
  isDarkMode: boolean;
  onBack: () => void;
}

export default function NewsView({ isDarkMode, onBack }: NewsViewProps) {
  const [searchTerm, setSearchTerm] = useState("market");
  const [query, setQuery] = useState("market");

  const colors = isDarkMode ? bloombergColors.dark : bloombergColors.light;

  const {
    data: news = [],
    isFetching: isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["news", query],
    queryFn: () => fetchNews(query),
    staleTime: 60000,
    refetchOnWindowFocus: false,
  });

  const handleSearch = (event: FormEvent) => {
    event.preventDefault();
    const term = searchTerm.trim() || "market";
    if (term === query) refetch();
    else setQuery(term);
  };

  return (
    <div className={`min-h-screen font-mono bg-[${colors.background}] text-[${colors.text}]`}>
      {/* Header */}
      <div className={`flex items-center gap-2 bg-[${colors.surface}] px-2 py-1`}>
        <BloombergButton color="default" onClick={onBack}>
          <ArrowLeft className="h-3 w-3 mr-1" />
          BACK
        </BloombergButton>
        <span className="text-sm font-bold">NEWS</span>
        <form onSubmit={handleSearch} className="ml-auto flex items-center gap-2">
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className={`px-2 py-1 text-xs bg-[${colors.background}] border border-[${colors.border}] rounded-none`}
            placeholder="Search news..."
          />
          <BloombergButton color="accent" type="submit" disabled={isLoading}>
            {isLoading ? <RefreshCw className="h-3 w-3 animate-spin" /> : "SEARCH"}
          </BloombergButton>
        </form>
      </div>

      {/* News Content */}
      <div className="p-2">
        {error && (
          <div role="alert" className="mb-4 p-2 bg-red-700 text-white text-xs">
            {error.message}
          </div>
        )}
        {news.length === 0 && isLoading ? (
          <div className="text-center py-8">Loading news...</div>
        ) : news.length === 0 && !error ? (
          <div className="text-center py-8">No news articles found</div>
        ) : (
          <div className="space-y-4">
            {news.map((item) => (
              <div
                key={item.title + item.url}
                className={`p-3 border border-[${colors.border}] bg-[${colors.surface}]`}
              >
                <div className="flex justify-between items-start mb-2">
                  <h3 className={`text-sm font-bold text-[${colors.accent}]`}>{item.title}</h3>
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-500 hover:underline"
                  >
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
                {item.summary && <p className="text-xs mb-2">{item.summary}</p>}
                <div className="flex justify-between text-xs text-gray-500">
                  <span>{item.source}</span>
                  <span>{item.publishedAt && new Date(item.publishedAt).toLocaleString()}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
