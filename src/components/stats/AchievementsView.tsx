"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import confetti from "canvas-confetti";
import {
  Award,
  Flame,
  Trophy,
  BarChart2,
  Clock,
  RefreshCw,
  CheckCircle2,
} from "lucide-react";
import {
  UserStats,
  FocusStats,
  CodingAnalytics,
  CodingSyncResult,
} from "@/types";
import { api } from "@/lib/api";
import { getLocalDateString } from "@/lib/dateUtils";
import { STORAGE_KEYS, getLocal, setLocal } from "@/lib/storage";
import {
  BadgeItem,
  buildBadges,
  hasLateNightActivity,
} from "./badgeUtils";
import BadgeCelebrationModal from "./BadgeCelebrationModal";
import AllBadgesModal from "./AllBadgesModal";

interface Props {
  stats: UserStats | null;
  totalSolved: number;
  onRefreshDashboard?: () => Promise<void>;
}

export type { BadgeItem };

export default function AchievementsView({
  stats,
  totalSolved,
  onRefreshDashboard,
}: Props) {
  const level = stats?.level ?? 1;
  const xp = stats?.xp ?? 0;
  const streak = stats?.current_streak_days ?? 0;
  const currentLevelProgress = xp % 300;

  // Analytics & Stats State
  const [focusStats, setFocusStats] = useState<FocusStats | null>(null);
  const [codingAnalytics, setCodingAnalytics] =
    useState<CodingAnalytics | null>(null);
  const [, setLoadingAnalytics] = useState(true);

  // LeetCode Sync State
  const [lcUsername, setLcUsername] = useState("");
  const [syncingLc, setSyncingLc] = useState(false);
  const [lcResult, setLcResult] = useState<CodingSyncResult | null>(null);
  const [lcError, setLcError] = useState<string | null>(null);

  // Codeforces Sync State
  const [cfHandle, setCfHandle] = useState("");
  const [syncingCf, setSyncingCf] = useState(false);
  const [cfResult, setCfResult] = useState<CodingSyncResult | null>(null);
  const [cfError, setCfError] = useState<string | null>(null);

  // Breakdown View Mode: "logged" (Arena Logs) vs "profiles" (Live Profiles)
  const [breakdownView, setBreakdownView] = useState<"logged" | "profiles">(
    "logged",
  );

  // Badge Celebration Modal State
  const [celebratingBadge, setCelebratingBadge] = useState<BadgeItem | null>(
    null,
  );

  // All Badges Explorer Modal State
  const [showAllBadgesModal, setShowAllBadgesModal] = useState(false);
  const [badgeCategoryFilter, setBadgeCategoryFilter] = useState<string>("All");
  const [badgeSearchQuery, setBadgeSearchQuery] = useState("");
  const [badgeStatusFilter, setBadgeStatusFilter] = useState<
    "all" | "unlocked" | "locked"
  >("all");
  const [cachedTodayMins, setCachedTodayMins] = useState(0);
  const [localTotalCompleted, setLocalTotalCompleted] = useState(0);

  const loadStatsData = useCallback(async () => {
    setLoadingAnalytics(true);
    try {
      const [f, c] = await Promise.all([
        api.getFocusStats(7),
        api.getCodingAnalytics(),
      ]);
      setFocusStats(f);
      setCodingAnalytics(c);
    } catch (err) {
      console.error("Failed to load stats analytics:", err);
    } finally {
      setLoadingAnalytics(false);
    }
  }, []);

  // Load saved handles, fetch stats on mount, and trigger background auto-sync
  useEffect(() => {
    let savedLc = "";
    let savedCf = "";
    if (typeof window !== "undefined") {
      const savedLcRes = getLocal<CodingSyncResult | null>(STORAGE_KEYS.LC_RESULT, null);
      if (savedLcRes) setLcResult(savedLcRes);

      const savedCfRes = getLocal<CodingSyncResult | null>(STORAGE_KEYS.CF_RESULT, null);
      if (savedCfRes) setCfResult(savedCfRes);

      const rawTotal = getLocal<string | number>(STORAGE_KEYS.FOCUS_TOTAL_COMPLETED_MINS, "0");
      const totalMins = typeof rawTotal === "number" ? rawTotal : parseInt(rawTotal || "0", 10);
      setLocalTotalCompleted(isNaN(totalMins) ? 0 : totalMins);

      savedLc = getLocal<string>(STORAGE_KEYS.LC_HANDLE, "");
      savedCf = getLocal<string>(STORAGE_KEYS.CF_HANDLE, "");
      if (savedLc) setLcUsername(savedLc);
      if (savedCf) setCfHandle(savedCf);

      const todayStr = getLocalDateString();
      const rawToday =
        localStorage.getItem(`${STORAGE_KEYS.FOCUS_TODAY_PREFIX}${todayStr}`) ||
        localStorage.getItem(`streakflow_focus_mins_${todayStr}`) ||
        "0";
      const val = parseInt(rawToday, 10);
      setCachedTodayMins(isNaN(val) ? 0 : val);
    }

    loadStatsData().then(() => {
      // Auto-sync in background if handles exist
      if (savedLc) {
        setSyncingLc(true);
        api
          .syncLeetCode(savedLc)
          .then((res) => {
            setLcResult(res);
            if (typeof window !== "undefined") {
              setLocal(STORAGE_KEYS.LC_RESULT, res);
            }
            loadStatsData();
          })
          .catch((err) => {
            console.warn("Background LeetCode auto-sync:", err);
          })
          .finally(() => setSyncingLc(false));
      }
      if (savedCf) {
        setSyncingCf(true);
        api
          .syncCodeforces(savedCf)
          .then((res) => {
            setCfResult(res);
            if (typeof window !== "undefined") {
              setLocal(STORAGE_KEYS.CF_RESULT, res);
            }
            loadStatsData();
          })
          .catch((err) => {
            console.warn("Background Codeforces auto-sync:", err);
          })
          .finally(() => setSyncingCf(false));
      }
    });

    const handleFocusCompleted = () => {
      loadStatsData();
      if (typeof window !== "undefined") {
        const todayStr = getLocalDateString();
        const rawToday =
          localStorage.getItem(`${STORAGE_KEYS.FOCUS_TODAY_PREFIX}${todayStr}`) ||
          localStorage.getItem(`streakflow_focus_mins_${todayStr}`) ||
          "0";
        const val = parseInt(rawToday, 10);
        setCachedTodayMins(isNaN(val) ? 0 : val);

        const rawTotal = getLocal<string | number>(STORAGE_KEYS.FOCUS_TOTAL_COMPLETED_MINS, "0");
        const totalMins = typeof rawTotal === "number" ? rawTotal : parseInt(rawTotal || "0", 10);
        setLocalTotalCompleted(isNaN(totalMins) ? 0 : totalMins);
      }
    };

    const handleDataReset = () => {
      setCachedTodayMins(0);
      setLocalTotalCompleted(0);
      setFocusStats({
        total_focus_minutes: 0,
        today_focus_minutes: 0,
        total_sessions: 0,
        daily_stats: [],
      });
      loadStatsData();
    };

    const handleHandlesUpdated = (e: Event) => {
      const custom = e as CustomEvent<{ lcHandle?: string; cfHandle?: string }>;
      const nextLc =
        custom.detail?.lcHandle !== undefined
          ? custom.detail.lcHandle
          : typeof window !== "undefined"
            ? getLocal<string>(STORAGE_KEYS.LC_HANDLE, "")
            : "";
      const nextCf =
        custom.detail?.cfHandle !== undefined
          ? custom.detail.cfHandle
          : typeof window !== "undefined"
            ? getLocal<string>(STORAGE_KEYS.CF_HANDLE, "")
            : "";

      if (nextLc !== undefined) setLcUsername(nextLc);
      if (nextCf !== undefined) setCfHandle(nextCf);

      if (nextLc) {
        setSyncingLc(true);
        api
          .syncLeetCode(nextLc)
          .then((res) => {
            setLcResult(res);
            loadStatsData();
            if (onRefreshDashboard) onRefreshDashboard();
          })
          .catch((err) => console.warn("LeetCode auto-sync error:", err))
          .finally(() => setSyncingLc(false));
      }
      if (nextCf) {
        setSyncingCf(true);
        api
          .syncCodeforces(nextCf)
          .then((res) => {
            setCfResult(res);
            loadStatsData();
            if (onRefreshDashboard) onRefreshDashboard();
          })
          .catch((err) => console.warn("Codeforces auto-sync error:", err))
          .finally(() => setSyncingCf(false));
      }
    };

    const handleStorageUpdated = (e: Event) => {
      const customEvt = e as CustomEvent<{ key?: string }>;
      const key = customEvt.detail?.key;
      if (
        !key ||
        key === STORAGE_KEYS.LOGS ||
        key === STORAGE_KEYS.USER_STATS ||
        key === STORAGE_KEYS.LC_RESULT ||
        key === STORAGE_KEYS.CF_RESULT
      ) {
        loadStatsData();
        if (typeof window !== "undefined") {
          const savedLcRes = getLocal<CodingSyncResult | null>(
            STORAGE_KEYS.LC_RESULT,
            null,
          );
          if (savedLcRes) setLcResult(savedLcRes);
          const savedCfRes = getLocal<CodingSyncResult | null>(
            STORAGE_KEYS.CF_RESULT,
            null,
          );
          if (savedCfRes) setCfResult(savedCfRes);
        }
      }
    };

    const handleStatsUpdated = () => {
      loadStatsData();
      if (typeof window !== "undefined") {
        const savedLcRes = getLocal<CodingSyncResult | null>(
          STORAGE_KEYS.LC_RESULT,
          null,
        );
        if (savedLcRes) setLcResult(savedLcRes);
        const savedCfRes = getLocal<CodingSyncResult | null>(
          STORAGE_KEYS.CF_RESULT,
          null,
        );
        if (savedCfRes) setCfResult(savedCfRes);
      }
    };

    window.addEventListener("focus-session-completed", handleFocusCompleted);
    window.addEventListener("streakflow-data-reset", handleDataReset);
    window.addEventListener("streakflow-handles-updated", handleHandlesUpdated);
    window.addEventListener("kanso-storage-updated", handleStorageUpdated);
    window.addEventListener("streakflow-stats-updated", handleStatsUpdated);

    return () => {
      window.removeEventListener(
        "focus-session-completed",
        handleFocusCompleted,
      );
      window.removeEventListener("streakflow-data-reset", handleDataReset);
      window.removeEventListener(
        "streakflow-handles-updated",
        handleHandlesUpdated,
      );
      window.removeEventListener("kanso-storage-updated", handleStorageUpdated);
      window.removeEventListener("streakflow-stats-updated", handleStatsUpdated);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadStatsData();
  }, [totalSolved, loadStatsData]);

  const handleSyncLeetCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lcUsername.trim()) return;
    setSyncingLc(true);
    setLcError(null);
    try {
      const res = await api.syncLeetCode(lcUsername.trim());
      setLcResult(res);
      if (typeof window !== "undefined") {
        setLocal(STORAGE_KEYS.LC_HANDLE, lcUsername.trim());
        setLocal(STORAGE_KEYS.LC_RESULT, res);
        window.dispatchEvent(
          new CustomEvent("streakflow-handles-updated", {
            detail: { lcHandle: lcUsername.trim() },
          }),
        );
      }
      await loadStatsData();
      if (onRefreshDashboard) await onRefreshDashboard();
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to sync LeetCode";
      setLcError(msg);
    } finally {
      setSyncingLc(false);
    }
  };

  const handleSyncCodeforces = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cfHandle.trim()) return;
    setSyncingCf(true);
    setCfError(null);
    try {
      const res = await api.syncCodeforces(cfHandle.trim());
      setCfResult(res);
      if (typeof window !== "undefined") {
        setLocal(STORAGE_KEYS.CF_HANDLE, cfHandle.trim());
        setLocal(STORAGE_KEYS.CF_RESULT, res);
        window.dispatchEvent(
          new CustomEvent("streakflow-handles-updated", {
            detail: { cfHandle: cfHandle.trim() },
          }),
        );
      }
      await loadStatsData();
      if (onRefreshDashboard) await onRefreshDashboard();
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to sync Codeforces";
      setCfError(msg);
    } finally {
      setSyncingCf(false);
    }
  };

  // Victory sound effect for badge celebration
  const playCelebrationSound = () => {
    if (typeof window === "undefined") return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;

      // Festive major arpeggio: C5 (523.25) -> E5 (659.25) -> G5 (783.99) -> C6 (1046.5)
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.setValueAtTime(freq, now + idx * 0.1);
        gain.gain.setValueAtTime(0.25, now + idx * 0.1);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.1 + 0.4);
        osc.start(now + idx * 0.1);
        osc.stop(now + idx * 0.1 + 0.4);
      });
    } catch {}
  };

  const triggerBadgeCelebration = (badge: BadgeItem) => {
    if (!badge.unlocked) return;
    setCelebratingBadge(badge);
    playCelebrationSound();
    confetti({
      particleCount: 100,
      spread: 70,
      origin: { y: 0.5 },
      colors: ["#10b981", "#3b82f6", "#a855f7", "#f59e0b"],
    });
  };

  const hasNightOwl = useMemo(() => {
    // Re-evaluate when problem count or focus sessions change
    void totalSolved;
    void focusStats?.total_sessions;
    return hasLateNightActivity();
  }, [totalSolved, focusStats?.total_sessions]);

  const badges: BadgeItem[] = useMemo(
    () =>
      buildBadges({
        totalSolved,
        streak,
        focusStats,
        level,
        lcResult,
        cfResult,
        codingAnalytics,
        hasNightOwl,
      }),
    [totalSolved, streak, focusStats, level, lcResult, cfResult, codingAnalytics, hasNightOwl],
  );

  // Compute Logged Problems Breakdown (from user's timetable/arena logs)
  const loggedTotal = codingAnalytics?.total_solved ?? totalSolved;

  const loggedDifficulties = useMemo(() => {
    const rawBreakdown = codingAnalytics?.difficulty_breakdown || [];
    const easyCount =
      rawBreakdown.find((d) => d.difficulty === "Easy")?.count || 0;
    const mediumCount =
      rawBreakdown.find((d) => d.difficulty === "Medium")?.count || 0;
    const hardCount =
      rawBreakdown.find((d) => d.difficulty === "Hard")?.count || 0;
    const classifiedSum = easyCount + mediumCount + hardCount;
    const sum = classifiedSum > 0 ? classifiedSum : 1;

    return [
      {
        difficulty: "Easy",
        count: easyCount,
        color: "var(--badge-easy-text)",
        pct: classifiedSum > 0 ? Math.round((easyCount / sum) * 100) : 0,
      },
      {
        difficulty: "Medium",
        count: mediumCount,
        color: "var(--badge-medium-text)",
        pct: classifiedSum > 0 ? Math.round((mediumCount / sum) * 100) : 0,
      },
      {
        difficulty: "Hard",
        count: hardCount,
        color: "var(--badge-hard-text)",
        pct: classifiedSum > 0 ? Math.round((hardCount / sum) * 100) : 0,
      },
    ];
  }, [codingAnalytics]);

  const loggedClassifiedCount = useMemo(() => {
    return loggedDifficulties.reduce((acc, curr) => acc + curr.count, 0);
  }, [loggedDifficulties]);

  const loggedUnclassifiedCount = useMemo(() => {
    if (codingAnalytics?.unclassified_count !== undefined) {
      return codingAnalytics.unclassified_count;
    }
    return Math.max(0, loggedTotal - loggedClassifiedCount);
  }, [codingAnalytics, loggedTotal, loggedClassifiedCount]);

  const loggedPlatforms = useMemo(() => {
    const pb = codingAnalytics?.platform_breakdown || [];
    const lc = pb.find((p) => p.platform === "LeetCode")?.count || 0;
    const cf = pb.find((p) => p.platform === "Codeforces")?.count || 0;
    const others = pb
      .filter((p) => p.platform !== "LeetCode" && p.platform !== "Codeforces")
      .reduce((acc, curr) => acc + curr.count, 0);
    const total = codingAnalytics?.total_solved ?? (lc + cf + others);
    const sum = total > 0 ? total : 1;

    return {
      leetcode: {
        count: lc,
        pct: total > 0 ? Math.round((lc / sum) * 100) : 0,
      },
      codeforces: {
        count: cf,
        pct: total > 0 ? Math.round((cf / sum) * 100) : 0,
      },
      others: {
        count: others,
        pct: total > 0 ? Math.round((others / sum) * 100) : 0,
      },
      total,
    };
  }, [codingAnalytics]);

  // Compute Connected Profiles Breakdown (direct from LeetCode & Codeforces APIs)
  const profileTotal =
    (lcResult?.total_solved || 0) + (cfResult?.total_solved || 0);

  const profileDifficulties = useMemo(() => {
    const easyCount =
      (lcResult?.easy_solved || 0) + (cfResult?.easy_solved || 0);
    const mediumCount =
      (lcResult?.medium_solved || 0) + (cfResult?.medium_solved || 0);
    const hardCount =
      (lcResult?.hard_solved || 0) + (cfResult?.hard_solved || 0);
    const sum = easyCount + mediumCount + hardCount || 1;

    return [
      {
        difficulty: "Easy",
        count: easyCount,
        color: "var(--badge-easy-text)",
        pct: easyCount > 0 ? Math.round((easyCount / sum) * 100) : 0,
      },
      {
        difficulty: "Medium",
        count: mediumCount,
        color: "var(--badge-medium-text)",
        pct: mediumCount > 0 ? Math.round((mediumCount / sum) * 100) : 0,
      },
      {
        difficulty: "Hard",
        count: hardCount,
        color: "var(--badge-hard-text)",
        pct: hardCount > 0 ? Math.round((hardCount / sum) * 100) : 0,
      },
    ];
  }, [lcResult, cfResult]);

  const profilePlatforms = useMemo(() => {
    const lc = lcResult?.total_solved || 0;
    const cf = cfResult?.total_solved || 0;
    const sum = lc + cf || 1;

    return {
      leetcode: {
        count: lc,
        pct: lc > 0 ? Math.round((lc / sum) * 100) : 0,
      },
      codeforces: {
        count: cf,
        pct: cf > 0 ? Math.round((cf / sum) * 100) : 0,
      },
    };
  }, [lcResult, cfResult]);

  // Maximum minutes for the 7-day bar chart
  const maxFocusMinutes = Math.max(
    ...(focusStats?.daily_stats.map((d) => d.focus_minutes) || [60]),
    60,
  );

  // Focus Minutes Computation (guaranteed accurate minutes & zero-latency today cache)
  const backendToday = focusStats?.today_focus_minutes ?? 0;
  const backendTotal = focusStats?.total_focus_minutes ?? 0;
  const displayedTodayMinutes = Math.max(backendToday, cachedTodayMins);
  const displayedTotalMinutes = Math.max(
    backendTotal,
    localTotalCompleted,
    displayedTodayMinutes,
  );

  // Filtered badges for the Full Gallery Modal
  const filteredBadges = useMemo(() => {
    return badges.filter((b) => {
      if (badgeCategoryFilter !== "All" && b.category !== badgeCategoryFilter) {
        return false;
      }
      if (badgeStatusFilter === "unlocked" && !b.unlocked) return false;
      if (badgeStatusFilter === "locked" && b.unlocked) return false;
      if (badgeSearchQuery.trim()) {
        const q = badgeSearchQuery.toLowerCase();
        return (
          b.title.toLowerCase().includes(q) ||
          b.desc.toLowerCase().includes(q) ||
          b.lore.toLowerCase().includes(q) ||
          b.tier.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [badges, badgeCategoryFilter, badgeStatusFilter, badgeSearchQuery]);

  return (
    <div className="space-y-6 font-mono">
      {/* TOP BANNER: MILESTONES & PROGRESS */}
      <div className="bg-surface border border-border-subtle rounded-lg p-6 relative overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
          <div>
            <span className="text-xs text-accent uppercase tracking-wider flex items-center gap-1.5 font-semibold">
              <Award className="w-3.5 h-3.5" /> Milestones & Progress
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-foreground mt-1">
              Level {level}
            </h2>
            <p className="text-xs text-muted-foreground mt-1">
              {300 - currentLevelProgress} XP remaining to achieve Level{" "}
              {level + 1}
            </p>
          </div>

          <div className="text-left sm:text-right">
            <span className="text-3xl sm:text-4xl font-bold text-accent">
              {xp}
            </span>
            <span className="text-xs text-muted-foreground block">
              Lifetime XP
            </span>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mt-6 relative z-10">
          <div className="flex justify-between text-[11px] text-muted-foreground mb-1.5">
            <span>Progress to Next Level</span>
            <span className="font-semibold text-foreground">
              {Math.round((currentLevelProgress / 300) * 100)}%
            </span>
          </div>
          <div className="h-2.5 w-full bg-surface-muted rounded-full border border-border-subtle overflow-hidden">
            <div
              className="h-full bg-accent rounded-full transition-all duration-500"
              style={{ width: `${(currentLevelProgress / 300) * 100}%` }}
            />
          </div>
        </div>
      </div>

      {/* QUICK METRIC CARDS */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-surface border border-border-subtle p-4 rounded-lg">
          <span className="text-[10px] uppercase text-muted-foreground block font-semibold tracking-wider">
            Total Solved
          </span>
          <span className="text-2xl font-bold text-foreground mt-1 block">
            {totalSolved}
          </span>
          <span className="text-[10px] text-muted-foreground">DSA Problems</span>
        </div>

        <div className="bg-surface border border-border-subtle p-4 rounded-lg">
          <span className="text-[10px] uppercase text-muted-foreground block font-semibold tracking-wider">
            Focus Time
          </span>
          <div className="flex items-baseline gap-1 mt-1">
            <span
              suppressHydrationWarning
              className="text-2xl font-bold text-foreground"
            >
              {displayedTotalMinutes}
            </span>
            <span className="text-xs text-muted-foreground font-semibold">mins</span>
            {displayedTotalMinutes >= 60 && (
              <span
                suppressHydrationWarning
                className="text-[10px] text-muted-foreground font-normal"
              >
                ({Math.round((displayedTotalMinutes / 60) * 10) / 10}h)
              </span>
            )}
          </div>
          <span
            suppressHydrationWarning
            className="text-[10px] text-muted-foreground block mt-0.5"
          >
            Today: {displayedTodayMinutes}m • {focusStats?.total_sessions ?? 0}{" "}
            Pomodoros
          </span>
        </div>

        <div className="bg-surface border border-border-subtle p-4 rounded-lg">
          <span className="text-[10px] uppercase text-muted-foreground block font-semibold tracking-wider">
            Active Streak
          </span>
          <span className="text-2xl font-bold text-accent mt-1 block flex items-center gap-1.5">
            <Flame className="w-5 h-5 text-accent" />
            {streak}d
          </span>
          <span className="text-[10px] text-muted-foreground">Consistency Ledger</span>
        </div>

        <div className="bg-surface border border-border-subtle p-4 rounded-lg">
          <span className="text-[10px] uppercase text-muted-foreground block font-semibold tracking-wider">
            Longest Streak
          </span>
          <span className="text-2xl font-bold text-foreground mt-1 block">
            {stats?.longest_streak_days ?? 0}d
          </span>
          <span className="text-[10px] text-muted-foreground">Personal Best</span>
        </div>
      </div>

      {/* 1-CLICK PROFILE AUTO-SYNC SECTION */}
      <div className="bg-surface border border-border-subtle rounded-lg p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-foreground flex items-center gap-2">
              <RefreshCw className="w-4 h-4 text-accent" /> Competitive
              Coding Auto-Sync
            </h3>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              1-Click synchronization with public LeetCode and Codeforces
              profiles
            </p>
          </div>
          <span className="text-[10px] text-muted-foreground bg-surface-muted border border-border-subtle px-2 py-1 rounded-md">
            Direct Public APIs
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* LeetCode Sync Card */}
          <form
            onSubmit={handleSyncLeetCode}
            className="p-4 bg-surface-muted border border-border-subtle rounded-md space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-medium text-xs text-foreground">
                <span className="w-2 h-2 rounded-full bg-accent" />
                LeetCode Profile
              </div>
              {lcResult && (
                <span className="text-[10px] text-accent bg-accent-subtle border border-accent/30 px-2 py-0.5 rounded-md flex items-center gap-1 font-medium">
                  <CheckCircle2 className="w-3 h-3" /> Synced
                </span>
              )}
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                placeholder="LeetCode username (e.g. neetcode)"
                value={lcUsername}
                onChange={(e) => setLcUsername(e.target.value)}
                className="w-full bg-surface border border-border-subtle px-3 py-1.5 text-xs rounded-lg text-foreground focus:outline-none focus:border-accent"
              />
              <button
                type="submit"
                disabled={syncingLc}
                className="px-3 py-1.5 bg-accent-primary hover:bg-accent-hover text-accent-foreground font-medium text-xs rounded-lg transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {syncingLc ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  "Sync"
                )}
              </button>
            </div>

            {lcResult && (
              <div className="pt-2 border-t border-border-subtle grid grid-cols-3 gap-2 text-center">
                <div className="bg-surface p-2 rounded-lg border border-border-subtle">
                  <span className="text-[9px] text-muted-foreground block">Total</span>
                  <span className="text-sm font-bold text-foreground">
                    {lcResult.total_solved}
                  </span>
                </div>
                <div className="bg-surface p-2 rounded-lg border border-border-subtle">
                  <span className="text-[9px] text-emerald-500 block">
                    Easy/Med
                  </span>
                  <span className="text-sm font-bold text-emerald-500">
                    {lcResult.easy_solved + lcResult.medium_solved}
                  </span>
                </div>
                <div className="bg-surface p-2 rounded-lg border border-border-subtle">
                  <span className="text-[9px] text-rose-500 block">Hard</span>
                  <span className="text-sm font-bold text-rose-500">
                    {lcResult.hard_solved}
                  </span>
                </div>
              </div>
            )}

            {lcError && (
              <p className="text-[11px] text-rose-500 bg-rose-500/10 p-2 rounded-lg border border-rose-500/30">
                {lcError}
              </p>
            )}
          </form>

          {/* Codeforces Sync Card */}
          <form
            onSubmit={handleSyncCodeforces}
            className="p-4 bg-surface-muted border border-border-subtle rounded-md space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-medium text-xs text-foreground">
                <span className="w-2 h-2 rounded-full bg-accent" />
                Codeforces Handle
              </div>
              {cfResult && (
                <span className="text-[10px] text-accent bg-accent-subtle border border-accent/30 px-2 py-0.5 rounded-md flex items-center gap-1 font-medium">
                  <CheckCircle2 className="w-3 h-3" /> Synced
                </span>
              )}
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Codeforces handle (e.g. tourist)"
                value={cfHandle}
                onChange={(e) => setCfHandle(e.target.value)}
                className="w-full bg-surface border border-border-subtle px-3 py-1.5 text-xs rounded-lg text-foreground focus:outline-none focus:border-accent"
              />
              <button
                type="submit"
                disabled={syncingCf}
                className="px-3 py-1.5 bg-accent-primary hover:bg-accent-hover text-accent-foreground font-medium text-xs rounded-lg transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {syncingCf ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  "Sync"
                )}
              </button>
            </div>

            {cfResult && (
              <div className="pt-2 border-t border-border-subtle grid grid-cols-3 gap-2 text-center">
                <div className="bg-surface p-2 rounded-lg border border-border-subtle">
                  <span className="text-[9px] text-muted-foreground block">Rating</span>
                  <span className="text-sm font-bold text-foreground">
                    {cfResult.rating || "Unrated"}
                  </span>
                </div>
                <div className="bg-surface p-2 rounded-lg border border-border-subtle col-span-2">
                  <span className="text-[9px] text-muted-foreground block">
                    Rank / Solved
                  </span>
                  <span className="text-xs font-bold text-foreground">
                    {cfResult.rank || "Participant"} • {cfResult.total_solved}{" "}
                    solved
                  </span>
                </div>
              </div>
            )}

            {cfError && (
              <p className="text-[11px] text-rose-500 bg-rose-500/10 p-2 rounded-lg border border-rose-500/30">
                {cfError}
              </p>
            )}
          </form>
        </div>
      </div>

      {/* CHARTS GRID: FOCUS TRENDS & PLATFORM / DIFFICULTY BREAKDOWN */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        {/* CHART 1: Focus Time Trend (Last 7 Days) */}
        <div className="md:col-span-6 bg-surface border border-border-subtle rounded-lg p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between pb-3 border-b border-border-subtle">
            <div>
              <h3 className="text-sm font-semibold uppercase tracking-wider text-foreground flex items-center gap-2">
                <Clock className="w-4 h-4 text-accent" /> Focus Time Trend (7
                Days)
              </h3>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Daily deep work minutes logged by Pomodoro
              </p>
            </div>
            <div className="text-right">
              <span className="text-xs text-accent font-bold font-mono">
                {displayedTodayMinutes}m
              </span>
              <span className="text-[10px] text-muted-foreground block">Today</span>
            </div>
          </div>

          {/* SVG Bar Chart */}
          <div className="h-44 w-full flex items-end justify-between gap-2 pt-4 px-2">
            {(focusStats?.daily_stats || []).map((day, idx, arr) => {
              const heightPercent = Math.max(
                Math.round((day.focus_minutes / maxFocusMinutes) * 100),
                day.focus_minutes > 0 ? 10 : 4,
              );
              const dayLabel = day.date.slice(5);
              const tooltipPos =
                idx === 0
                  ? "left-0"
                  : idx === arr.length - 1
                    ? "right-0"
                    : "left-1/2 -translate-x-1/2";

              return (
                <div
                  key={day.date}
                  className="flex-1 flex flex-col items-center gap-2 group relative"
                >
                  <div
                    className={`absolute -top-8 ${tooltipPos} opacity-0 group-hover:opacity-100 transition-opacity bg-surface-elevated border border-border-strong text-foreground text-[10px] px-2 py-0.5 rounded pointer-events-none z-20 whitespace-nowrap tabular-nums`}
                  >
                    {day.focus_minutes}m ({day.sessions_count})
                  </div>

                  <div className="w-full bg-surface-muted rounded-t-lg h-32 flex items-end p-1">
                    <div
                      className={`w-full rounded-md transition-all duration-500 ${
                        day.focus_minutes > 0
                          ? "bg-accent"
                          : "bg-surface-elevated"
                      }`}
                      style={{ height: `${heightPercent}%` }}
                    />
                  </div>

                  <span className="text-[10px] text-muted-foreground">{dayLabel}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* CHART 2: Symmetrical Platform & Difficulty Breakdown with Dual View */}
        <div className="md:col-span-6 bg-surface border border-border-subtle rounded-lg p-5 flex flex-col justify-between space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div>
              <h3 className="text-sm font-semibold uppercase tracking-wider text-foreground flex items-center gap-2">
                <BarChart2 className="w-4 h-4 text-accent" /> Platform &
                Difficulty Breakdown
              </h3>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                {breakdownView === "logged"
                  ? "DSA problems logged in your daily arena & timetable"
                  : "Lifetime solved count verified via platform public APIs"}
              </p>
            </div>

            {/* View Switcher Pill */}
            <div className="flex items-center gap-1 bg-surface-muted p-1 rounded-md border border-border-subtle self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setBreakdownView("logged")}
                className={`text-[10px] font-mono font-medium px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                  breakdownView === "logged"
                    ? "bg-surface-elevated text-accent border border-border-subtle"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                App Logs ({loggedTotal})
              </button>
              <button
                type="button"
                onClick={() => setBreakdownView("profiles")}
                className={`text-[10px] font-mono font-medium px-2.5 py-1 rounded-lg transition-all cursor-pointer flex items-center gap-1 ${
                  breakdownView === "profiles"
                    ? "bg-surface-elevated text-accent border border-border-subtle"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Profiles ({profileTotal})
              </button>
            </div>
          </div>

          {/* VIEW A: LOGGED IN APP */}
          {breakdownView === "logged" ? (
            <>
              {/* Symmetrical Platform Cards */}
              <div className="grid grid-cols-2 gap-2.5">
                {/* LeetCode Card */}
                <div className="p-3 bg-surface-muted border border-border-subtle rounded-md space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-foreground font-medium flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-accent" />{" "}
                      LeetCode
                    </span>
                    <span className="text-foreground font-mono font-bold text-sm">
                      {loggedPlatforms.leetcode.count}
                    </span>
                  </div>
                  <div className="w-full bg-surface h-1.5 rounded-full overflow-hidden border border-border-subtle">
                    <div
                      className="bg-accent h-full rounded-full transition-all duration-500"
                      style={{ width: `${loggedPlatforms.leetcode.pct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-muted-foreground font-mono">
                    <span>{loggedPlatforms.leetcode.pct}% of pool</span>
                    <span>Arena Log</span>
                  </div>
                </div>

                {/* Codeforces Card */}
                <div className="p-3 bg-surface-muted border border-border-subtle rounded-md space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-foreground font-medium flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-accent" />{" "}
                      Codeforces
                    </span>
                    <span className="text-foreground font-mono font-bold text-sm">
                      {loggedPlatforms.codeforces.count}
                    </span>
                  </div>
                  <div className="w-full bg-surface h-1.5 rounded-full overflow-hidden border border-border-subtle">
                    <div
                      className="bg-accent h-full rounded-full transition-all duration-500"
                      style={{ width: `${loggedPlatforms.codeforces.pct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-muted-foreground font-mono">
                    <span>{loggedPlatforms.codeforces.pct}% of pool</span>
                    <span>Arena Log</span>
                  </div>
                </div>
              </div>

              {/* Difficulty Tiers */}
              <div className="pt-2 border-t border-border-subtle space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-muted-foreground uppercase font-semibold tracking-wider">
                    Difficulty Tiers (Logged Problems)
                  </span>
                  <span className="text-[10px] text-muted-foreground font-mono">
                    {loggedClassifiedCount} classified
                    {loggedUnclassifiedCount > 0
                      ? ` • ${loggedUnclassifiedCount} unclassified`
                      : ""}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {loggedDifficulties.map((d) => (
                    <div
                      key={d.difficulty}
                      className="p-2.5 rounded-md bg-surface-muted border border-border-subtle flex flex-col justify-between"
                    >
                      <span
                        className="font-bold text-[11px] block"
                        style={{ color: d.color }}
                      >
                        {d.difficulty}
                      </span>
                      <div className="my-1.5">
                        <span className="text-base text-foreground font-bold font-mono block leading-none">
                          {d.count}
                        </span>
                        <span className="text-[10px] text-muted-foreground font-mono">
                          {d.pct}%
                        </span>
                      </div>
                      <div className="w-full bg-surface h-1 rounded-full overflow-hidden border border-border-subtle">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${d.pct}%`,
                            backgroundColor: d.color,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="text-[10px] text-muted-foreground pt-2 border-t border-border-subtle flex items-center justify-between">
                <span>Aggregated from timetable & manual arena logs</span>
                <span className="text-accent font-mono font-medium">
                  {loggedTotal} total logged
                </span>
              </div>
            </>
          ) : (
            /* VIEW B: LIVE PROFILE STATS */
            <>
              {/* Symmetrical Profile Cards */}
              <div className="grid grid-cols-2 gap-2.5">
                {/* LeetCode Profile Card */}
                <div className="p-3 bg-surface-muted border border-border-subtle rounded-md space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-foreground font-medium flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-accent" />{" "}
                      LeetCode
                    </span>
                    <span className="text-foreground font-mono font-bold text-sm">
                      {lcResult?.total_solved ?? 0}
                    </span>
                  </div>
                  <div className="w-full bg-surface h-1.5 rounded-full overflow-hidden border border-border-subtle">
                    <div
                      className="bg-accent h-full rounded-full transition-all duration-500"
                      style={{ width: `${profilePlatforms.leetcode.pct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-muted-foreground font-mono">
                    <span>{profilePlatforms.leetcode.pct}% of profiles</span>
                    <span className="text-muted-foreground truncate max-w-[90px]">
                      {lcResult?.rank ||
                        (lcUsername ? `@${lcUsername}` : "Not synced")}
                    </span>
                  </div>
                </div>

                {/* Codeforces Profile Card */}
                <div className="p-3 bg-surface-muted border border-border-subtle rounded-md space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-foreground font-medium flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-accent" />{" "}
                      Codeforces
                    </span>
                    <span className="text-foreground font-mono font-bold text-sm">
                      {cfResult?.total_solved ?? 0}
                    </span>
                  </div>
                  <div className="w-full bg-surface h-1.5 rounded-full overflow-hidden border border-border-subtle">
                    <div
                      className="bg-accent h-full rounded-full transition-all duration-500"
                      style={{ width: `${profilePlatforms.codeforces.pct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-muted-foreground font-mono">
                    <span>{profilePlatforms.codeforces.pct}% of profiles</span>
                    <span className="text-muted-foreground truncate max-w-[90px]">
                      {cfResult?.rating
                        ? `Rating ${cfResult.rating}`
                        : cfHandle
                          ? `@${cfHandle}`
                          : "Not synced"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Profile Difficulty Tiers */}
              <div className="pt-2 border-t border-border-subtle space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-muted-foreground uppercase font-semibold tracking-wider">
                    Difficulty Tiers (Combined Profiles)
                  </span>
                  <span className="text-[10px] text-muted-foreground font-mono">
                    {profileDifficulties.reduce((a, c) => a + c.count, 0)} total
                    solved
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {profileDifficulties.map((d) => (
                    <div
                      key={d.difficulty}
                      className="p-2.5 rounded-md bg-surface-muted border border-border-subtle flex flex-col justify-between"
                    >
                      <span
                        className="font-bold text-[11px] block"
                        style={{ color: d.color }}
                      >
                        {d.difficulty}
                      </span>
                      <div className="my-1.5">
                        <span className="text-base text-foreground font-bold font-mono block leading-none">
                          {d.count}
                        </span>
                        <span className="text-[10px] text-muted-foreground font-mono">
                          {d.pct}%
                        </span>
                      </div>
                      <div className="w-full bg-surface h-1 rounded-full overflow-hidden border border-border-subtle">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${d.pct}%`,
                            backgroundColor: d.color,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="text-[10px] text-muted-foreground pt-2 border-t border-border-subtle flex items-center justify-between">
                <span>Verified via LeetCode & Codeforces Public APIs</span>
                <span className="text-accent font-mono font-medium">
                  {profileTotal} lifetime solved
                </span>
              </div>
            </>
          )}
        </div>
      </div>

      {/* EXPANDED BADGES & CELEBRATION SECTION */}
      <div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-foreground flex items-center gap-2">
              <Award className="w-4 h-4 text-accent" /> Milestones & Badges
              ({badges.filter((b) => b.unlocked).length} / {badges.length}{" "}
              Unlocked)
            </h3>
            <p className="text-[11px] text-muted-foreground">
              Click an unlocked badge to celebrate with sound & confetti! 🎉
            </p>
          </div>

          <button
            onClick={() => setShowAllBadgesModal(true)}
            className="flex items-center gap-2 px-3.5 py-1.5 rounded-md bg-surface hover:bg-surface-elevated border border-border-subtle text-foreground text-xs font-medium transition cursor-pointer self-start sm:self-auto"
          >
            <Trophy className="w-3.5 h-3.5 text-accent" />
            <span>View All Badges ({badges.length})</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
          {badges.map((b) => {
            const Icon = b.icon;
            return (
              <div
                key={b.id}
                onClick={() => b.unlocked && triggerBadgeCelebration(b)}
                className={`p-4 rounded-lg border flex items-start gap-3.5 transition-all ${
                  b.unlocked
                    ? "bg-surface hover:bg-surface-elevated border-border-subtle cursor-pointer hover:border-accent/70 hover:scale-[1.01]"
                    : "bg-surface-muted border-border-subtle/60 opacity-45 grayscale cursor-not-allowed"
                }`}
              >
                <div
                  className={`p-2.5 rounded-md border shrink-0 ${
                    b.unlocked
                      ? "bg-accent-subtle border-accent-border text-accent"
                      : "bg-surface-muted border-border-subtle text-muted-foreground"
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h4 className="text-xs font-semibold text-foreground truncate">
                      {b.title}
                    </h4>
                    <span className="text-[9px] px-1.5 py-0.2 rounded bg-surface-muted border border-border-subtle text-muted-foreground">
                      {b.tier}
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground mt-1 leading-snug">
                    {b.desc}
                  </p>
                  <div className="flex items-center justify-between mt-2 pt-1 border-t border-border-subtle">
                    <span
                      className={`text-[10px] font-bold ${
                        b.unlocked ? "text-accent" : "text-muted-foreground"
                      }`}
                    >
                      {b.unlocked ? "✓ UNLOCKED • CELEBRATE" : "LOCKED"}
                    </span>
                    <span className="text-[9px] text-muted-foreground uppercase">
                      {b.category}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <BadgeCelebrationModal
        badge={celebratingBadge}
        onClose={() => setCelebratingBadge(null)}
        onReplaySound={playCelebrationSound}
      />

      <AllBadgesModal
        open={showAllBadgesModal}
        badges={badges}
        filteredBadges={filteredBadges}
        categoryFilter={badgeCategoryFilter}
        onCategoryFilterChange={setBadgeCategoryFilter}
        statusFilter={badgeStatusFilter}
        onStatusFilterChange={setBadgeStatusFilter}
        searchQuery={badgeSearchQuery}
        onSearchQueryChange={setBadgeSearchQuery}
        onSelectBadge={triggerBadgeCelebration}
        onClose={() => setShowAllBadgesModal(false)}
      />
    </div>
  );
}
