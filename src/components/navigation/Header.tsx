"use client";

import Image from "next/image";
import { Flame, Moon, Sun, Timer } from "lucide-react";
import { useEffect, useState } from "react";
import { UserStats } from "@/types";
import {
  applyTheme,
  getInitialTheme,
  AccentColor,
  ResolvedTheme,
} from "@/lib/theme";
import { syncNativeStatusBar } from "@/lib/native";

interface HeaderProps {
  stats: UserStats | null;
  onOpenPomodoro?: () => void;
  timerInfo?: {
    timeLeft: number;
    isRunning: boolean;
    mode: string;
  };
}

export default function Header({
  stats,
  onOpenPomodoro,
  timerInfo,
}: HeaderProps) {
  const [mounted, setMounted] = useState(false);
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>("dark");
  const [accent, setAccent] = useState<AccentColor>("sand");

  useEffect(() => {
    setMounted(true);
    const init = getInitialTheme();
    setResolvedTheme(init.resolvedMode);
    setAccent(init.accent);
    applyTheme(init.mode, init.accent);
    void syncNativeStatusBar(init.resolvedMode);

    const onThemeChanged = (e: Event) => {
      const custom = e as CustomEvent<{
        resolvedMode?: ResolvedTheme;
        accent?: AccentColor;
      }>;
      if (custom.detail?.resolvedMode) {
        setResolvedTheme(custom.detail.resolvedMode);
        void syncNativeStatusBar(custom.detail.resolvedMode);
      }
      if (custom.detail?.accent) {
        setAccent(custom.detail.accent);
      }
    };

    window.addEventListener("kanso-theme-changed", onThemeChanged);
    return () => {
      window.removeEventListener("kanso-theme-changed", onThemeChanged);
    };
  }, []);

  const handleToggleTheme = () => {
    const nextMode = resolvedTheme === "dark" ? "light" : "dark";
    setResolvedTheme(nextMode);
    applyTheme(nextMode, accent);
  };

  const xp = stats?.xp ?? 0;
  const level = stats?.level ?? 1;
  const streakDays = stats?.current_streak_days ?? 0;
  const progressInLevel = Math.round(((xp % 300) / 300) * 100);

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  return (
    <header className="flex flex-col sm:flex-row sm:items-center justify-between pb-5 mb-5 border-b border-border-subtle gap-4">
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-lg overflow-hidden border border-border-subtle bg-surface shrink-0 flex items-center justify-center">
          <Image
            src="/apple-touch-icon.png"
            alt="Kanso Emblem"
            width={36}
            height={36}
            priority
            className="w-full h-full object-cover"
          />
        </div>
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-foreground leading-tight">
            Kanso
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Daily Focus · Practice Arena · Mindful Progress
          </p>
        </div>
      </div>

      {/* Minimal Flat Stats Bar */}
      <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto bg-surface border border-border-subtle p-1.5 rounded-lg">
        {/* Level & XP */}
        <div className="flex items-center gap-2 px-2 py-1 pr-3 border-r border-border-subtle">
          <div className="px-1.5 py-0.5 rounded-md bg-surface-muted border border-border-subtle font-mono font-semibold text-foreground text-[11px] tabular-nums">
            L{level}
          </div>
          <div>
            <div className="text-[10px] font-mono text-muted-foreground tabular-nums leading-none">
              {xp % 300}/300 XP
            </div>
            <div className="w-20 h-1 bg-surface-muted rounded-full overflow-hidden mt-1.5">
              <div
                className="h-full bg-accent transition-all duration-300 rounded-full"
                style={{ width: `${progressInLevel}%` }}
              />
            </div>
          </div>
        </div>

        {/* Streak */}
        <div className="flex items-center gap-1.5 text-xs font-mono px-2.5 py-1 bg-surface-muted border border-border-subtle rounded-md text-foreground tabular-nums">
          <Flame className="w-3.5 h-3.5 text-accent shrink-0" />
          <span className="font-medium">{streakDays}d</span>
        </div>

        {/* Focus Timer Trigger */}
        {onOpenPomodoro && (
          <button
            type="button"
            onClick={onOpenPomodoro}
            className={`flex items-center gap-1.5 text-xs font-mono px-2.5 py-1 rounded-md border transition-colors cursor-pointer tabular-nums ${
              timerInfo?.isRunning
                ? "bg-accent-subtle border-accent-border text-accent font-medium"
                : "bg-surface hover:bg-surface-hover border-border-subtle text-muted-foreground hover:text-foreground"
            }`}
            title="Open Focus Timer (F)"
          >
            {timerInfo?.isRunning ? (
              <span className="w-1.5 h-1.5 rounded-full bg-accent" />
            ) : (
              <Timer className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="font-medium">
              {timerInfo
                ? timerInfo.isRunning
                  ? `${formatTimer(timerInfo.timeLeft)}`
                  : timerInfo.timeLeft < 1500
                    ? `${formatTimer(timerInfo.timeLeft)} (Paused)`
                    : "Focus Timer"
                : "Focus Timer"}
            </span>
          </button>
        )}

        {/* Quick Theme Toggle */}
        <button
          type="button"
          onClick={handleToggleTheme}
          className="p-1.5 rounded-md border border-border-subtle bg-surface hover:bg-surface-hover text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
          title={
            mounted
              ? `Switch to ${resolvedTheme === "dark" ? "Light" : "Dark"} mode`
              : "Toggle theme"
          }
          aria-label="Toggle color theme"
        >
          {mounted && resolvedTheme === "light" ? (
            <Moon className="w-3.5 h-3.5" />
          ) : (
            <Sun className="w-3.5 h-3.5" />
          )}
        </button>
      </div>
    </header>
  );
}
