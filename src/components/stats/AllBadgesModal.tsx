"use client";

import { Search, Trophy, X } from "lucide-react";
import { BadgeItem } from "./badgeUtils";

interface AllBadgesModalProps {
  open: boolean;
  badges: BadgeItem[];
  filteredBadges: BadgeItem[];
  categoryFilter: string;
  onCategoryFilterChange: (cat: string) => void;
  statusFilter: "all" | "unlocked" | "locked";
  onStatusFilterChange: (s: "all" | "unlocked" | "locked") => void;
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  onSelectBadge: (badge: BadgeItem) => void;
  onClose: () => void;
}

export default function AllBadgesModal({
  open,
  badges,
  filteredBadges,
  categoryFilter,
  onCategoryFilterChange,
  statusFilter,
  onStatusFilterChange,
  searchQuery,
  onSearchQueryChange,
  onSelectBadge,
  onClose,
}: AllBadgesModalProps) {
  if (!open) return null;

  const unlockedCount = badges.filter((b) => b.unlocked).length;

  return (
    <div
      className="fixed inset-0 z-[105] flex items-center justify-center p-4"
      style={{ backgroundColor: "var(--overlay-bg)" }}
    >
      <div className="bg-surface border border-border-strong w-full max-w-4xl max-h-[90vh] rounded-lg p-5 flex flex-col relative font-mono">
        <div className="flex items-center justify-between pb-4 border-b border-border-subtle">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-accent-subtle border border-accent-border text-accent rounded-md">
              <Trophy className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-foreground">
                Hall of Achievements & Badges
              </h3>
              <p className="text-xs text-muted-foreground tabular-nums">
                {unlockedCount} of {badges.length} unlocked (
                {Math.round((unlockedCount / badges.length) * 100)}% complete)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-md bg-surface-muted hover:bg-surface-elevated text-muted-foreground hover:text-foreground border border-border-subtle transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="pt-4 pb-2 space-y-3">
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Search badge name, lore, or tier..."
                value={searchQuery}
                onChange={(e) => onSearchQueryChange(e.target.value)}
                className="w-full bg-surface-muted border border-border-subtle rounded-md pl-9 pr-3 py-2 text-xs text-foreground placeholder:text-muted-foreground outline-none focus:border-accent"
              />
            </div>

            <div className="flex items-center bg-surface-muted p-0.5 rounded-md border border-border-subtle self-start sm:self-auto">
              {(["all", "unlocked", "locked"] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => onStatusFilterChange(s)}
                  className={`px-3 py-1 rounded text-xs capitalize transition-colors cursor-pointer border ${
                    statusFilter === s
                      ? "bg-surface text-foreground font-medium border-border-subtle"
                      : "border-transparent text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
            {["All", "DSA", "Streak", "Focus", "Special"].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => onCategoryFilterChange(cat)}
                className={`px-3 py-1 rounded-md text-xs transition-colors cursor-pointer whitespace-nowrap border ${
                  categoryFilter === cat
                    ? "bg-accent-subtle text-accent border-accent-border font-medium"
                    : "bg-surface text-muted-foreground border-border-subtle hover:text-foreground"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto pt-4 pr-1 space-y-3 scrollbar-thin max-h-[55vh]">
          {filteredBadges.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground text-xs">
              No badges found matching your search.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {filteredBadges.map((b) => {
                const Icon = b.icon;
                return (
                  <div
                    key={b.id}
                    onClick={() => b.unlocked && onSelectBadge(b)}
                    className={`p-4 rounded-lg border flex items-start gap-3 transition-colors ${
                      b.unlocked
                        ? "bg-surface hover:bg-surface-elevated border-border-subtle cursor-pointer hover:border-border-strong"
                        : "bg-surface-muted border-border-subtle opacity-45 grayscale cursor-not-allowed"
                    }`}
                  >
                    <div
                      className={`p-2 rounded-md border shrink-0 ${
                        b.unlocked
                          ? "bg-accent-subtle border-accent-border text-accent"
                          : "bg-surface-muted border-border-subtle text-muted-foreground"
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <h4 className="text-xs font-semibold text-foreground truncate">
                          {b.title}
                        </h4>
                        <span className="text-[9px] px-1.5 py-0.5 rounded bg-surface-muted border border-border-subtle text-muted-foreground">
                          {b.tier}
                        </span>
                      </div>
                      <p className="text-[11px] text-muted-foreground mt-1 leading-snug">
                        {b.desc}
                      </p>
                      <p className="text-[10px] text-muted-foreground italic mt-1.5 bg-surface-muted p-1.5 rounded border border-border-subtle">
                        &ldquo;{b.lore}&rdquo;
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
