"use client";

import { useState } from "react";
import { Plus } from "lucide-react";

interface ProblemLoggerProps {
  onLog: (data: {
    problem_title: string;
    platform: string;
    difficulty: string;
    topic_tag: string;
  }) => Promise<void>;
}

const XP_BY_DIFFICULTY: Record<string, number> = {
  Easy: 10,
  Medium: 25,
  Hard: 50,
};

const QUICK_TOPICS = ["DSA", "DP", "Graphs", "Trees", "Arrays", "Greedy"];

export default function ProblemLogger({ onLog }: ProblemLoggerProps) {
  const [title, setTitle] = useState("");
  const [platform, setPlatform] = useState("LeetCode");
  const [difficulty, setDifficulty] = useState("Medium");
  const [topicTag, setTopicTag] = useState("DSA");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const canSubmit = title.trim().length > 0 && !submitting;
  const xpReward = XP_BY_DIFFICULTY[difficulty] ?? 25;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const trimmed = title.trim();
    if (!trimmed) {
      setError("Enter a problem title to log.");
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      await onLog({
        problem_title: trimmed,
        platform,
        difficulty,
        topic_tag: topicTag.trim() || "DSA",
      });
      setTitle("");
    } catch {
      setError("Could not log problem. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="bg-surface border border-border-subtle rounded-lg p-5 transition-colors focus-within:border-border-strong"
    >
      <div className="flex items-center justify-between gap-2 mb-3">
        <label
          htmlFor="problem-title-input"
          className="text-xs font-mono text-foreground font-medium"
        >
          Log Solved Problem{" "}
          <span className="text-accent tabular-nums">(+{xpReward} XP)</span>
        </label>
        <span className="hidden sm:inline text-[10px] font-mono text-muted-foreground">
          Press{" "}
          <kbd className="px-1.5 py-0.5 bg-surface-muted border border-border-subtle rounded text-foreground">
            Enter
          </kbd>{" "}
          to log
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
        <input
          id="problem-title-input"
          type="text"
          placeholder="e.g. Alien Dictionary, Course Schedule"
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            if (error) setError(null);
          }}
          disabled={submitting}
          aria-invalid={Boolean(error)}
          className={`sm:col-span-6 bg-surface-muted border px-3 py-2 text-xs rounded-md text-foreground focus:outline-none font-mono placeholder:text-muted-foreground transition-colors ${
            error
              ? "border-hard-border focus:border-hard-text"
              : "border-border-subtle focus:border-accent"
          }`}
        />
        <select
          aria-label="Platform"
          value={platform}
          onChange={(e) => setPlatform(e.target.value)}
          disabled={submitting}
          className="sm:col-span-2 bg-surface-muted border border-border-subtle px-2.5 py-2 text-xs rounded-md text-foreground focus:outline-none focus:border-accent cursor-pointer font-mono"
        >
          <option value="LeetCode">LeetCode</option>
          <option value="Codeforces">CF</option>
          <option value="GFG">GFG</option>
          <option value="Custom">Custom</option>
        </select>
        <select
          aria-label="Difficulty"
          value={difficulty}
          onChange={(e) => setDifficulty(e.target.value)}
          disabled={submitting}
          className="sm:col-span-2 bg-surface-muted border border-border-subtle px-2.5 py-2 text-xs rounded-md text-foreground focus:outline-none focus:border-accent cursor-pointer font-mono"
        >
          <option value="Easy">Easy</option>
          <option value="Medium">Medium</option>
          <option value="Hard">Hard</option>
        </select>
        <button
          type="submit"
          disabled={submitting}
          aria-disabled={!canSubmit}
          className={`sm:col-span-2 font-mono font-semibold text-xs py-2 px-3 rounded-md transition-colors flex items-center justify-center gap-1 border ${
            canSubmit
              ? "bg-accent-primary hover:bg-accent-hover text-accent-foreground border-transparent cursor-pointer"
              : "bg-surface-muted text-muted-foreground border-border-subtle cursor-pointer hover:text-foreground hover:border-border-strong"
          }`}
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{submitting ? "..." : "Log"}</span>
        </button>
      </div>

      {/* Compact Optional Topic Tag Row */}
      <div className="flex flex-wrap items-center gap-1.5 mt-3 pt-3 border-t border-border-subtle font-mono">
        <span className="text-[10px] text-muted-foreground uppercase mr-1">
          Topic:
        </span>
        {QUICK_TOPICS.map((tag) => {
          const active = topicTag === tag;
          return (
            <button
              key={tag}
              type="button"
              onClick={() => setTopicTag(tag)}
              className={`px-2 py-0.5 rounded text-[10px] border transition-colors cursor-pointer ${
                active
                  ? "bg-accent-subtle text-accent border-accent-border font-medium"
                  : "bg-surface-muted text-muted-foreground border-border-subtle hover:text-foreground"
              }`}
            >
              {tag}
            </button>
          );
        })}
        <input
          type="text"
          aria-label="Custom topic tag"
          placeholder="Custom tag..."
          value={QUICK_TOPICS.includes(topicTag) ? "" : topicTag}
          onChange={(e) => setTopicTag(e.target.value)}
          className="ml-auto w-28 sm:w-32 bg-surface-muted border border-border-subtle rounded px-2 py-0.5 text-[10px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-accent"
        />
      </div>

      {error && (
        <p className="mt-2 text-[11px] font-mono text-hard-text" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
