"use client";

import { Music, Pause, Play, Radio, X } from "lucide-react";

export interface MusicPreset {
  id: string;
  name: string;
  url: string;
  tag: string;
  type: "stream" | "brown_noise" | "binaural" | "rain";
}

export const MUSIC_PRESETS: MusicPreset[] = [
  {
    id: "brown_noise",
    name: "Brownian Waterfall",
    url: "synth",
    tag: "Offline Synth",
    type: "brown_noise",
  },
  {
    id: "binaural",
    name: "Binaural Alpha Waves (10Hz)",
    url: "synth",
    tag: "Offline Synth",
    type: "binaural",
  },
  {
    id: "rain",
    name: "Rain & Thunderstorm",
    url: "synth",
    tag: "Offline Synth",
    type: "rain",
  },
];

export function extractYouTubeId(url: string): string | null {
  if (!url) return null;
  const match = url.match(
    /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|live\/))([\w-]{11})/,
  );
  return match ? match[1] : null;
}

interface FocusAudioModalProps {
  open: boolean;
  onClose: () => void;
  musicPlaying: boolean;
  onToggleMusic: () => void;
  audioStatusMsg: string | null;
  musicVolume: number;
  onVolumeChange: (val: number) => void;
  useCustomMusic: boolean;
  selectedMusicPreset: string;
  onSelectPreset: (preset: MusicPreset) => void;
  customMusicUrl: string;
  onCustomMusicUrlChange: (url: string) => void;
  onPlayCustomUrl: (url: string) => void;
  recentMusicUrls: string[];
  activeYtId: string | null;
}

export default function FocusAudioModal({
  open,
  onClose,
  musicPlaying,
  onToggleMusic,
  audioStatusMsg,
  musicVolume,
  onVolumeChange,
  useCustomMusic,
  selectedMusicPreset,
  onSelectPreset,
  customMusicUrl,
  onCustomMusicUrlChange,
  onPlayCustomUrl,
  recentMusicUrls,
  activeYtId,
}: FocusAudioModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center p-4"
      style={{ backgroundColor: "var(--overlay-bg)" }}
    >
      <div className="w-full max-w-sm bg-surface border border-border-strong rounded-lg p-5 space-y-4 font-mono text-xs">
        <div className="flex items-center justify-between pb-3 border-b border-border-subtle">
          <span className="font-semibold text-foreground flex items-center gap-2">
            <Music className="w-4 h-4 text-accent" /> Focus Audio
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleMusic}
              className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 border ${
                musicPlaying
                  ? "badge-hard hover:opacity-90"
                  : "bg-accent-primary text-accent-foreground hover:bg-accent-hover border-transparent"
              }`}
            >
              {musicPlaying ? (
                <>
                  <Pause className="w-3 h-3 fill-current" /> PAUSE
                </>
              ) : (
                <>
                  <Play className="w-3 h-3 fill-current" /> PLAY
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-surface-hover transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {audioStatusMsg && (
          <div className="text-[11px] px-2.5 py-1.5 rounded-md bg-surface-muted border border-border-subtle flex items-center gap-1.5 text-foreground">
            <Radio
              className={`w-3 h-3 shrink-0 ${musicPlaying ? "text-accent" : "text-muted-foreground"}`}
            />
            <span className="truncate">{audioStatusMsg}</span>
          </div>
        )}

        {/* Volume Slider */}
        <div>
          <div className="flex items-center justify-between text-[11px] text-muted-foreground mb-1.5">
            <span>Volume</span>
            <span className="text-foreground font-medium font-mono tabular-nums">
              {Math.round(musicVolume * 100)}%
            </span>
          </div>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={musicVolume}
            onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
            className="w-full accent-accent cursor-pointer"
          />
        </div>

        {/* Presets */}
        <div className="space-y-1.5">
          <span className="text-[10px] text-muted-foreground uppercase tracking-wider block font-semibold">
            Curated Streams & Offline Audio
          </span>
          {MUSIC_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelectPreset(p)}
              className={`w-full text-left px-3 py-2 rounded-md flex items-center justify-between transition-colors cursor-pointer border ${
                !useCustomMusic && selectedMusicPreset === p.id && musicPlaying
                  ? "bg-accent-subtle border-accent-border text-accent font-semibold"
                  : "bg-surface-muted hover:bg-surface-hover border-border-subtle text-foreground"
              }`}
            >
              <span>{p.name}</span>
              <span className="text-[10px] text-muted-foreground font-normal">
                {p.tag}
              </span>
            </button>
          ))}
        </div>

        {/* Custom Audio Stream & YouTube URL */}
        <div className="pt-3 border-t border-border-subtle space-y-2">
          <span className="text-[10px] text-muted-foreground uppercase tracking-wider block font-semibold">
            Direct Audio or YouTube Stream URL
          </span>
          <div className="flex gap-2">
            <input
              type="url"
              placeholder="Paste YouTube link or .mp3 / icecast URL..."
              value={customMusicUrl}
              onChange={(e) => onCustomMusicUrlChange(e.target.value)}
              className="flex-1 bg-surface-muted border border-border-subtle rounded-md px-2.5 py-1.5 text-foreground text-xs focus:outline-none focus:border-accent"
            />
            <button
              type="button"
              onClick={() => onPlayCustomUrl(customMusicUrl)}
              className="px-3 py-1.5 bg-accent-primary hover:bg-accent-hover text-accent-foreground rounded-md text-xs font-medium transition-colors cursor-pointer"
            >
              Play
            </button>
          </div>

          {recentMusicUrls.length > 0 && (
            <div className="space-y-1.5 pt-1">
              <span className="text-[10px] text-muted-foreground uppercase tracking-wider block font-semibold">
                Recent Stream URLs (Last 3)
              </span>
              <div className="flex flex-col gap-1.5">
                {recentMusicUrls.map((url, idx) => {
                  const ytId = extractYouTubeId(url);
                  const label = ytId
                    ? `YouTube Stream (${ytId})`
                    : url.replace(/^https?:\/\//, "").slice(0, 36);
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        onCustomMusicUrlChange(url);
                        onPlayCustomUrl(url);
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-md bg-surface-muted hover:bg-surface-hover text-[11px] text-foreground border border-border-subtle flex items-center justify-between gap-2 transition-colors cursor-pointer"
                      title={url}
                    >
                      <span className="truncate flex items-center gap-1.5">
                        <Play className="w-3 h-3 text-accent shrink-0" />
                        <span className="truncate">{label}</span>
                      </span>
                      <span className="text-[9px] text-muted-foreground shrink-0 font-mono uppercase">
                        {ytId ? "YouTube" : "Audio"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {activeYtId && musicPlaying && (
            <div className="mt-2 p-2.5 rounded-md border border-accent-border bg-accent-subtle text-accent flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 font-semibold text-[11px]">
                <Radio className="w-3.5 h-3.5 text-accent" /> YouTube Audio
                Active
              </span>
              <span className="text-[10px] text-muted-foreground font-normal">
                Plays in background
              </span>
            </div>
          )}

          {useCustomMusic && customMusicUrl && !activeYtId && (
            <span className="text-[10px] text-accent flex items-center gap-1 font-medium">
              ✓ Playing direct stream (saved)
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
