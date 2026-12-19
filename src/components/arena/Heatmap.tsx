"use client";

import { useMemo, useState, useEffect } from "react";
import { LayoutGrid, BarChart3, TrendingUp } from "lucide-react";
import { HeatmapDay } from "@/types";
import { getLocalDateString } from "@/lib/dateUtils";

interface HeatmapProps {
  data: HeatmapDay[];
  onSelectDate?: (date: string, count: number) => void;
}

export default function Heatmap({ data, onSelectDate }: HeatmapProps) {
  const [mounted, setMounted] = useState(false);
  const [viewMode, setViewMode] = useState<"matrix" | "chart">("matrix");
  const [timeframe, setTimeframe] = useState<"16w" | "26w" | "52w">("52w");
  const [hoveredDay, setHoveredDay] = useState<{
    date: string;
    count: number;
  } | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const countMap = useMemo(() => {
    const map: Record<string, number> = {};
    data.forEach((d) => {
      const key = d.date.slice(0, 10);
      map[key] = (map[key] || 0) + d.count;
    });
    return map;
  }, [data]);

  const weekCount = useMemo(() => {
    if (timeframe === "16w") return 16;
    if (timeframe === "26w") return 26;
    return 52;
  }, [timeframe]);

  const totalDays = weekCount * 7;

  const days = useMemo(() => {
    if (!mounted) return [];
    const arr = [];
    const today = new Date();
    for (let i = totalDays - 1; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const iso = getLocalDateString(d);
      arr.push({
        date: iso,
        count: countMap[iso] || 0,
      });
    }
    return arr;
  }, [countMap, mounted, totalDays]);

  // Last 14 days for the Velocity Chart
  const last14Days = useMemo(() => {
    if (!mounted) return [];
    const arr = [];
    const today = new Date();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const iso = getLocalDateString(d);
      arr.push({
        date: iso,
        dayName: d.toLocaleDateString("en-US", { weekday: "short" }),
        shortDate: iso.slice(5),
        count: countMap[iso] || 0,
      });
    }
    return arr;
  }, [countMap, mounted]);

  const maxChartCount = useMemo(() => {
    const maxVal = Math.max(...last14Days.map((d) => d.count), 0);
    return Math.max(maxVal, 4);
  }, [last14Days]);

  const totalSolved = useMemo(() => {
    return data.reduce((acc, curr) => acc + curr.count, 0);
  }, [data]);

  const last14Total = useMemo(() => {
    return last14Days.reduce((acc, d) => acc + d.count, 0);
  }, [last14Days]);

  const getCellStyle = (count: number): React.CSSProperties => {
    if (count === 0) return { backgroundColor: "var(--heatmap-0)" };
    if (count === 1) return { backgroundColor: "var(--heatmap-1)" };
    if (count === 2) return { backgroundColor: "var(--heatmap-2)" };
    if (count <= 4) return { backgroundColor: "var(--heatmap-3)" };
    return { backgroundColor: "var(--heatmap-4)" };
  };

  return (
    <div className="bg-surface border border-border-subtle rounded-lg p-5 relative font-mono">
      {/* Header with View Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-sm font-semibold text-foreground">
              {viewMode === "matrix"
                ? "Execution Matrix"
                : "Problem Velocity"}
            </h3>
            <span className="text-[10px] text-muted-foreground bg-surface-muted border border-border-subtle px-2 py-0.5 rounded-md font-medium tabular-nums">
              {viewMode === "matrix"
                ? timeframe === "16w"
                  ? "16W"
                  : timeframe === "26w"
                    ? "26W"
                    : "52W"
                : "14D"}
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-1 min-h-[1rem] tabular-nums">
            {hoveredDay ? (
              <span className="text-foreground font-medium">
                {hoveredDay.date}:{" "}
                <span className="text-accent">
                  {hoveredDay.count} problem
                  {hoveredDay.count !== 1 ? "s" : ""}
                </span>{" "}
                solved
              </span>
            ) : viewMode === "matrix" ? (
              timeframe === "52w" ? (
                "Full year (52 weeks) of coding consistency"
              ) : timeframe === "26w" ? (
                "Last 26 weeks (6 months) of consistency"
              ) : (
                "Last 16 weeks of coding consistency"
              )
            ) : (
              `Last 14 days: ${last14Total} solved`
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto shrink-0">
          {/* Timeframe Range Selector (Matrix Mode) */}
          {viewMode === "matrix" && (
            <div className="flex items-center bg-surface-muted p-0.5 rounded-md border border-border-subtle text-[11px]">
              {(
                [
                  { id: "16w", label: "16W", title: "16 Weeks (~4 Months)" },
                  { id: "26w", label: "26W", title: "26 Weeks (6 Months)" },
                  { id: "52w", label: "52W", title: "52 Weeks (1 Full Year)" },
                ] as const
              ).map((tf) => (
                <button
                  key={tf.id}
                  type="button"
                  onClick={() => setTimeframe(tf.id)}
                  className={`px-2 py-1 rounded transition-colors cursor-pointer tabular-nums ${
                    timeframe === tf.id
                      ? "bg-surface text-foreground font-semibold border border-border-subtle"
                      : "text-muted-foreground hover:text-foreground border border-transparent"
                  }`}
                  title={tf.title}
                >
                  {tf.label}
                </button>
              ))}
            </div>
          )}

          {/* View Mode Toggle Buttons */}
          <div className="flex items-center bg-surface-muted p-0.5 rounded-md border border-border-subtle text-xs">
            <button
              type="button"
              onClick={() => setViewMode("matrix")}
              className={`flex items-center gap-1 px-2 py-1 rounded transition-colors cursor-pointer ${
                viewMode === "matrix"
                  ? "bg-surface text-foreground font-semibold border border-border-subtle"
                  : "text-muted-foreground hover:text-foreground border border-transparent"
              }`}
              title="Matrix View"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span className="hidden xs:inline">Matrix</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("chart")}
              className={`flex items-center gap-1 px-2 py-1 rounded transition-colors cursor-pointer ${
                viewMode === "chart"
                  ? "bg-surface text-foreground font-semibold border border-border-subtle"
                  : "text-muted-foreground hover:text-foreground border border-transparent"
              }`}
              title="Velocity Chart View"
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span className="hidden xs:inline">Chart</span>
            </button>
          </div>

          <div className="flex items-baseline gap-1 pl-2 border-l border-border-subtle tabular-nums">
            <span className="text-xl font-bold text-foreground">
              {totalSolved}
            </span>
            <span className="text-[11px] text-muted-foreground">solved</span>
          </div>
        </div>
      </div>

      {/* VIEW 1: RESPONSIVE MATRIX VIEW (No horizontal scrollbar on desktop) */}
      {viewMode === "matrix" && (
        <>
          <div className="overflow-x-auto scrollbar-none sm:overflow-visible py-1">
            <div
              className="grid grid-flow-col grid-rows-7 gap-[3px] min-w-[540px] sm:min-w-0 w-full"
              style={{
                gridTemplateColumns: `repeat(${weekCount}, minmax(0, 1fr))`,
              }}
              onMouseLeave={() => setHoveredDay(null)}
            >
              {mounted
                ? days.map((d) => (
                    <button
                      key={d.date}
                      type="button"
                      onMouseEnter={() => setHoveredDay(d)}
                      onFocus={() => setHoveredDay(d)}
                      onBlur={() => setHoveredDay(null)}
                      onClick={() =>
                        onSelectDate && onSelectDate(d.date, d.count)
                      }
                      aria-label={`${d.date}: ${d.count} problem${d.count !== 1 ? "s" : ""} solved`}
                      style={getCellStyle(d.count)}
                      className="w-full aspect-square rounded-[2px] border border-transparent hover:border-foreground/50 transition-colors cursor-pointer"
                    />
                  ))
                : Array.from({ length: totalDays }).map((_, idx) => (
                    <div
                      key={idx}
                      style={{ backgroundColor: "var(--heatmap-0)" }}
                      className="w-full aspect-square rounded-[2px]"
                    />
                  ))}
            </div>
          </div>

          <div className="flex items-center justify-between mt-3 pt-3 border-t border-border-subtle text-[11px] text-muted-foreground tabular-nums">
            <span>
              {timeframe === "16w"
                ? "16 weeks ago"
                : timeframe === "26w"
                  ? "6 months ago"
                  : "1 year ago"}
            </span>
            <div className="flex items-center gap-1">
              <span className="mr-1">Less</span>
              {[0, 1, 2, 3, 5].map((lvl) => (
                <div
                  key={lvl}
                  style={getCellStyle(lvl)}
                  className="w-2.5 h-2.5 rounded-[2px] border border-border-subtle"
                />
              ))}
              <span className="ml-1">More</span>
            </div>
            <span>Today</span>
          </div>
        </>
      )}

      {/* VIEW 2: VELOCITY CHART VIEW */}
      {viewMode === "chart" && (
        <div className="space-y-4 pt-1">
          {/* Quick Velocity KPI Pills */}
          <div className="grid grid-cols-3 gap-2.5 text-center tabular-nums">
            <div className="bg-surface-muted border border-border-subtle p-2.5 rounded-md">
              <span className="text-[10px] text-muted-foreground block">
                14-Day Solves
              </span>
              <span className="text-lg font-semibold text-foreground">
                {last14Total}
              </span>
            </div>
            <div className="bg-surface-muted border border-border-subtle p-2.5 rounded-md">
              <span className="text-[10px] text-muted-foreground block">
                Active Days
              </span>
              <span className="text-lg font-semibold text-accent">
                {last14Days.filter((d) => d.count > 0).length}/14
              </span>
            </div>
            <div className="bg-surface-muted border border-border-subtle p-2.5 rounded-md">
              <span className="text-[10px] text-muted-foreground block">
                Peak / Day
              </span>
              <span className="text-lg font-semibold text-foreground">
                {Math.max(...last14Days.map((d) => d.count), 0)}
              </span>
            </div>
          </div>

          {/* Flat Bar Chart */}
          <div className="h-44 w-full flex items-end justify-between gap-1.5 pt-4 px-1">
            {last14Days.map((d) => {
              const heightPct = Math.max(
                Math.round((d.count / maxChartCount) * 100),
                d.count > 0 ? 12 : 4,
              );
              return (
                <div
                  key={d.date}
                  className="flex-1 flex flex-col items-center h-full justify-end group cursor-pointer"
                  onMouseEnter={() => setHoveredDay(d)}
                  onMouseLeave={() => setHoveredDay(null)}
                  onClick={() => onSelectDate && onSelectDate(d.date, d.count)}
                >
                  <span className="text-[10px] text-foreground font-medium mb-1 opacity-0 group-hover:opacity-100 transition-opacity tabular-nums">
                    {d.count > 0 ? d.count : ""}
                  </span>
                  <div className="w-full max-w-[24px] bg-surface-muted rounded-t-sm overflow-hidden h-32 flex items-end">
                    <div
                      className={`w-full rounded-t-sm transition-all duration-300 ${
                        d.count > 0
                          ? "bg-accent"
                          : "bg-border-subtle"
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span className="text-[9px] text-muted-foreground mt-2 truncate max-w-[32px] tabular-nums">
                    {d.shortDate}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="text-[11px] text-muted-foreground flex items-center justify-between pt-3 border-t border-border-subtle">
            <span>Hover on bars for daily breakdown</span>
            <span className="text-accent flex items-center gap-1 font-medium">
              <TrendingUp className="w-3.5 h-3.5" /> 14-day momentum
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
