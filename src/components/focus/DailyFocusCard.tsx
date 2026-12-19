"use client";

import { useState } from "react";
import { Check, Edit2, Loader2, Plus, Trash2 } from "lucide-react";
import { DailyFocus } from "@/types";

interface DailyFocusCardProps {
  slotNumber: number;
  item?: DailyFocus;
  onSave: (priority: number, title: string) => Promise<void>;
  onToggle: (item: DailyFocus) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
}

export default function DailyFocusCard({
  slotNumber,
  item,
  onSave,
  onToggle,
  onDelete,
}: DailyFocusCardProps) {
  const [inputValue, setInputValue] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim()) return;

    setLoading(true);
    setError(null);
    try {
      await onSave(slotNumber, inputValue.trim());
      setInputValue("");
      setIsEditing(false);
    } catch (err) {
      console.error("Save failed:", err);
      setError("Failed to save task.");
    } finally {
      setLoading(false);
    }
  };

  const handleToggle = async () => {
    if (!item) return;
    setLoading(true);
    try {
      await onToggle(item);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!item) return;
    setLoading(true);
    try {
      await onDelete(item.id);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className={`p-3 rounded-md border transition-colors ${
        item?.is_completed
          ? "bg-surface-muted border-border-subtle text-muted-foreground"
          : item
            ? "bg-surface border-border-subtle text-foreground"
            : "bg-surface-muted/50 border-dashed border-border-subtle text-muted-foreground hover:border-border-strong"
      }`}
    >
      <div className="flex items-center gap-2.5">
        {/* Priority Badge */}
        <span className="font-mono text-[11px] font-semibold text-accent bg-accent-subtle px-1.5 py-0.5 rounded border border-accent-border tabular-nums shrink-0">
          #{slotNumber}
        </span>

        {/* Existing Item View */}
        {item && !isEditing ? (
          <div className="flex-1 flex items-center justify-between min-w-0 gap-2">
            <span
              className={`text-xs font-mono font-medium truncate ${
                item.is_completed
                  ? "line-through text-muted-foreground"
                  : "text-foreground"
              }`}
              title={item.title}
            >
              {item.title}
            </span>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setInputValue(item.title);
                  setIsEditing(true);
                }}
                className="p-1 text-muted-foreground hover:text-foreground rounded hover:bg-surface-hover transition-colors cursor-pointer"
                title="Edit task"
              >
                <Edit2 className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={handleDelete}
                disabled={loading}
                className="p-1 text-muted-foreground hover:text-hard-text rounded hover:bg-hard-bg transition-colors cursor-pointer"
                title="Clear slot"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={handleToggle}
                disabled={loading}
                className={`p-1 rounded border transition-colors cursor-pointer ${
                  item.is_completed
                    ? "bg-accent-subtle border-accent-border text-accent"
                    : "bg-surface-muted border-border-subtle text-muted-foreground hover:bg-surface-hover hover:text-foreground"
                }`}
                title={item.is_completed ? "Mark incomplete" : "Mark completed"}
              >
                {loading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Check className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>
        ) : (
          /* Empty Slot Input Form */
          <form
            onSubmit={handleSubmit}
            className="flex-1 flex items-center gap-2 min-w-0"
          >
            <input
              type="text"
              placeholder={`Priority #${slotNumber}...`}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              disabled={loading}
              className="flex-1 min-w-0 bg-transparent text-xs text-foreground placeholder:text-muted-foreground focus:outline-none font-mono"
              autoFocus={isEditing}
            />
            <button
              type="submit"
              disabled={loading || !inputValue.trim()}
              className={`px-2 py-1 text-[11px] rounded font-mono font-medium transition-colors flex items-center gap-1 border shrink-0 ${
                inputValue.trim() && !loading
                  ? "bg-accent-primary hover:bg-accent-hover text-accent-foreground border-transparent cursor-pointer"
                  : "bg-surface-muted text-muted-foreground border-border-subtle cursor-not-allowed"
              }`}
            >
              {loading ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : isEditing ? (
                "Save"
              ) : (
                <>
                  <Plus className="w-3 h-3" /> Set
                </>
              )}
            </button>
            {isEditing && (
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="text-[11px] text-muted-foreground hover:text-foreground px-1 cursor-pointer"
              >
                Cancel
              </button>
            )}
          </form>
        )}
      </div>
      {error && (
        <p className="text-[10px] text-hard-text mt-1.5 pl-8 font-mono">
          {error}
        </p>
      )}
    </div>
  );
}
