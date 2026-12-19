"use client";

import confetti from "canvas-confetti";
import { Sparkles, X } from "lucide-react";
import { BadgeItem } from "./badgeUtils";

interface BadgeCelebrationModalProps {
  badge: BadgeItem | null;
  onClose: () => void;
  onReplaySound: () => void;
}

export default function BadgeCelebrationModal({
  badge,
  onClose,
  onReplaySound,
}: BadgeCelebrationModalProps) {
  if (!badge) return null;
  const Icon = badge.icon;

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center p-4"
      style={{ backgroundColor: "var(--overlay-bg)" }}
    >
      <div className="bg-surface border border-border-strong w-full max-w-md rounded-lg p-6 text-center space-y-4 relative font-mono">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 text-muted-foreground hover:text-foreground p-1.5 rounded-md bg-surface-muted hover:bg-surface-elevated border border-border-subtle transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="mx-auto w-16 h-16 rounded-lg bg-accent-subtle border border-accent-border flex items-center justify-center text-accent">
          <Icon className="w-8 h-8" />
        </div>

        <div>
          <span className="text-[10px] uppercase font-semibold tracking-widest text-accent bg-accent-subtle border border-accent-border px-2.5 py-0.5 rounded-md inline-block mb-2">
            {badge.tier} Tier Milestone
          </span>
          <h3 className="text-lg font-semibold text-foreground">
            {badge.title}
          </h3>
          <p className="text-xs text-muted-foreground mt-2">{badge.desc}</p>
          <p className="text-[11px] text-muted-foreground italic mt-2 bg-surface-muted p-2.5 rounded-md border border-border-subtle">
            &ldquo;{badge.lore}&rdquo;
          </p>
        </div>

        <div className="flex gap-2 pt-2">
          <button
            type="button"
            onClick={() => {
              onReplaySound();
              confetti({
                particleCount: 100,
                spread: 70,
                origin: { y: 0.5 },
              });
            }}
            className="flex-1 py-2 px-4 rounded-md bg-accent-primary hover:bg-accent-hover text-accent-foreground font-medium text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" /> Celebrate Again
          </button>
          <button
            type="button"
            onClick={onClose}
            className="py-2 px-4 rounded-md bg-surface-muted hover:bg-surface-elevated text-foreground border border-border-subtle text-xs transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
