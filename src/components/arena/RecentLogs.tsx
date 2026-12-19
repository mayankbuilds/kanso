"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Edit3,
  Trash2,
  List,
  Search,
  X,
  Check,
  Code2,
  ExternalLink,
  Calendar,
} from "lucide-react";
import { CodingLog } from "@/types";
import { api } from "@/lib/api";

interface RecentLogsProps {
  logs: CodingLog[];
  onUpdateLog?: (
    id: number,
    data: {
      problem_title?: string;
      platform?: string;
      difficulty?: string;
      topic_tag?: string;
    },
  ) => Promise<void>;
  onDeleteLog?: (id: number) => Promise<void>;
  onRefresh?: () => Promise<void>;
  dateFilter?: string | null;
  onClearDateFilter?: () => void;
}

const PLATFORMS = [
  "LeetCode",
  "Codeforces",
  "GFG",
  "CodeChef",
  "HackerRank",
  "AtCoder",
  "Custom",
  "Other",
];
const DIFFICULTIES = ["Easy", "Medium", "Hard"];

function getDifficultyBadgeClass(difficulty: string) {
  if (difficulty === "Easy") return "badge-easy";
  if (difficulty === "Hard") return "badge-hard";
  return "badge-medium";
}

function formatLogDate(raw: string) {
  return raw ? raw.slice(0, 10) : "";
}

function isSafeUrl(url?: string | null): url is string {
  if (!url) return false;
  return /^https?:\/\//i.test(url);
}

export default function RecentLogs({
  logs,
  onUpdateLog,
  onDeleteLog,
  onRefresh,
  dateFilter,
  onClearDateFilter,
}: RecentLogsProps) {
  // Edit Dialog State
  const [editingLog, setEditingLog] = useState<CodingLog | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editPlatform, setEditPlatform] = useState("LeetCode");
  const [editDifficulty, setEditDifficulty] = useState("Medium");
  const [editTag, setEditTag] = useState("DSA");
  const [savingEdit, setSavingEdit] = useState(false);

  // All Submissions Modal State
  const [showAllModal, setShowAllModal] = useState(false);
  const [allLogs, setAllLogs] = useState<CodingLog[]>([]);
  const [loadingAll, setLoadingAll] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterPlatform, setFilterPlatform] = useState("All");
  const [filterDifficulty, setFilterDifficulty] = useState("All");

  const openEdit = (log: CodingLog) => {
    setEditingLog(log);
    setEditTitle(log.problem_title);
    setEditPlatform(log.platform);
    setEditDifficulty(log.difficulty);
    setEditTag(log.topic_tag || "DSA");
  };

  const closeEdit = () => {
    setEditingLog(null);
  };

  const handleSaveEdit = async () => {
    if (!editingLog || !editTitle.trim()) return;
    setSavingEdit(true);
    try {
      if (onUpdateLog) {
        await onUpdateLog(editingLog.id, {
          problem_title: editTitle.trim(),
          platform: editPlatform,
          difficulty: editDifficulty,
          topic_tag: editTag.trim() || "DSA",
        });
      } else {
        await api.updateCodingLog(editingLog.id, {
          problem_title: editTitle.trim(),
          platform: editPlatform,
          difficulty: editDifficulty,
          topic_tag: editTag.trim() || "DSA",
        });
        if (onRefresh) await onRefresh();
      }

      // Update local allLogs if open
      setAllLogs((prev) =>
        prev.map((l) =>
          l.id === editingLog.id
            ? {
                ...l,
                problem_title: editTitle.trim(),
                platform: editPlatform,
                difficulty: editDifficulty,
                topic_tag: editTag.trim() || "DSA",
              }
            : l,
        ),
      );

      closeEdit();
    } catch (err) {
      console.error("Failed to update log:", err);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      if (onDeleteLog) {
        await onDeleteLog(id);
      } else {
        await api.deleteCodingLog(id);
        if (onRefresh) await onRefresh();
      }
      setAllLogs((prev) => prev.filter((l) => l.id !== id));
      if (editingLog?.id === id) closeEdit();
    } catch (err) {
      console.error("Failed to delete log:", err);
    }
  };

  const openAllSubmissions = useCallback(
    async (withDate?: string) => {
      setShowAllModal(true);
      if (withDate) {
        setSearchQuery("");
        setFilterPlatform("All");
        setFilterDifficulty("All");
      }
      setLoadingAll(true);
      try {
        const data = await api.getRecentLogs(500, 0);
        setAllLogs(data);
      } catch (err) {
        console.error("Failed to fetch all logs:", err);
      } finally {
        setLoadingAll(false);
      }
    },
    [],
  );

  // Automatically open ledger filtered to date when user clicks a Heatmap cell
  useEffect(() => {
    if (dateFilter) {
      openAllSubmissions(dateFilter);
    }
  }, [dateFilter, openAllSubmissions]);

  const handleCloseAllModal = () => {
    setShowAllModal(false);
    if (dateFilter && onClearDateFilter) {
      onClearDateFilter();
    }
  };

  // Filtered list for "All Submissions" modal
  const filteredAllLogs = allLogs.filter((log) => {
    const matchesSearch =
      log.problem_title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      log.topic_tag.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesPlatform =
      filterPlatform === "All" || log.platform === filterPlatform;
    const matchesDiff =
      filterDifficulty === "All" || log.difficulty === filterDifficulty;
    const matchesDate =
      !dateFilter || formatLogDate(log.solved_at) === dateFilter;
    return matchesSearch && matchesPlatform && matchesDiff && matchesDate;
  });

  return (
    <div className="bg-surface border border-border-subtle rounded-lg p-5 space-y-3">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-border-subtle">
        <h3 className="text-xs font-mono text-foreground uppercase tracking-wider flex items-center gap-1.5 font-semibold">
          <Code2 className="w-3.5 h-3.5 text-accent" /> Recent Submissions
        </h3>
        <button
          type="button"
          onClick={() => openAllSubmissions()}
          className="text-[11px] font-mono text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1 cursor-pointer bg-surface-muted hover:bg-surface-hover px-2.5 py-1 rounded-md border border-border-subtle"
        >
          <List className="w-3.5 h-3.5" />
          <span>View All</span>
        </button>
      </div>

      {logs.length === 0 ? (
        <div className="text-xs font-mono text-muted-foreground p-6 border border-dashed border-border-subtle rounded-md text-center bg-surface-muted/40">
          No problems logged yet. Complete a problem in the arena to start your
          record.
        </div>
      ) : (
        <div className="space-y-1.5">
          {logs.map((log) => (
            <div
              key={log.id}
              className="group flex items-center justify-between gap-3 px-3 py-2.5 bg-surface hover:bg-surface-elevated border border-border-subtle hover:border-border-strong rounded-md transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <span
                  className={`text-[10px] font-mono font-medium px-1.5 py-0.5 rounded border shrink-0 w-[52px] text-center ${getDifficultyBadgeClass(
                    log.difficulty,
                  )}`}
                >
                  {log.difficulty}
                </span>
                {isSafeUrl(log.problem_url) ? (
                  <a
                    href={log.problem_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={`${log.problem_title} — Open problem`}
                    className="text-xs font-mono text-foreground hover:text-accent truncate inline-flex items-center gap-1 transition-colors min-w-0"
                  >
                    <span className="truncate">{log.problem_title}</span>
                    <ExternalLink className="w-3 h-3 text-muted-foreground shrink-0" />
                  </a>
                ) : (
                  <span
                    className="text-xs font-mono text-foreground truncate"
                    title={log.problem_title}
                  >
                    {log.problem_title}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0 text-xs font-mono text-muted-foreground">
                <span className="hidden sm:inline bg-surface-muted px-2 py-0.5 rounded border border-border-subtle text-[10px] text-muted-foreground">
                  {log.platform}
                </span>
                <span className="text-[11px] tabular-nums w-[74px] text-right">
                  {formatLogDate(log.solved_at)}
                </span>

                {/* Edit & Delete Actions */}
                <div className="flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                  <button
                    type="button"
                    onClick={() => openEdit(log)}
                    className="p-1 rounded bg-surface-muted hover:bg-surface text-muted-foreground hover:text-foreground border border-border-subtle transition-colors cursor-pointer"
                    title="Edit Submission"
                  >
                    <Edit3 className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(log.id)}
                    className="p-1 rounded bg-surface-muted hover:bg-hard-bg text-muted-foreground hover:text-hard-text border border-border-subtle hover:border-hard-border transition-colors cursor-pointer"
                    title="Delete Submission"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          ))}

          {logs.length >= 10 && (
            <button
              type="button"
              onClick={() => openAllSubmissions()}
              className="w-full text-center py-2 rounded-md border border-border-subtle bg-surface-muted hover:bg-surface-hover text-xs font-mono text-muted-foreground hover:text-foreground transition-colors flex items-center justify-center gap-1.5 cursor-pointer mt-2"
            >
              <List className="w-3.5 h-3.5" />
              View all submissions
            </button>
          )}
        </div>
      )}

      {/* EDIT MODAL */}
      {editingLog && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: "var(--overlay-bg)" }}
        >
          <div className="bg-surface border border-border-strong w-full max-w-md rounded-lg p-5 space-y-4 font-mono">
            <div className="flex items-center justify-between pb-3 border-b border-border-subtle">
              <span className="text-sm font-semibold text-foreground flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-accent" /> Edit Submission Log
              </span>
              <button
                type="button"
                onClick={closeEdit}
                className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-surface-hover transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-muted-foreground mb-1">
                  Problem Title
                </label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full bg-surface-muted border border-border-subtle rounded-md px-3 py-2 text-foreground focus:outline-none focus:border-accent"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-muted-foreground mb-1">
                    Platform
                  </label>
                  <select
                    value={editPlatform}
                    onChange={(e) => setEditPlatform(e.target.value)}
                    className="w-full bg-surface-muted border border-border-subtle rounded-md px-2.5 py-2 text-foreground focus:outline-none focus:border-accent cursor-pointer"
                  >
                    {PLATFORMS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-muted-foreground mb-1">
                    Difficulty
                  </label>
                  <select
                    value={editDifficulty}
                    onChange={(e) => setEditDifficulty(e.target.value)}
                    className="w-full bg-surface-muted border border-border-subtle rounded-md px-2.5 py-2 text-foreground focus:outline-none focus:border-accent cursor-pointer"
                  >
                    {DIFFICULTIES.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-muted-foreground mb-1">
                  Topic Tag
                </label>
                <input
                  type="text"
                  value={editTag}
                  onChange={(e) => setEditTag(e.target.value)}
                  placeholder="e.g. Dynamic Programming, Trees"
                  className="w-full bg-surface-muted border border-border-subtle rounded-md px-3 py-2 text-foreground focus:outline-none focus:border-accent"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-border-subtle">
              <button
                type="button"
                onClick={() => handleDelete(editingLog.id)}
                className="text-xs text-hard-text hover:opacity-80 flex items-center gap-1.5 transition-opacity cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete Log
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={closeEdit}
                  className="px-3.5 py-2 rounded-md bg-surface-muted hover:bg-surface-hover text-foreground border border-border-subtle text-xs transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveEdit}
                  disabled={savingEdit || !editTitle.trim()}
                  className="px-3.5 py-2 rounded-md bg-accent-primary hover:bg-accent-hover text-accent-foreground font-semibold text-xs transition-colors flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" /> Save Changes
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* VIEW ALL SUBMISSIONS POPUP MODAL */}
      {showAllModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
          style={{ backgroundColor: "var(--overlay-bg)" }}
        >
          <div className="bg-surface border border-border-strong w-full max-w-3xl max-h-[90vh] rounded-lg flex flex-col font-mono overflow-hidden">
            {/* Header */}
            <div className="p-5 border-b border-border-subtle flex items-center justify-between">
              <div>
                <h3 className="text-sm sm:text-base font-semibold text-foreground flex items-center gap-2">
                  <List className="w-4 h-4 text-accent" /> Submissions Ledger
                </h3>
                <p className="text-[11px] text-muted-foreground mt-0.5 tabular-nums">
                  {filteredAllLogs.length} entries shown
                </p>
              </div>
              <button
                type="button"
                onClick={handleCloseAllModal}
                className="p-1.5 rounded-md bg-surface-muted hover:bg-surface-hover text-muted-foreground hover:text-foreground border border-border-subtle transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Filter Bar */}
            <div className="p-4 bg-surface-muted border-b border-border-subtle space-y-2.5">
              {dateFilter && (
                <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md bg-accent-subtle border border-accent-border text-[11px] text-accent">
                  <span className="flex items-center gap-1.5 font-medium tabular-nums">
                    <Calendar className="w-3.5 h-3.5" />
                    Showing submissions on {dateFilter}
                  </span>
                  {onClearDateFilter && (
                    <button
                      type="button"
                      onClick={onClearDateFilter}
                      className="text-[10px] underline hover:opacity-80 cursor-pointer"
                    >
                      Show all dates
                    </button>
                  )}
                </div>
              )}
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Search problem title or topic tag..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-surface border border-border-subtle rounded-md pl-9 pr-4 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-accent"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <div className="flex flex-wrap items-center gap-1">
                  <span className="text-muted-foreground text-[10px] uppercase mr-1">
                    Platform:
                  </span>
                  {["All", ...PLATFORMS].map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setFilterPlatform(p)}
                      className={`px-2 py-0.5 rounded border text-[10px] transition-colors cursor-pointer ${
                        filterPlatform === p
                          ? "bg-accent-subtle text-accent border-accent-border font-medium"
                          : "bg-surface text-muted-foreground border-border-subtle hover:text-foreground"
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1 sm:ml-auto">
                  <span className="text-muted-foreground text-[10px] uppercase mr-1">
                    Diff:
                  </span>
                  {["All", ...DIFFICULTIES].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setFilterDifficulty(d)}
                      className={`px-2 py-0.5 rounded border text-[10px] transition-colors cursor-pointer ${
                        filterDifficulty === d
                          ? "bg-surface text-foreground border-border-strong font-medium"
                          : "bg-surface text-muted-foreground border-border-subtle hover:text-foreground"
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* List Body */}
            <div className="flex-1 overflow-y-auto scrollbar-thin p-4 sm:p-5 space-y-1.5">
              {loadingAll ? (
                <div className="py-12 text-center text-xs text-muted-foreground">
                  Loading problem history...
                </div>
              ) : filteredAllLogs.length === 0 ? (
                <div className="py-12 text-center text-xs text-muted-foreground">
                  No submissions matched your search criteria.
                </div>
              ) : (
                filteredAllLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex items-center justify-between gap-3 p-3 bg-surface hover:bg-surface-elevated border border-border-subtle rounded-md transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <span
                        className={`text-[10px] font-mono font-medium px-1.5 py-0.5 rounded border shrink-0 w-[52px] text-center ${getDifficultyBadgeClass(
                          log.difficulty,
                        )}`}
                      >
                        {log.difficulty}
                      </span>
                      <div className="min-w-0 flex-1">
                        {isSafeUrl(log.problem_url) ? (
                          <a
                            href={log.problem_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-foreground hover:text-accent inline-flex items-center gap-1 truncate max-w-full transition-colors"
                            title={`${log.problem_title} — Open problem`}
                          >
                            <span className="truncate">{log.problem_title}</span>
                            <ExternalLink className="w-3 h-3 text-muted-foreground shrink-0" />
                          </a>
                        ) : (
                          <span
                            className="text-xs text-foreground block truncate"
                            title={log.problem_title}
                          >
                            {log.problem_title}
                          </span>
                        )}
                        <span className="text-[10px] text-muted-foreground block truncate">
                          {log.topic_tag} · {log.platform}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 text-xs">
                      <span className="text-[11px] text-muted-foreground tabular-nums">
                        {formatLogDate(log.solved_at)}
                      </span>
                      <button
                        type="button"
                        onClick={() => openEdit(log)}
                        className="p-1.5 rounded bg-surface-muted hover:bg-surface text-muted-foreground hover:text-foreground border border-border-subtle transition-colors cursor-pointer"
                        title="Edit Submission"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(log.id)}
                        className="p-1.5 rounded bg-surface-muted hover:bg-hard-bg text-muted-foreground hover:text-hard-text border border-border-subtle hover:border-hard-border transition-colors cursor-pointer"
                        title="Delete Submission"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-border-subtle bg-surface flex items-center justify-between text-xs text-muted-foreground tabular-nums">
              <span>Showing {filteredAllLogs.length} entries</span>
              <button
                type="button"
                onClick={handleCloseAllModal}
                className="px-4 py-1.5 rounded-md bg-surface-muted hover:bg-surface-hover text-foreground border border-border-subtle text-xs transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
