"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { STORAGE_KEYS } from "@/lib/storage/keys";
import {
  extractYouTubeId,
  MUSIC_PRESETS,
  MusicPreset,
} from "./FocusAudioModal";

export interface YouTubePlayer {
  playVideo: () => void;
  pauseVideo: () => void;
  stopVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  setVolume: (volume: number) => void;
  getVolume: () => number;
  mute: () => void;
  unMute: () => void;
  loadVideoById?: (
    videoId: string | { videoId: string; startSeconds?: number },
  ) => void;
  destroy: () => void;
  getPlayerState: () => number;
}

export interface YouTubePlayerOptions {
  height?: string | number;
  width?: string | number;
  videoId?: string;
  playerVars?: Record<string, unknown>;
  events?: {
    onReady?: (event: { target: YouTubePlayer }) => void;
    onStateChange?: (event: { data: number; target: YouTubePlayer }) => void;
    onError?: (event: unknown) => void;
  };
}

export interface YouTubeNamespace {
  Player: new (
    elementId: string | HTMLElement,
    options: YouTubePlayerOptions,
  ) => YouTubePlayer;
}

declare global {
  interface Window {
    YT?: YouTubeNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

export function useFocusAudio(soundEnabled: boolean, onToggleSound: () => void) {
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [selectedMusicPreset, setSelectedMusicPreset] = useState("brown_noise");
  const [customMusicUrl, setCustomMusicUrl] = useState("");
  const [recentMusicUrls, setRecentMusicUrls] = useState<string[]>([]);
  const [useCustomMusic, setUseCustomMusic] = useState(false);
  const [musicVolume, setMusicVolume] = useState(0.4);
  const [audioStatusMsg, setAudioStatusMsg] = useState<string | null>(null);
  const [activeYtId, setActiveYtId] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const ytPlayerRef = useRef<YouTubePlayer | null>(null);
  const prevVolumeRef = useRef<number>(0.4);
  const synthCtxRef = useRef<AudioContext | null>(null);
  const synthNodesRef = useRef<{
    source?: AudioBufferSourceNode | OscillatorNode;
    rightOsc?: OscillatorNode;
    gainNode?: GainNode;
  } | null>(null);

  // Load YouTube IFrame API once
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.YT && window.YT.Player) return;
    if (document.getElementById("kanso-yt-script")) return;

    const tag = document.createElement("script");
    tag.id = "kanso-yt-script";
    tag.src = "https://www.youtube.com/iframe_api";
    const firstScriptTag = document.getElementsByTagName("script")[0];
    if (firstScriptTag?.parentNode) {
      firstScriptTag.parentNode.insertBefore(tag, firstScriptTag);
    } else {
      document.head.appendChild(tag);
    }
  }, []);

  // Load saved custom music URLs from STORAGE_KEYS (with legacy fallback)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const savedUrl =
      localStorage.getItem(STORAGE_KEYS.CUSTOM_MUSIC_URL) ||
      localStorage.getItem("streakflow_custom_music_url");
    if (savedUrl) setCustomMusicUrl(savedUrl);

    try {
      const rawRecents =
        localStorage.getItem(STORAGE_KEYS.RECENT_MUSIC_URLS) ||
        localStorage.getItem("streakflow_recent_music_urls") ||
        "[]";
      const parsed = JSON.parse(rawRecents);
      if (Array.isArray(parsed)) {
        setRecentMusicUrls(parsed.slice(0, 3));
      }
    } catch {}
  }, []);

  const playNotes = useCallback(
    (notes: Array<{ freq: number; delay: number; gain: number; dur: number }>) => {
      if (!soundEnabled || typeof window === "undefined") return;
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const now = ctx.currentTime;
        notes.forEach((n) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.frequency.setValueAtTime(n.freq, now + n.delay);
          gain.gain.setValueAtTime(n.gain, now + n.delay);
          gain.gain.exponentialRampToValueAtTime(0.001, now + n.delay + n.dur);
          osc.start(now + n.delay);
          osc.stop(now + n.delay + n.dur);
        });
      } catch {}
    },
    [soundEnabled],
  );

  const playStartSound = useCallback(
    () =>
      playNotes([
        { freq: 440, delay: 0, gain: 0.2, dur: 0.25 },
        { freq: 554.37, delay: 0.08, gain: 0.2, dur: 0.25 },
        { freq: 659.25, delay: 0.16, gain: 0.2, dur: 0.25 },
      ]),
    [playNotes],
  );

  const playPauseSound = useCallback(
    () =>
      playNotes([
        { freq: 554.37, delay: 0, gain: 0.2, dur: 0.2 },
        { freq: 440, delay: 0.08, gain: 0.2, dur: 0.2 },
      ]),
    [playNotes],
  );

  const playEndChime = useCallback(
    () =>
      playNotes([
        { freq: 587.33, delay: 0, gain: 0.3, dur: 0.5 },
        { freq: 880, delay: 0.15, gain: 0.35, dur: 0.8 },
      ]),
    [playNotes],
  );

  const stopSynth = useCallback(() => {
    if (synthNodesRef.current) {
      try {
        synthNodesRef.current.source?.stop();
        synthNodesRef.current.source?.disconnect();
        synthNodesRef.current.rightOsc?.stop();
        synthNodesRef.current.rightOsc?.disconnect();
      } catch {}
      synthNodesRef.current = null;
    }
  }, []);

  const startBrownNoise = useCallback(
    (ctx: AudioContext, vol: number) => {
      stopSynth();
      const bufferSize = ctx.sampleRate * 5;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let lastOut = 0.0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.02 * white) / 1.02;
        data[i] = lastOut * 3.5;
      }
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(650, ctx.currentTime);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol * 0.7, ctx.currentTime);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      source.start();
      synthNodesRef.current = { source, gainNode: gain };
    },
    [stopSynth],
  );

  const startRainSynth = useCallback(
    (ctx: AudioContext, vol: number) => {
      stopSynth();
      const bufferSize = ctx.sampleRate * 5;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let b0 = 0,
        b1 = 0,
        b2 = 0,
        b3 = 0,
        b4 = 0,
        b5 = 0,
        b6 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.969 * b2 + white * 0.153852;
        b3 = 0.8665 * b3 + white * 0.3104856;
        b4 = 0.55 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.016898;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.12;
        b6 = white * 0.115926;
      }
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(1200, ctx.currentTime);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol * 0.8, ctx.currentTime);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      source.start();
      synthNodesRef.current = { source, gainNode: gain };
    },
    [stopSynth],
  );

  const startBinaural = useCallback(
    (ctx: AudioContext, vol: number) => {
      stopSynth();
      const oscLeft = ctx.createOscillator();
      const oscRight = ctx.createOscillator();
      oscLeft.type = "sine";
      oscRight.type = "sine";
      oscLeft.frequency.setValueAtTime(200, ctx.currentTime);
      oscRight.frequency.setValueAtTime(210, ctx.currentTime);
      const pannerLeft = ctx.createStereoPanner
        ? ctx.createStereoPanner()
        : null;
      const pannerRight = ctx.createStereoPanner
        ? ctx.createStereoPanner()
        : null;
      if (pannerLeft) pannerLeft.pan.setValueAtTime(-0.8, ctx.currentTime);
      if (pannerRight) pannerRight.pan.setValueAtTime(0.8, ctx.currentTime);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol * 0.25, ctx.currentTime);
      if (pannerLeft && pannerRight) {
        oscLeft.connect(pannerLeft);
        pannerLeft.connect(gain);
        oscRight.connect(pannerRight);
        pannerRight.connect(gain);
      } else {
        oscLeft.connect(gain);
        oscRight.connect(gain);
      }
      gain.connect(ctx.destination);
      oscLeft.start();
      oscRight.start();
      synthNodesRef.current = {
        source: oscLeft,
        rightOsc: oscRight,
        gainNode: gain,
      };
    },
    [stopSynth],
  );

  const activePreset =
    MUSIC_PRESETS.find((p) => p.id === selectedMusicPreset) || MUSIC_PRESETS[0];
  const currentMusicUrl = useCustomMusic ? customMusicUrl : activePreset.url;
  const safeAudioSrc = activeYtId ? undefined : currentMusicUrl;

  const createOrLoadYTPlayer = useCallback(
    (videoId: string) => {
      const initPlayer = () => {
        if (!window.YT || !window.YT.Player) return;
        const container = document.getElementById("kanso-yt-player");
        if (!container) return;

        if (
          ytPlayerRef.current &&
          typeof ytPlayerRef.current.loadVideoById === "function"
        ) {
          try {
            ytPlayerRef.current.loadVideoById(videoId);
            ytPlayerRef.current.setVolume(Math.round(musicVolume * 100));
            if (musicVolume === 0) ytPlayerRef.current.mute();
            else ytPlayerRef.current.unMute();
            ytPlayerRef.current.playVideo();
            return;
          } catch {}
        }

        try {
          ytPlayerRef.current = new window.YT.Player("kanso-yt-player", {
            height: "100",
            width: "100",
            videoId,
            playerVars: {
              autoplay: 1,
              controls: 0,
              disablekb: 1,
              fs: 0,
              playsinline: 1,
              rel: 0,
              origin:
                typeof window !== "undefined"
                  ? window.location.origin
                  : undefined,
            },
            events: {
              onReady: (event) => {
                try {
                  event.target.setVolume(Math.round(musicVolume * 100));
                  if (musicVolume === 0) event.target.mute();
                  else event.target.unMute();
                  event.target.playVideo();
                } catch {}
              },
              onStateChange: (event) => {
                if (event.data === 0) {
                  try {
                    event.target.seekTo(0, true);
                    event.target.playVideo();
                  } catch {}
                } else if (event.data === 1) {
                  setMusicPlaying(true);
                  setAudioStatusMsg(`Streaming YouTube Audio (${videoId})`);
                }
              },
              onError: () => {
                setAudioStatusMsg("YouTube playback error. Try another video.");
              },
            },
          });
        } catch {}
      };

      if (typeof window === "undefined") return;
      if (window.YT && window.YT.Player) {
        initPlayer();
      } else {
        const prevReady = window.onYouTubeIframeAPIReady;
        window.onYouTubeIframeAPIReady = () => {
          if (typeof prevReady === "function") prevReady();
          initPlayer();
        };
        const interval = setInterval(() => {
          if (window.YT && window.YT.Player) {
            clearInterval(interval);
            initPlayer();
          }
        }, 200);
        setTimeout(() => clearInterval(interval), 4000);
      }
    },
    [musicVolume],
  );

  const playAudioStream = useCallback(
    (url: string) => {
      stopSynth();
      const ytId = extractYouTubeId(url);
      if (ytId) {
        if (audioRef.current) audioRef.current.pause();
        setActiveYtId(ytId);
        setMusicPlaying(true);
        setAudioStatusMsg(`Streaming YouTube Audio (${ytId})`);
        createOrLoadYTPlayer(ytId);
        return;
      }

      try {
        ytPlayerRef.current?.stopVideo?.();
      } catch {}
      setActiveYtId(null);
      if (!audioRef.current) return;

      setAudioStatusMsg("Connecting direct stream...");
      audioRef.current.crossOrigin = "anonymous";
      audioRef.current.src = url;
      audioRef.current.volume = musicVolume;
      audioRef.current.load();

      audioRef.current
        .play()
        .then(() => {
          setMusicPlaying(true);
          setAudioStatusMsg("Playing Direct Stream");
        })
        .catch(() => {
          setAudioStatusMsg(
            "Direct stream unreachable. Paste direct .mp3 / icecast URL or YouTube link.",
          );
          setMusicPlaying(false);
        });
    },
    [musicVolume, stopSynth, createOrLoadYTPlayer],
  );

  const startOfflineSynth = useCallback(
    (type: "brown_noise" | "binaural" | "rain") => {
      try {
        ytPlayerRef.current?.stopVideo?.();
      } catch {}
      setActiveYtId(null);
      audioRef.current?.pause();
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        if (!AudioCtx) return;
        if (!synthCtxRef.current || synthCtxRef.current.state === "closed") {
          synthCtxRef.current = new AudioCtx();
        }
        if (synthCtxRef.current.state === "suspended") {
          synthCtxRef.current.resume();
        }
        if (type === "brown_noise") {
          startBrownNoise(synthCtxRef.current, musicVolume);
          setAudioStatusMsg("Synthesizing Brownian Waterfall (Offline)");
        } else if (type === "binaural") {
          startBinaural(synthCtxRef.current, musicVolume);
          setAudioStatusMsg("Synthesizing 10Hz Alpha Waves (Offline)");
        } else {
          startRainSynth(synthCtxRef.current, musicVolume);
          setAudioStatusMsg("Synthesizing Rain & Storm (Offline)");
        }
        setMusicPlaying(true);
      } catch {}
    },
    [musicVolume, startBinaural, startBrownNoise, startRainSynth],
  );

  const toggleMusic = useCallback(() => {
    if (musicPlaying) {
      audioRef.current?.pause();
      stopSynth();
      if (activeYtId) {
        try {
          ytPlayerRef.current?.pauseVideo?.();
        } catch {}
      }
      setMusicPlaying(false);
      setAudioStatusMsg("Paused");
    } else {
      if (activeYtId && ytPlayerRef.current?.playVideo) {
        try {
          ytPlayerRef.current.playVideo();
          setMusicPlaying(true);
          setAudioStatusMsg(`Streaming YouTube Audio (${activeYtId})`);
          return;
        } catch {}
      }
      if (useCustomMusic && customMusicUrl) {
        playAudioStream(customMusicUrl);
      } else if (activePreset.type === "stream") {
        playAudioStream(activePreset.url);
      } else {
        startOfflineSynth(activePreset.type);
      }
    }
  }, [
    musicPlaying,
    stopSynth,
    activeYtId,
    useCustomMusic,
    customMusicUrl,
    activePreset,
    playAudioStream,
    startOfflineSynth,
  ]);

  const stopYouTubeAudio = useCallback(() => {
    try {
      ytPlayerRef.current?.stopVideo?.();
    } catch {}
    setActiveYtId(null);
    setMusicPlaying(false);
    setAudioStatusMsg("Audio stopped");
  }, []);

  const handleSelectPreset = useCallback(
    (preset: MusicPreset) => {
      setSelectedMusicPreset(preset.id);
      setUseCustomMusic(false);
      try {
        ytPlayerRef.current?.stopVideo?.();
      } catch {}
      setActiveYtId(null);
      if (preset.type === "stream") {
        playAudioStream(preset.url);
      } else {
        startOfflineSynth(preset.type);
      }
    },
    [playAudioStream, startOfflineSynth],
  );

  const handleSetCustomUrl = useCallback(
    (url: string) => {
      const trimmed = url.trim();
      if (!trimmed) return;
      setCustomMusicUrl(trimmed);
      setUseCustomMusic(true);
      if (typeof window !== "undefined") {
        localStorage.setItem(STORAGE_KEYS.CUSTOM_MUSIC_URL, trimmed);
        setRecentMusicUrls((prev) => {
          const updated = [trimmed, ...prev.filter((u) => u !== trimmed)].slice(
            0,
            3,
          );
          localStorage.setItem(
            STORAGE_KEYS.RECENT_MUSIC_URLS,
            JSON.stringify(updated),
          );
          return updated;
        });
      }
      playAudioStream(trimmed);
    },
    [playAudioStream],
  );

  const handleVolumeButtonClick = useCallback(() => {
    if (musicPlaying) {
      if (musicVolume > 0) {
        prevVolumeRef.current = musicVolume;
        setMusicVolume(0);
      } else {
        setMusicVolume(prevVolumeRef.current > 0 ? prevVolumeRef.current : 0.4);
      }
    } else {
      onToggleSound();
    }
  }, [musicPlaying, musicVolume, onToggleSound]);

  // Sync volume across all audio backends
  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = musicVolume;
    if (synthNodesRef.current?.gainNode && synthCtxRef.current) {
      const targetGain =
        activePreset.type === "binaural"
          ? musicVolume * 0.25
          : musicVolume * 0.7;
      synthNodesRef.current.gainNode.gain.setValueAtTime(
        targetGain,
        synthCtxRef.current.currentTime,
      );
    }
    if (ytPlayerRef.current) {
      try {
        if (musicVolume === 0) ytPlayerRef.current.mute?.();
        else {
          ytPlayerRef.current.unMute?.();
          ytPlayerRef.current.setVolume?.(Math.round(musicVolume * 100));
        }
      } catch {}
    }
  }, [musicVolume, activePreset.type]);

  useEffect(() => {
    return () => {
      stopSynth();
      if (synthCtxRef.current && synthCtxRef.current.state !== "closed") {
        synthCtxRef.current.close().catch(() => {});
      }
    };
  }, [stopSynth]);

  return {
    audioRef,
    safeAudioSrc,
    musicPlaying,
    selectedMusicPreset,
    customMusicUrl,
    setCustomMusicUrl,
    recentMusicUrls,
    useCustomMusic,
    musicVolume,
    setMusicVolume,
    audioStatusMsg,
    activeYtId,
    playStartSound,
    playPauseSound,
    playEndChime,
    toggleMusic,
    stopYouTubeAudio,
    handleSelectPreset,
    handleSetCustomUrl,
    handleVolumeButtonClick,
  };
}
