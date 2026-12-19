"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import {
  Play,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  Flame,
  Music,
  X,
  Radio,
  Target,
} from "lucide-react";
import { api } from "@/lib/api";
import { setNativeKeepAwake } from "@/lib/native";
import { STORAGE_KEYS } from "@/lib/storage/keys";
import { DailyFocus } from "@/types";
import FocusAudioModal from "./FocusAudioModal";
import CustomSprintModal from "./CustomSprintModal";
import { useFocusAudio } from "./useFocusAudio";

export type TimerMode = "focus" | "short_break" | "long_break";

interface PomodoroProps {
  onSessionComplete?: () => void;
  isFullscreen?: boolean;
  onToggleFullscreen?: (fullscreen: boolean) => void;
  showInline?: boolean;
  isActiveTab?: boolean;
  focusTasks?: DailyFocus[];
  onTimerUpdate?: (info: {
    timeLeft: number;
    isRunning: boolean;
    mode: TimerMode;
  }) => void;
}

export default function PomodoroTimer({
  onSessionComplete,
  isFullscreen: externalIsFullscreen,
  onToggleFullscreen,
  showInline = true,
  isActiveTab = true,
  focusTasks = [],
  onTimerUpdate,
}: PomodoroProps) {
  const [internalFullscreen, setInternalFullscreen] = useState(false);
  const isFullscreen =
    externalIsFullscreen !== undefined
      ? externalIsFullscreen
      : internalFullscreen;

  const [mode, setMode] = useState<TimerMode>("focus");
  const [customFocusMins, setCustomFocusMins] = useState(25);
  const [showCustomMinsInput, setShowCustomMinsInput] = useState(false);
  const [customMinsInputValue, setCustomMinsInputValue] = useState("25");
  const [showMusicMenu, setShowMusicMenu] = useState(false);

  const [timeLeft, setTimeLeft] = useState(25 * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [completedSessions, setCompletedSessions] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [activeFocusTaskId, setActiveFocusTaskId] = useState<string>("");

  const [isIdle, setIsIdle] = useState(false);
  const idleTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const targetEndTimeRef = useRef<number | null>(null);
  const isCompletingRef = useRef<boolean>(false);

  const getModeTime = useCallback(
    (m: TimerMode) => {
      if (m === "focus") return customFocusMins * 60;
      if (m === "short_break") return 5 * 60;
      return 15 * 60;
    },
    [customFocusMins],
  );

  const toggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      if (typeof window !== "undefined") {
        localStorage.setItem(STORAGE_KEYS.SOUND_ENABLED, String(next));
      }
      return next;
    });
  }, []);

  const audio = useFocusAudio(soundEnabled, toggleSound);

  // Load initial preferences from STORAGE_KEYS (with legacy fallback) & live-sync Settings changes
  useEffect(() => {
    if (typeof window === "undefined") return;

    const savedSound =
      localStorage.getItem(STORAGE_KEYS.SOUND_ENABLED) ??
      localStorage.getItem("streakflow_sound_enabled");
    if (savedSound !== null) setSoundEnabled(savedSound === "true");

    const savedFocusMins =
      localStorage.getItem(STORAGE_KEYS.FOCUS_DURATION) ||
      localStorage.getItem(STORAGE_KEYS.CUSTOM_FOCUS_MINS) ||
      localStorage.getItem("streakflow_custom_focus_mins");
    if (savedFocusMins) {
      const parsed = parseInt(savedFocusMins, 10);
      if (!isNaN(parsed) && parsed >= 1 && parsed <= 180) {
        setCustomFocusMins(parsed);
        setCustomMinsInputValue(parsed.toString());
        setTimeLeft(parsed * 60);
      }
    }

    const savedTaskId = localStorage.getItem(STORAGE_KEYS.ACTIVE_FOCUS_TASK_ID);
    if (savedTaskId) setActiveFocusTaskId(savedTaskId);

    const onPrefsChanged = (e: Event) => {
      const detail = (
        e as CustomEvent<{ soundEnabled?: boolean; focusDuration?: number }>
      ).detail;
      if (!detail) return;
      if (typeof detail.soundEnabled === "boolean") {
        setSoundEnabled(detail.soundEnabled);
      }
      if (
        typeof detail.focusDuration === "number" &&
        detail.focusDuration >= 1 &&
        detail.focusDuration <= 180
      ) {
        setCustomFocusMins(detail.focusDuration);
        setCustomMinsInputValue(detail.focusDuration.toString());
        if (!isRunning && mode === "focus") {
          setTimeLeft(detail.focusDuration * 60);
        }
      }
    };

    window.addEventListener("kanso-preferences-changed", onPrefsChanged);
    return () => {
      window.removeEventListener("kanso-preferences-changed", onPrefsChanged);
    };
  }, [isRunning, mode]);

  const setIsFullscreen = useCallback(
    (val: boolean) => {
      if (onToggleFullscreen) onToggleFullscreen(val);
      else setInternalFullscreen(val);
    },
    [onToggleFullscreen],
  );

  useEffect(() => {
    onTimerUpdate?.({ timeLeft, isRunning, mode });
  }, [timeLeft, isRunning, mode, onTimerUpdate]);

  // Keep native device screen awake only while the Focus timer is running
  useEffect(() => {
    void setNativeKeepAwake(isRunning);
    return () => {
      void setNativeKeepAwake(false);
    };
  }, [isRunning]);

  const resetIdleTimer = useCallback(() => {
    setIsIdle(false);
    if (idleTimeoutRef.current) clearTimeout(idleTimeoutRef.current);
    if (isFullscreen && isRunning) {
      idleTimeoutRef.current = setTimeout(() => setIsIdle(true), 2500);
    }
  }, [isFullscreen, isRunning]);

  useEffect(() => {
    if (!isFullscreen || !isRunning) {
      setIsIdle(false);
      if (idleTimeoutRef.current) clearTimeout(idleTimeoutRef.current);
      return;
    }
    const handleActivity = () => resetIdleTimer();
    window.addEventListener("mousemove", handleActivity);
    window.addEventListener("keydown", handleActivity);
    window.addEventListener("touchstart", handleActivity);
    resetIdleTimer();
    return () => {
      window.removeEventListener("mousemove", handleActivity);
      window.removeEventListener("keydown", handleActivity);
      window.removeEventListener("touchstart", handleActivity);
      if (idleTimeoutRef.current) clearTimeout(idleTimeoutRef.current);
    };
  }, [isFullscreen, isRunning, resetIdleTimer]);

  const enterFullscreen = useCallback(async () => {
    setIsFullscreen(true);
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
    } catch {}
  }, [setIsFullscreen]);

  const exitFullscreen = useCallback(async () => {
    setIsFullscreen(false);
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {}
  }, [setIsFullscreen]);

  const toggleFullscreen = useCallback(() => {
    if (isFullscreen) exitFullscreen();
    else enterFullscreen();
  }, [isFullscreen, enterFullscreen, exitFullscreen]);

  const handleToggleTimer = useCallback(() => {
    if (!isRunning) {
      isCompletingRef.current = false;
      audio.playStartSound();
      targetEndTimeRef.current = Date.now() + timeLeft * 1000;
      setIsRunning(true);
    } else {
      audio.playPauseSound();
      targetEndTimeRef.current = null;
      setIsRunning(false);
    }
  }, [isRunning, audio, timeLeft]);

  const handleLogAndCompleteSprint = useCallback(
    (customMins?: number) => {
      if (isCompletingRef.current) return;
      isCompletingRef.current = true;
      targetEndTimeRef.current = null;
      setIsRunning(false);
      audio.playEndChime();

      if (mode === "focus") {
        const minutesToRecord =
          customMins !== undefined
            ? customMins
            : Math.max(1, Math.round(getModeTime("focus") / 60));

        api
          .logFocusSession({
            duration_seconds: minutesToRecord * 60,
            session_type: "focus",
            xp_earned: minutesToRecord >= 25 ? 50 : 25,
          })
          .then(() => {
            window.dispatchEvent(
              new CustomEvent("focus-session-completed", {
                detail: { minutes: minutesToRecord },
              }),
            );
          })
          .catch(() => {});

        setCompletedSessions((prev) => prev + 1);
        onSessionComplete?.();
      }

      const nextMode: TimerMode =
        mode === "focus"
          ? (completedSessions + 1) % 4 === 0
            ? "long_break"
            : "short_break"
          : "focus";
      setMode(nextMode);
      setTimeLeft(getModeTime(nextMode));
    },
    [audio, mode, getModeTime, completedSessions, onSessionComplete],
  );

  // Wall-clock tick engine
  useEffect(() => {
    if (!isRunning) {
      targetEndTimeRef.current = null;
      return;
    }
    if (!targetEndTimeRef.current) {
      targetEndTimeRef.current = Date.now() + timeLeft * 1000;
    }
    const timer = setInterval(() => {
      if (!targetEndTimeRef.current) return;
      const remaining = Math.max(
        0,
        Math.round((targetEndTimeRef.current - Date.now()) / 1000),
      );
      setTimeLeft(remaining);
      if (remaining <= 0) {
        targetEndTimeRef.current = null;
        handleLogAndCompleteSprint(customFocusMins);
      }
    }, 500);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRunning, customFocusMins, mode, completedSessions]);

  // Sync timer on tab resume
  useEffect(() => {
    const handleSyncOnResume = () => {
      if (
        document.visibilityState === "visible" &&
        isRunning &&
        targetEndTimeRef.current
      ) {
        const remaining = Math.max(
          0,
          Math.round((targetEndTimeRef.current - Date.now()) / 1000),
        );
        setTimeLeft(remaining);
        if (remaining <= 0) {
          targetEndTimeRef.current = null;
          handleLogAndCompleteSprint(customFocusMins);
        }
      }
    };
    document.addEventListener("visibilitychange", handleSyncOnResume);
    window.addEventListener("focus", handleSyncOnResume);
    return () => {
      document.removeEventListener("visibilitychange", handleSyncOnResume);
      window.removeEventListener("focus", handleSyncOnResume);
    };
  }, [isRunning, customFocusMins, handleLogAndCompleteSprint]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  const switchMode = (newMode: TimerMode) => {
    isCompletingRef.current = false;
    targetEndTimeRef.current = null;
    setIsRunning(false);
    setMode(newMode);
    setTimeLeft(getModeTime(newMode));
  };

  const resetTimer = useCallback(
    (targetMode: TimerMode = mode) => {
      isCompletingRef.current = false;
      targetEndTimeRef.current = null;
      setIsRunning(false);
      setTimeLeft(getModeTime(targetMode));
    },
    [mode, getModeTime],
  );

  // Scoped Keyboard Shortcuts — only active on Focus tab or Zen Fullscreen!
  useEffect(() => {
    if (!isActiveTab && !isFullscreen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.code === "Space") {
        e.preventDefault();
        handleToggleTimer();
      } else if (e.key === "f" || e.key === "F") {
        e.preventDefault();
        toggleFullscreen();
      } else if (e.key === "m" || e.key === "M") {
        e.preventDefault();
        audio.toggleMusic();
      } else if (e.key === "Escape" && isFullscreen) {
        e.preventDefault();
        exitFullscreen();
      } else if (e.key === "r" || e.key === "R") {
        e.preventDefault();
        resetTimer(mode);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    isActiveTab,
    isFullscreen,
    handleToggleTimer,
    toggleFullscreen,
    audio,
    exitFullscreen,
    resetTimer,
    mode,
  ]);

  const handleApplyCustomMinutes = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseInt(customMinsInputValue, 10);
    if (!isNaN(val) && val >= 1 && val <= 180) {
      setCustomFocusMins(val);
      if (typeof window !== "undefined") {
        localStorage.setItem(STORAGE_KEYS.CUSTOM_FOCUS_MINS, val.toString());
        localStorage.setItem(STORAGE_KEYS.FOCUS_DURATION, val.toString());
      }
      setShowCustomMinsInput(false);
      if (mode === "focus") {
        setIsRunning(false);
        setTimeLeft(val * 60);
      }
    }
  };

  const handleSelectFocusTask = (taskId: string) => {
    setActiveFocusTaskId(taskId);
    if (typeof window !== "undefined") {
      if (taskId) localStorage.setItem(STORAGE_KEYS.ACTIVE_FOCUS_TASK_ID, taskId);
      else localStorage.removeItem(STORAGE_KEYS.ACTIVE_FOCUS_TASK_ID);
    }
  };

  const incompleteFocusTasks = focusTasks.filter((t) => !t.is_completed);
  const selectedFocusTask = incompleteFocusTasks.find(
    (t) => String(t.id) === activeFocusTaskId,
  );

  const renderModals = () => (
    <>
      <FocusAudioModal
        open={showMusicMenu}
        onClose={() => setShowMusicMenu(false)}
        musicPlaying={audio.musicPlaying}
        onToggleMusic={audio.toggleMusic}
        audioStatusMsg={audio.audioStatusMsg}
        musicVolume={audio.musicVolume}
        onVolumeChange={audio.setMusicVolume}
        useCustomMusic={audio.useCustomMusic}
        selectedMusicPreset={audio.selectedMusicPreset}
        onSelectPreset={audio.handleSelectPreset}
        customMusicUrl={audio.customMusicUrl}
        onCustomMusicUrlChange={audio.setCustomMusicUrl}
        onPlayCustomUrl={audio.handleSetCustomUrl}
        recentMusicUrls={audio.recentMusicUrls}
        activeYtId={audio.activeYtId}
      />
      <CustomSprintModal
        open={showCustomMinsInput}
        value={customMinsInputValue}
        onChange={setCustomMinsInputValue}
        onSubmit={handleApplyCustomMinutes}
        onClose={() => setShowCustomMinsInput(false)}
      />
    </>
  );

  const renderPersistentAudio = () => (
    <>
      <audio
        ref={audio.audioRef}
        src={audio.safeAudioSrc}
        crossOrigin="anonymous"
        loop
        preload="none"
      />
      <div
        className="fixed -top-[9999px] -left-[9999px] w-24 h-24 overflow-hidden pointer-events-none opacity-0"
        aria-hidden="true"
      >
        <div id="kanso-yt-player" />
      </div>

      {audio.activeYtId && audio.musicPlaying && !showMusicMenu && (
        <div className="fixed bottom-20 sm:bottom-6 right-4 z-50 bg-surface border border-border-strong p-2.5 rounded-lg flex items-center gap-3 font-mono text-xs">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-accent shrink-0" />
            <div className="flex flex-col">
              <span className="text-[11px] font-semibold text-foreground flex items-center gap-1">
                <Radio className="w-3 h-3 text-accent" /> YouTube Stream
              </span>
              <span className="text-[9px] text-muted-foreground max-w-[100px] truncate">
                {audio.activeYtId}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={audio.toggleMusic}
            className="px-2.5 py-1 rounded-md bg-surface-muted hover:bg-surface-hover border border-border-subtle text-foreground text-[10px] font-medium transition-colors cursor-pointer"
          >
            Pause
          </button>
          <button
            type="button"
            onClick={audio.stopYouTubeAudio}
            className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-surface-hover transition-colors cursor-pointer"
            title="Stop YouTube Stream"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </>
  );

  // FULLSCREEN MODE
  if (isFullscreen) {
    return (
      <>
        {renderPersistentAudio()}
        <div
          className="fixed inset-0 z-[100] w-screen h-[100dvh] min-h-[100dvh] bg-background text-foreground flex flex-col justify-between p-5 sm:p-8 md:p-12 select-none overflow-hidden"
          style={{ cursor: isIdle && isRunning ? "none" : "default" }}
        >
          <div
            className={`relative z-10 flex items-center justify-between w-full max-w-6xl mx-auto transition-opacity duration-500 ${
              isIdle && isRunning ? "opacity-0 pointer-events-none" : "opacity-100"
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-2 h-2 rounded-full bg-accent shrink-0" />
              <span className="font-mono text-xs sm:text-sm font-semibold tracking-wider uppercase text-foreground">
                {mode === "focus"
                  ? `Focus (${customFocusMins}m)`
                  : mode === "short_break"
                    ? "Short Break"
                    : "Long Break"}
              </span>
              {selectedFocusTask && (
                <span className="hidden md:inline-flex items-center gap-1.5 font-mono text-xs bg-surface-muted border border-border-subtle text-foreground px-2.5 py-0.5 rounded-md truncate max-w-[260px]">
                  <Target className="w-3 h-3 text-accent shrink-0" />
                  <span className="truncate">{selectedFocusTask.title}</span>
                </span>
              )}
              {completedSessions > 0 && (
                <span className="hidden sm:flex items-center gap-1 font-mono text-xs bg-surface-muted border border-border-subtle text-foreground px-2 py-0.5 rounded-md tabular-nums">
                  <Flame className="w-3 h-3 text-accent" />
                  {completedSessions}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowMusicMenu(!showMusicMenu)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-md border text-xs font-mono transition-colors cursor-pointer ${
                  audio.musicPlaying
                    ? "bg-accent-subtle border-accent-border text-accent font-medium"
                    : "bg-surface border-border-subtle text-muted-foreground hover:text-foreground"
                }`}
                title="Focus Audio (M)"
              >
                <Music className="w-3.5 h-3.5" />
                <span className="hidden md:inline">
                  {audio.musicPlaying ? "Audio Playing" : "Focus Audio"}
                </span>
              </button>

              <button
                type="button"
                onClick={audio.handleVolumeButtonClick}
                className={`p-2 rounded-md border transition-colors cursor-pointer ${
                  audio.musicPlaying
                    ? audio.musicVolume === 0
                      ? "badge-hard"
                      : "bg-accent-subtle border-accent-border text-accent"
                    : "bg-surface hover:bg-surface-hover border-border-subtle text-muted-foreground hover:text-foreground"
                }`}
              >
                {audio.musicPlaying ? (
                  audio.musicVolume === 0 ? (
                    <VolumeX className="w-4 h-4" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )
                ) : soundEnabled ? (
                  <Volume2 className="w-4 h-4" />
                ) : (
                  <VolumeX className="w-4 h-4" />
                )}
              </button>

              <button
                type="button"
                onClick={exitFullscreen}
                className="flex items-center gap-2 px-3 py-2 rounded-md bg-surface hover:bg-surface-hover border border-border-subtle text-foreground font-mono text-xs transition-colors cursor-pointer"
                title="Exit Fullscreen (ESC)"
              >
                <Minimize2 className="w-4 h-4 text-muted-foreground" />
                <span className="hidden sm:inline">Exit</span>
              </button>
            </div>
          </div>

          <div className="relative z-10 flex flex-col items-center justify-center my-auto w-full max-w-4xl mx-auto text-center px-2">
            <div
              className={`grid grid-cols-2 sm:flex sm:items-center gap-1 mb-6 sm:mb-10 bg-surface-muted p-1 rounded-lg border border-border-subtle w-full max-w-xs sm:max-w-none transition-opacity duration-500 ${
                isIdle && isRunning ? "opacity-0 pointer-events-none" : "opacity-100"
              }`}
            >
              {(["focus", "short_break", "long_break"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => switchMode(m)}
                  className={`text-xs sm:text-sm font-mono px-3 sm:px-4 py-2 rounded-md transition-colors cursor-pointer whitespace-nowrap border tabular-nums ${
                    mode === m
                      ? "bg-surface text-foreground font-semibold border-border-subtle"
                      : "border-transparent text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {m === "focus"
                    ? `FOCUS (${customFocusMins}M)`
                    : m === "short_break"
                      ? "SHORT (5M)"
                      : "LONG (15M)"}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setShowCustomMinsInput(true)}
                className="text-xs sm:text-sm font-mono px-3 py-2 rounded-md border border-dashed border-border-strong text-muted-foreground hover:text-foreground whitespace-nowrap cursor-pointer"
              >
                CUSTOM
              </button>
            </div>

            <div className="text-7xl xs:text-8xl sm:text-9xl md:text-[14vw] lg:text-[16vw] font-bold font-mono tracking-tighter tabular-nums leading-none text-foreground">
              {formatTime(timeLeft)}
            </div>

            <p className="text-xs sm:text-sm font-mono tracking-widest text-muted-foreground uppercase mt-5">
              {isRunning
                ? mode === "focus"
                  ? "Deep Work Sprint · In The Flow"
                  : "Recharge & Hydrate · Rest Your Eyes"
                : "Timer Paused"}
            </p>

            <div
              className={`flex items-center justify-center gap-3 mt-8 transition-opacity duration-500 ${
                isIdle && isRunning ? "opacity-0 pointer-events-none" : "opacity-100"
              }`}
            >
              <button
                type="button"
                onClick={handleToggleTimer}
                className={`h-12 sm:h-14 px-8 sm:px-10 rounded-lg font-mono text-xs sm:text-sm font-semibold tracking-wider flex items-center gap-2.5 transition-colors cursor-pointer border ${
                  isRunning
                    ? "bg-surface border-border-strong text-foreground hover:bg-surface-hover"
                    : "bg-accent-primary border-transparent text-accent-foreground hover:bg-accent-hover"
                }`}
              >
                {isRunning ? (
                  <>
                    <Pause className="w-4 h-4 fill-current" /> PAUSE
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 fill-current" /> START SPRINT
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => resetTimer(mode)}
                className="h-12 sm:h-14 w-12 sm:w-14 rounded-lg bg-surface border border-border-subtle hover:border-border-strong text-muted-foreground hover:text-foreground flex items-center justify-center transition-colors cursor-pointer"
                title="Reset Timer (R)"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div
            className={`relative z-10 w-full max-w-6xl mx-auto flex items-center justify-between text-[11px] font-mono text-muted-foreground pt-4 border-t border-border-subtle transition-opacity duration-500 ${
              isIdle && isRunning ? "opacity-0 pointer-events-none" : "opacity-100"
            }`}
          >
            <div className="hidden sm:flex items-center gap-4">
              <span>
                <kbd className="px-1.5 py-0.5 bg-surface-muted border border-border-subtle rounded text-foreground">
                  Space
                </kbd>{" "}
                Play/Pause
              </span>
              <span>
                <kbd className="px-1.5 py-0.5 bg-surface-muted border border-border-subtle rounded text-foreground">
                  F
                </kbd>{" "}
                Fullscreen
              </span>
              <span>
                <kbd className="px-1.5 py-0.5 bg-surface-muted border border-border-subtle rounded text-foreground">
                  M
                </kbd>{" "}
                Focus Audio
              </span>
              <span>
                <kbd className="px-1.5 py-0.5 bg-surface-muted border border-border-subtle rounded text-foreground">
                  R
                </kbd>{" "}
                Reset
              </span>
            </div>
            <div className="hidden sm:block font-semibold tracking-wider">
              Kanso
            </div>
          </div>

          {renderModals()}
        </div>
      </>
    );
  }

  if (!showInline) return renderPersistentAudio();

  // INLINE MODE
  return (
    <>
      {renderPersistentAudio()}
      <div className="relative bg-surface border border-border-subtle rounded-lg p-5 sm:p-8 flex flex-col items-center justify-center">
        <div className="w-full flex flex-col sm:flex-row items-center justify-between gap-3 mb-6">
          <div className="grid grid-cols-2 sm:flex sm:items-center gap-1 bg-surface-muted p-1 rounded-md border border-border-subtle w-full sm:w-auto">
            {(["focus", "short_break", "long_break"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => switchMode(m)}
                className={`text-xs font-mono px-3 py-1.5 rounded whitespace-nowrap transition-colors cursor-pointer text-center border tabular-nums ${
                  mode === m
                    ? "bg-surface text-foreground font-semibold border-border-subtle"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                {m === "focus"
                  ? `FOCUS (${customFocusMins}M)`
                  : m === "short_break"
                    ? "SHORT (5M)"
                    : "LONG (15M)"}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setShowCustomMinsInput(true)}
              className="text-xs font-mono px-2.5 py-1.5 rounded border border-dashed border-border-strong text-muted-foreground hover:text-foreground whitespace-nowrap cursor-pointer text-center"
            >
              CUSTOM
            </button>
          </div>

          <div className="flex items-center justify-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setShowMusicMenu(true)}
              className={`p-2 rounded-md border text-xs font-mono transition-colors cursor-pointer ${
                audio.musicPlaying
                  ? "bg-accent-subtle border-accent-border text-accent"
                  : "bg-surface-muted border-border-subtle text-muted-foreground hover:text-foreground hover:border-border-strong"
              }`}
              title="Focus Audio (M)"
            >
              <Music className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={audio.handleVolumeButtonClick}
              className={`p-2 rounded-md border transition-colors cursor-pointer ${
                audio.musicPlaying
                  ? audio.musicVolume === 0
                    ? "badge-hard"
                    : "bg-accent-subtle border-accent-border text-accent"
                  : "bg-surface-muted border-border-subtle hover:border-border-strong text-muted-foreground hover:text-foreground"
              }`}
            >
              {audio.musicPlaying ? (
                audio.musicVolume === 0 ? (
                  <VolumeX className="w-3.5 h-3.5" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" />
                )
              ) : soundEnabled ? (
                <Volume2 className="w-3.5 h-3.5" />
              ) : (
                <VolumeX className="w-3.5 h-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={enterFullscreen}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-surface-muted hover:bg-surface-hover border border-border-subtle hover:border-border-strong text-foreground text-xs font-mono font-medium transition-colors cursor-pointer"
              title="Enter Fullscreen (F)"
            >
              <Maximize2 className="w-3.5 h-3.5 text-accent" />
              <span>Fullscreen</span>
            </button>
          </div>
        </div>

        {/* Minimal Rule-of-3 Focus Task Selector */}
        {incompleteFocusTasks.length > 0 && (
          <div className="mb-4 flex items-center gap-2 text-xs font-mono max-w-md w-full justify-center">
            <Target className="w-3.5 h-3.5 text-accent shrink-0" />
            <label htmlFor="focus-task-select" className="text-muted-foreground shrink-0">
              Focusing on:
            </label>
            <select
              id="focus-task-select"
              value={activeFocusTaskId}
              onChange={(e) => handleSelectFocusTask(e.target.value)}
              className="bg-surface-muted border border-border-subtle rounded-md px-2.5 py-1 text-xs text-foreground focus:outline-none focus:border-accent cursor-pointer max-w-[240px] truncate"
            >
              <option value="">Free session</option>
              {incompleteFocusTasks.map((t) => (
                <option key={t.id} value={String(t.id)}>
                  #{t.priority_order} · {t.title}
                </option>
              ))}
            </select>
          </div>
        )}

        <div
          onClick={enterFullscreen}
          className="my-2 text-center cursor-pointer group"
          title="Click for Fullscreen Zen Mode"
        >
          <div className="text-6xl sm:text-7xl md:text-8xl font-bold font-mono tracking-tighter text-foreground tabular-nums select-none">
            {formatTime(timeLeft)}
          </div>
          <p className="text-[11px] font-mono tracking-widest text-muted-foreground uppercase mt-2.5 group-hover:text-foreground transition-colors">
            {isRunning
              ? mode === "focus"
                ? "Deep Work Sprint · In The Flow"
                : "Resting & Hydrating"
              : "Paused · Click for Fullscreen"}
          </p>
        </div>

        <div className="flex items-center gap-2.5 mt-7 flex-wrap justify-center">
          <button
            type="button"
            onClick={handleToggleTimer}
            className={`h-11 px-6 rounded-md font-mono text-xs font-semibold tracking-wider flex items-center gap-2 transition-colors cursor-pointer border ${
              isRunning
                ? "bg-surface-muted border-border-strong text-foreground hover:bg-surface-hover"
                : "bg-accent-primary border-transparent text-accent-foreground hover:bg-accent-hover"
            }`}
          >
            {isRunning ? (
              <>
                <Pause className="w-3.5 h-3.5 fill-current" /> PAUSE
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current" /> START SPRINT
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => resetTimer(mode)}
            className="h-11 w-11 rounded-md bg-surface-muted border border-border-subtle hover:border-border-strong text-muted-foreground hover:text-foreground flex items-center justify-center transition-colors cursor-pointer"
            title="Reset Timer (R)"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-5 text-[10px] font-mono text-muted-foreground hidden sm:flex items-center gap-2">
          <span>
            <kbd className="px-1.5 py-0.5 bg-surface-muted border border-border-subtle rounded text-foreground">
              Space
            </kbd>{" "}
            play/pause
          </span>
          <span>·</span>
          <span>
            <kbd className="px-1.5 py-0.5 bg-surface-muted border border-border-subtle rounded text-foreground">
              F
            </kbd>{" "}
            fullscreen
          </span>
          <span>·</span>
          <span>
            <kbd className="px-1.5 py-0.5 bg-surface-muted border border-border-subtle rounded text-foreground">
              M
            </kbd>{" "}
            focus audio
          </span>
          <span>·</span>
          <span>
            <kbd className="px-1.5 py-0.5 bg-surface-muted border border-border-subtle rounded text-foreground">
              R
            </kbd>{" "}
            reset
          </span>
        </div>

        {renderModals()}
      </div>
    </>
  );
}
