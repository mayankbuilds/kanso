"use client";

import { Sliders, X } from "lucide-react";

interface CustomSprintModalProps {
  open: boolean;
  value: string;
  onChange: (val: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
}

export default function CustomSprintModal({
  open,
  value,
  onChange,
  onSubmit,
  onClose,
}: CustomSprintModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[125] flex items-center justify-center p-4"
      style={{ backgroundColor: "var(--overlay-bg)" }}
    >
      <form
        onSubmit={onSubmit}
        className="w-full max-w-xs bg-surface border border-border-strong rounded-lg p-5 space-y-4 font-mono text-xs"
      >
        <div className="flex items-center justify-between pb-2 border-b border-border-subtle">
          <span className="font-semibold text-foreground flex items-center gap-1.5">
            <Sliders className="w-4 h-4 text-accent" /> Custom Sprint Time
          </span>
          <button
            type="button"
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div>
          <label className="text-[11px] text-muted-foreground block mb-1.5">
            Sprint Duration (1 - 180 minutes):
          </label>
          <input
            type="number"
            min="1"
            max="180"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="w-full bg-surface-muted border border-border-subtle rounded-md px-3 py-2 text-foreground text-base font-semibold outline-none focus:border-accent tabular-nums"
            autoFocus
          />
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {[15, 30, 45, 60, 90, 120].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => onChange(m.toString())}
              className="py-1.5 rounded-md bg-surface-muted hover:bg-surface-hover border border-border-subtle text-muted-foreground hover:text-foreground text-[11px] cursor-pointer tabular-nums"
            >
              {m}m
            </button>
          ))}
        </div>
        <button
          type="submit"
          className="w-full py-2 bg-accent-primary hover:bg-accent-hover text-accent-foreground font-semibold rounded-md transition-colors cursor-pointer"
        >
          Apply Sprint Time
        </button>
      </form>
    </div>
  );
}
