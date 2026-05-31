'use client';

import { useState, useMemo, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { Activity, ChevronDown, MapPin, BarChart3, MessageSquare } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { getIndicators, getYears, getZoneAverages, getRanking, getTrends, getNationalAverage } from '@/lib/data-model';
import ChartsPanel from '@/components/ChartsPanel';
import ChatPanel from '@/components/ChatPanel';
import geojsonData from '@/data/nigeria_states.json';

// Dynamic import for Leaflet map (no SSR)
const NigeriaMap = dynamic(() => import('@/components/NigeriaMap'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full min-h-[350px] bg-gray-100 rounded-b-lg flex items-center justify-center" role="status" aria-label="Loading map">
      <div className="flex flex-col items-center gap-3 text-gray-400">
        <MapPin className="w-10 h-10 animate-pulse" />
        <span className="text-sm font-medium">Loading interactive map…</span>
        <Skeleton className="h-2 w-32 rounded-full" />
      </div>
    </div>
  ),
});

export default function DashboardClient() {
  const indicators = getIndicators();
  const years = getYears();
  const geojson = geojsonData;

  const [selectedIndicator, setSelectedIndicator] = useState(indicators[0]);
  const [selectedYear, setSelectedYear] = useState(years[years.length - 1]);
  const [selectedState, setSelectedState] = useState<string | null>(null);

  // Build state values map for the map coloring
  const stateValues = useMemo(() => {
    const ranking = getRanking(selectedIndicator, selectedYear);
    const map: Record<string, number> = {};
    for (const r of ranking) {
      map[r.state] = r.value;
    }
    return map;
  }, [selectedIndicator, selectedYear]);

  // Compute chart data
  const zoneAverages = useMemo(
    () => getZoneAverages(selectedIndicator, selectedYear),
    [selectedIndicator, selectedYear]
  );

  const topBottomStates = useMemo(() => {
    const ranking = getRanking(selectedIndicator, selectedYear);
    const top5 = ranking.slice(0, 5);
    const bottom5 = ranking.slice(-5).reverse();
    return [...top5, ...bottom5];
  }, [selectedIndicator, selectedYear]);

  const stateTrend = useMemo(() => {
    if (selectedState) {
      return getTrends(selectedIndicator, selectedState);
    }
    // Show national average trend
    return years.map((y) => ({
      year: y,
      value: getNationalAverage(selectedIndicator, y),
    }));
  }, [selectedIndicator, selectedState, years]);

  const handleStateSelect = useCallback((state: string) => {
    setSelectedState((prev) => (prev === state ? null : state));
  }, []);

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col" role="application" aria-label="Nigeria Health Dashboard">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 shadow-sm sticky top-0 z-50">
        <div className="max-w-[1600px] mx-auto px-3 sm:px-4 py-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <div className="flex items-center gap-3">
              <div
                className="w-9 h-9 sm:w-10 sm:h-10 bg-emerald-600 rounded-xl flex items-center justify-center shadow-sm"
                aria-hidden="true"
              >
                <Activity className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
              </div>
              <div>
                <h1 className="text-base sm:text-xl font-bold text-gray-900 leading-tight">
                  Nigeria Health Dashboard
                </h1>
                <p className="text-[11px] sm:text-xs text-gray-500 hidden xs:block">
                  AI-Powered Public Health Intelligence
                </p>
              </div>
            </div>

            {/* Controls */}
            <div className="flex items-center gap-2" role="group" aria-label="Dashboard controls">
              {/* Indicator Selector */}
              <div className="relative flex-1 sm:flex-none">
                <label htmlFor="indicator-select" className="sr-only">
                  Select health indicator
                </label>
                <select
                  id="indicator-select"
                  value={selectedIndicator}
                  onChange={(e) => setSelectedIndicator(e.target.value)}
                  className="appearance-none bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 pr-8 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent cursor-pointer w-full sm:min-w-[180px] sm:max-w-[280px]"
                  aria-label="Health indicator"
                >
                  {indicators.map((ind) => (
                    <option key={ind} value={ind}>
                      {ind}
                    </option>
                  ))}
                </select>
                <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" aria-hidden="true" />
              </div>

              {/* Year Selector */}
              <div className="relative">
                <label htmlFor="year-select" className="sr-only">
                  Select year
                </label>
                <select
                  id="year-select"
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(Number(e.target.value))}
                  className="appearance-none bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 pr-8 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent cursor-pointer"
                  aria-label="Year"
                >
                  {years.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
                <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" aria-hidden="true" />
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1600px] w-full mx-auto px-3 sm:px-4 py-3 sm:py-4">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-4 lg:gap-4">
          {/* Left: Map */}
          <section aria-label="Interactive health map" className="lg:row-span-2">
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
              <div className="px-4 py-2.5 border-b border-gray-100 flex items-center gap-2">
                <MapPin className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-gray-700">Interactive Health Map</h2>
                <span className="text-[10px] text-gray-400 ml-auto hidden sm:inline">
                  Click a state to select
                </span>
              </div>
              <div className="h-[350px] sm:h-[450px] lg:h-[calc(100vh-280px)] lg:min-h-[500px]">
                <NigeriaMap
                  geojson={geojson as never}
                  indicator={selectedIndicator}
                  year={selectedYear}
                  stateValues={stateValues}
                  selectedState={selectedState}
                  onStateSelect={handleStateSelect}
                />
              </div>
            </div>
          </section>

          {/* Right Top: Charts */}
          <section aria-label="Charts and analytics">
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
              <div className="px-4 py-2.5 border-b border-gray-100 flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-gray-700">Charts &amp; Analytics</h2>
              </div>
              <div className="p-3 sm:p-4 max-h-[500px] lg:max-h-[calc(50vh-120px)] overflow-y-auto scroll-smooth">
                <ChartsPanel
                  zoneAverages={zoneAverages}
                  topBottomStates={topBottomStates}
                  stateTrend={stateTrend}
                  indicator={selectedIndicator}
                  selectedState={selectedState}
                  year={selectedYear}
                />
              </div>
            </div>
          </section>

          {/* Right Bottom: Chat */}
          <section aria-label="AI chat assistant">
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
              <div className="px-4 py-2.5 border-b border-gray-100 flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-gray-700">AI Chat Assistant</h2>
              </div>
              <div className="h-[380px] sm:h-[400px]">
                <ChatPanel
                  selectedState={selectedState}
                  selectedIndicator={selectedIndicator}
                  selectedYear={selectedYear}
                />
              </div>
            </div>
          </section>
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-gray-200 py-3 mt-auto">
        <div className="max-w-[1600px] mx-auto px-3 sm:px-4 flex flex-col sm:flex-row items-center justify-between gap-1">
          <p className="text-[11px] sm:text-xs text-gray-400">
            © 2024 Nigeria Health Dashboard — Open Source
          </p>
          <p className="text-[11px] sm:text-xs text-gray-400">
            Programmatically curated data • 37 States • 15 Indicators • 2018–2024 • Works Offline
          </p>
        </div>
      </footer>
    </div>
  );
}
