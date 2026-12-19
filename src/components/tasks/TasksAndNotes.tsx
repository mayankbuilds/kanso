"use client";

import { useState, useEffect, useMemo } from "react";
import {
  CheckSquare,
  FileText,
  Plus,
  Trash2,
  Pin,
  Search,
  Calendar,
  Copy,
  Check,
  Tag,
  ArrowUpRight,
  Edit3,
  X,
  CalendarDays,
} from "lucide-react";
import CalendarPicker from "@/components/ui/CalendarPicker";
import MarkdownViewer from "@/components/ui/MarkdownViewer";
import UndoToast from "@/components/ui/UndoToast";
import {
  STORAGE_KEYS,
  getLocal,
  setLocal,
  recordUserActivity,
  getUserStats,
  setUserStats,
} from "@/lib/storage";
import { getLocalDateString, formatDisplayDate } from "@/lib/dateUtils";

export interface BacklogTask {
  id: string;
  title: string;
  category: string;
  priority: "High" | "Medium" | "Low";
  dueDate?: string;
  isCompleted: boolean;
  createdAt: string;
}

export interface QuickNote {
  id: string;
  title: string;
  content: string;
  tags: string[];
  isPinned: boolean;
  date?: string; // YYYY-MM-DD
  updatedAt: string;
}

interface TasksAndNotesProps {
  onPromoteToFocus?: (title: string) => Promise<void>;
  selectedDate?: string; // YYYY-MM-DD
  onSelectDate?: (dateStr: string) => void;
}

export default function TasksAndNotes({
  onPromoteToFocus,
  selectedDate,
  onSelectDate,
}: TasksAndNotesProps) {
  const [activeTab, setActiveTab] = useState<"tasks" | "notes">("tasks");

  // Effective date context
  const currentDate = selectedDate || getLocalDateString();

  // Tasks Backlog State
  const [tasks, setTasks] = useState<BacklogTask[]>([]);
  const [taskFilter, setTaskFilter] = useState<"all" | "active" | "completed">(
    "all",
  );
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskCat, setNewTaskCat] = useState("General");
  const [newTaskPriority, setNewTaskPriority] = useState<
    "High" | "Medium" | "Low"
  >("Medium");
  const [newTaskDueDate, setNewTaskDueDate] = useState("");
  const [showAddTask, setShowAddTask] = useState(false);
  const [deletedTask, setDeletedTask] = useState<BacklogTask | null>(null);

  // Notes & Daily Notes State
  const [notes, setNotes] = useState<QuickNote[]>([]);
  const [noteScope, setNoteScope] = useState<"date" | "all">("date");
  const [noteSearch, setNoteSearch] = useState("");
  const [showAddNote, setShowAddNote] = useState(false);
  const [newNoteTitle, setNewNoteTitle] = useState("");
  const [newNoteContent, setNewNoteContent] = useState("");
  const [newNoteTags, setNewNoteTags] = useState("");
  const [newNoteDate, setNewNoteDate] = useState(currentDate);
  const [copiedNoteId, setCopiedNoteId] = useState<string | null>(null);

  // Note Inline Editing State
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editContent, setEditContent] = useState("");
  const [editTags, setEditTags] = useState("");
  const [editDate, setEditDate] = useState("");

  // Sync newNoteDate when selectedDate changes
  useEffect(() => {
    if (selectedDate) {
      setNewNoteDate(selectedDate);
    }
  }, [selectedDate]);

  // Load from localStorage and listen for updates (e.g. Google Drive restore)
  useEffect(() => {
    const loadTasksAndNotes = () => {
      if (typeof window === "undefined") return;
      try {
        const savedTasks = getLocal<BacklogTask[]>(STORAGE_KEYS.TASKS, []);
        setTasks(Array.isArray(savedTasks) ? savedTasks : []);

        const savedNotes = getLocal<QuickNote[]>(STORAGE_KEYS.NOTES, []);
        setNotes(Array.isArray(savedNotes) ? savedNotes : []);
      } catch (err) {
        console.error("Failed to load tasks and notes from localStorage:", err);
      }
    };

    loadTasksAndNotes();

    const handleStorageUpdate = (e: Event) => {
      const customEvent = e as CustomEvent<{ key?: string }>;
      const key = customEvent.detail?.key;
      if (
        !key ||
        key === "all" ||
        key === STORAGE_KEYS.TASKS ||
        key === STORAGE_KEYS.NOTES
      ) {
        loadTasksAndNotes();
      }
    };

    window.addEventListener("kanso-storage-updated", handleStorageUpdate);
    return () => {
      window.removeEventListener("kanso-storage-updated", handleStorageUpdate);
    };
  }, []);

  // Save tasks to localStorage
  const saveTasks = (updated: BacklogTask[]) => {
    setTasks(updated);
    setLocal(STORAGE_KEYS.TASKS, updated);
  };

  // Save notes to localStorage
  const saveNotes = (updated: QuickNote[]) => {
    setNotes(updated);
    setLocal(STORAGE_KEYS.NOTES, updated);
  };

  // Task Actions
  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;

    const newTask: BacklogTask = {
      id: Date.now().toString(),
      title: newTaskTitle.trim(),
      category: newTaskCat,
      priority: newTaskPriority,
      dueDate: newTaskDueDate || undefined,
      isCompleted: false,
      createdAt: new Date().toISOString(),
    };

    saveTasks([newTask, ...tasks]);
    setNewTaskTitle("");
    setNewTaskDueDate("");
    setShowAddTask(false);
  };

  const handleToggleTask = (id: string) => {
    const target = tasks.find((t) => t.id === id);
    if (!target) return;
    const next = !target.isCompleted;

    if (next) {
      recordUserActivity(15);
    } else {
      const stats = getUserStats();
      const newXP = Math.max(0, stats.xp - 15);
      setUserStats({
        ...stats,
        xp: newXP,
        level: Math.floor(newXP / 300) + 1,
      });
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("streakflow-stats-updated"));
      }
    }

    const updated = tasks.map((t) =>
      t.id === id ? { ...t, isCompleted: next } : t,
    );
    saveTasks(updated);
  };

  const handleDeleteTask = (id: string) => {
    const target = tasks.find((t) => t.id === id);
    saveTasks(tasks.filter((t) => t.id !== id));
    if (target) setDeletedTask(target);
  };

  const handleUndoDeleteTask = () => {
    if (!deletedTask) return;
    saveTasks([deletedTask, ...tasks]);
    setDeletedTask(null);
  };

  const handlePromoteToFocus = async (task: BacklogTask) => {
    if (onPromoteToFocus) {
      await onPromoteToFocus(task.title);
    }
  };

  // Note Actions
  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNoteTitle.trim() && !newNoteContent.trim()) return;

    const tagsArr = newNoteTags
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    const newNote: QuickNote = {
      id: Date.now().toString(),
      title: newNoteTitle.trim() || "Untitled Note",
      content: newNoteContent.trim(),
      tags: tagsArr,
      isPinned: false,
      date: newNoteDate || currentDate,
      updatedAt: new Date().toISOString(),
    };

    saveNotes([newNote, ...notes]);
    setNewNoteTitle("");
    setNewNoteContent("");
    setNewNoteTags("");
    setShowAddNote(false);
  };

  const handleStartEditNote = (note: QuickNote) => {
    setEditingNoteId(note.id);
    setEditTitle(note.title);
    setEditContent(note.content);
    setEditTags(note.tags.join(", "));
    setEditDate(note.date || "");
  };

  const handleSaveEditNote = (id: string) => {
    const tagsArr = editTags
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    const updated = notes.map((n) =>
      n.id === id
        ? {
            ...n,
            title: editTitle.trim() || "Untitled Note",
            content: editContent.trim(),
            tags: tagsArr,
            date: editDate || undefined,
            updatedAt: new Date().toISOString(),
          }
        : n,
    );

    saveNotes(updated);
    setEditingNoteId(null);
  };

  const handleToggleNoteCheckbox = (
    noteId: string,
    lineIndex: number,
    nextChecked: boolean,
  ) => {
    const note = notes.find((n) => n.id === noteId);
    if (!note) return;

    const lines = note.content.split("\n");
    if (lineIndex < 0 || lineIndex >= lines.length) return;

    const targetLine = lines[lineIndex];
    const taskMatch = targetLine.match(/^([-*]\s+\[)[ xX](\]\s+.*)$/);
    if (taskMatch) {
      lines[lineIndex] = `${taskMatch[1]}${nextChecked ? "x" : " "}${taskMatch[2]}`;
      const updatedContent = lines.join("\n");
      const updated = notes.map((n) =>
        n.id === noteId
          ? { ...n, content: updatedContent, updatedAt: new Date().toISOString() }
          : n,
      );
      saveNotes(updated);
    }
  };

  const handleTogglePinNote = (id: string) => {
    const updated = notes.map((n) =>
      n.id === id ? { ...n, isPinned: !n.isPinned } : n,
    );
    updated.sort((a, b) => (b.isPinned ? 1 : 0) - (a.isPinned ? 1 : 0));
    saveNotes(updated);
  };

  const handleDeleteNote = (id: string) => {
    saveNotes(notes.filter((n) => n.id !== id));
  };

  const handleCopyNoteContent = (note: QuickNote) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(note.content);
      setCopiedNoteId(note.id);
      setTimeout(() => setCopiedNoteId(null), 2000);
    }
  };

  // Filtered Task List
  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (taskFilter === "active") return !t.isCompleted;
      if (taskFilter === "completed") return t.isCompleted;
      return true;
    });
  }, [tasks, taskFilter]);

  // Filtered Notes List
  const filteredNotes = useMemo(() => {
    let result = [...notes];

    // Filter by date scope if "date" scope is selected and no search query
    if (noteScope === "date" && !noteSearch.trim()) {
      result = result.filter((n) => {
        if (n.date) return n.date === currentDate;
        // Fallback: note created on this date if date property not set
        return n.updatedAt.startsWith(currentDate);
      });
    }

    // Filter by search query
    if (noteSearch.trim()) {
      const q = noteSearch.toLowerCase();
      result = result.filter(
        (n) =>
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q) ||
          n.tags.some((t) => t.toLowerCase().includes(q)) ||
          (n.date && n.date.includes(q)),
      );
    }

    // Pinned notes first, then latest updated
    return result.sort((a, b) => {
      if (a.isPinned !== b.isPinned) {
        return b.isPinned ? 1 : -1;
      }
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
  }, [notes, noteScope, noteSearch, currentDate]);

  const dateNotesCount = useMemo(() => {
    return notes.filter((n) => {
      if (n.date) return n.date === currentDate;
      return n.updatedAt.startsWith(currentDate);
    }).length;
  }, [notes, currentDate]);

  const priorityColor = (p: "High" | "Medium" | "Low") => {
    switch (p) {
      case "High":
        return "badge-hard";
      case "Medium":
        return "badge-medium";
      case "Low":
        return "badge-easy";
    }
  };

  return (
    <div className="bg-surface border border-border-subtle rounded-lg p-5 sm:p-6 flex flex-col h-full space-y-4 font-mono">
      {/* Top Header & View Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border-subtle">
        <div className="flex items-center gap-2">
          <CheckSquare className="w-4 h-4 text-accent" />
          <h3 className="text-xs uppercase tracking-wider text-foreground font-bold">
            Plan & Daily Notes
          </h3>
        </div>

        {/* View Switcher Tabs */}
        <div className="flex items-center gap-1.5 bg-surface-muted p-1 rounded-md border border-border-subtle text-xs self-start sm:self-auto">
          <button
            onClick={() => setActiveTab("tasks")}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg transition cursor-pointer text-xs ${
              activeTab === "tasks"
                ? "bg-surface-elevated text-accent font-medium border border-border-subtle"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <CheckSquare className="w-3.5 h-3.5" />
            <span>Backlog ({tasks.filter((t) => !t.isCompleted).length})</span>
          </button>

          <button
            onClick={() => setActiveTab("notes")}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg transition cursor-pointer text-xs ${
              activeTab === "notes"
                ? "bg-surface-elevated text-accent font-medium border border-border-subtle"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>
              Daily Notes (
              {noteScope === "date" ? dateNotesCount : notes.length})
            </span>
          </button>
        </div>
      </div>

      {/* VIEW 1: TASKS BACKLOG */}
      {activeTab === "tasks" && (
        <div className="space-y-4">
          {/* Action & Filter Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            {/* Filter Pill Tabs */}
            <div className="flex items-center gap-1 text-[11px] bg-surface-muted p-1 rounded-md border border-border-subtle self-start sm:self-auto">
              {(["all", "active", "completed"] as const).map((filter) => (
                <button
                  key={filter}
                  onClick={() => setTaskFilter(filter)}
                  className={`px-2.5 py-1 rounded-lg capitalize transition cursor-pointer ${
                    taskFilter === filter
                      ? "bg-surface-elevated text-accent font-medium border border-border-subtle"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {filter}
                </button>
              ))}
            </div>

            {/* Add Task Button */}
            <button
              onClick={() => setShowAddTask(!showAddTask)}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-accent-primary hover:bg-accent-hover text-accent-foreground text-xs font-medium transition cursor-pointer self-start sm:self-auto"
            >
              <Plus className="w-4 h-4" />
              <span>{showAddTask ? "Cancel" : "Add Task"}</span>
            </button>
          </div>

          {/* Add Task Form Modal / Inline Card */}
          {showAddTask && (
            <form
              onSubmit={handleAddTask}
              className="bg-surface-muted border border-border-subtle rounded-lg p-4 sm:p-5 space-y-3 animate-in fade-in"
            >
              <h4 className="text-xs uppercase text-accent font-semibold tracking-wider">
                Create Backlog Task
              </h4>
              <input
                type="text"
                placeholder="Task description (e.g., Solve 3 Graph Problems)"
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                required
                className="w-full bg-surface border border-border-subtle rounded-md px-3 py-2 text-xs text-foreground outline-none focus:border-accent"
              />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                <div>
                  <label className="text-[10px] text-muted-foreground block mb-1">
                    Category
                  </label>
                  <select
                    value={newTaskCat}
                    onChange={(e) => setNewTaskCat(e.target.value)}
                    className="w-full bg-surface border border-border-subtle rounded-md px-3 py-2 text-xs text-foreground outline-none focus:border-accent cursor-pointer"
                  >
                    {[
                      "General",
                      "DSA",
                      "Project",
                      "College",
                      "Reading",
                      "Review",
                    ].map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[10px] text-muted-foreground block mb-1">
                    Priority
                  </label>
                  <select
                    value={newTaskPriority}
                    onChange={(e) =>
                      setNewTaskPriority(
                        e.target.value as "High" | "Medium" | "Low",
                      )
                    }
                    className="w-full bg-surface border border-border-subtle rounded-md px-3 py-2 text-xs text-foreground outline-none focus:border-accent cursor-pointer"
                  >
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </div>

                <div>
                  <label className="text-[10px] text-muted-foreground block mb-1">
                    Due Date (Optional)
                  </label>
                  <CalendarPicker
                    value={newTaskDueDate}
                    onChange={setNewTaskDueDate}
                    placeholder="Pick due date"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddTask(false)}
                  className="px-3 py-1.5 bg-surface hover:bg-surface-elevated text-muted-foreground hover:text-foreground border border-border-subtle rounded-md text-xs transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-accent-primary hover:bg-accent-hover text-accent-foreground font-medium rounded-md text-xs transition cursor-pointer"
                >
                  Save Task
                </button>
              </div>
            </form>
          )}

          {/* Task Items List */}
          {filteredTasks.length === 0 ? (
            <div className="text-center py-12 bg-surface-muted border border-border-subtle rounded-lg text-muted-foreground text-xs">
              No tasks found in this view. Click &quot;Add Task&quot; to populate
              your backlog!
            </div>
          ) : (
            <div className="space-y-2 max-h-[500px] overflow-y-auto scrollbar-thin scrollbar-thumb-border-subtle pr-1">
              {filteredTasks.map((t) => (
                <div
                  key={t.id}
                  className={`p-3 rounded-md border flex items-center justify-between gap-3 transition-colors ${
                    t.isCompleted
                      ? "bg-surface-muted/60 border-border-subtle opacity-70"
                      : "bg-surface-elevated border-border-subtle hover:border-accent/40"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <button
                      onClick={() => handleToggleTask(t.id)}
                      className="cursor-pointer shrink-0 mt-0.5 text-muted-foreground hover:text-accent transition"
                    >
                      {t.isCompleted ? (
                        <CheckSquare className="w-4 h-4 text-accent" />
                      ) : (
                        <div className="w-4 h-4 rounded border border-border-strong hover:border-accent" />
                      )}
                    </button>

                    <div className="min-w-0">
                      <span
                        className={`text-xs block truncate ${
                          t.isCompleted
                            ? "line-through text-muted-foreground"
                            : "text-foreground font-medium"
                        }`}
                      >
                        {t.title}
                      </span>
                      <div className="flex items-center gap-2 mt-1 text-[10px]">
                        <span className="text-muted-foreground">{t.category}</span>
                        <span>•</span>
                        <span
                          className={`px-1.5 py-0.2 rounded border text-[9px] font-bold ${priorityColor(
                            t.priority,
                          )}`}
                        >
                          {t.priority}
                        </span>
                        {t.dueDate && (
                          <>
                            <span>•</span>
                            <span className="text-muted-foreground flex items-center gap-1">
                              <Calendar className="w-3 h-3 text-accent" />
                              {t.dueDate}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {!t.isCompleted && onPromoteToFocus && (
                      <button
                        onClick={() => handlePromoteToFocus(t)}
                        className="p-1.5 text-muted-foreground hover:text-accent hover:bg-surface-muted rounded-lg transition cursor-pointer"
                        title="Promote to Today's Rule-of-3 Focus"
                      >
                        <ArrowUpRight className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      onClick={() => handleDeleteTask(t.id)}
                      className="p-1.5 text-muted-foreground hover:text-rose-500 hover:bg-surface-muted rounded-lg transition cursor-pointer"
                      title="Delete Task"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* VIEW 2: DAILY NOTES & MARKDOWN SCRATCHPAD */}
      {activeTab === "notes" && (
        <div className="space-y-4">
          {/* Notes Top Bar & Scope Selector */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            {/* Scope Toggle: Date Notes vs All Notes */}
            <div className="flex items-center gap-1.5 bg-surface-muted p-1 rounded-md border border-border-subtle text-xs">
              <button
                onClick={() => setNoteScope("date")}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg transition cursor-pointer text-xs ${
                  noteScope === "date"
                    ? "bg-surface-elevated text-accent font-medium border border-border-subtle"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <CalendarDays className="w-3.5 h-3.5" />
                <span>
                  Date Notes ({formatDisplayDate(currentDate)})
                </span>
              </button>

              <button
                onClick={() => setNoteScope("all")}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg transition cursor-pointer text-xs ${
                  noteScope === "all"
                    ? "bg-surface-elevated text-accent font-medium border border-border-subtle"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>All Notes ({notes.length})</span>
              </button>
            </div>

            {/* Search Input & New Note Button */}
            <div className="flex items-center gap-2 flex-1 sm:justify-end">
              <div className="relative flex-1 max-w-xs">
                <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-muted-foreground" />
                <input
                  type="text"
                  placeholder="Search notes or tags..."
                  value={noteSearch}
                  onChange={(e) => setNoteSearch(e.target.value)}
                  className="w-full bg-surface-muted border border-border-subtle rounded-md pl-8 pr-3 py-1.5 text-xs text-foreground outline-none focus:border-accent placeholder:text-muted-foreground"
                />
              </div>

              <button
                onClick={() => setShowAddNote(!showAddNote)}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-accent-primary hover:bg-accent-hover text-accent-foreground text-xs font-medium transition cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>{showAddNote ? "Cancel" : "New Note"}</span>
              </button>
            </div>
          </div>

          {/* Add Note Form */}
          {showAddNote && (
            <form
              onSubmit={handleAddNote}
              className="bg-surface-muted border border-border-subtle rounded-lg p-4 sm:p-5 space-y-3 animate-in fade-in"
            >
              <div className="flex items-center justify-between">
                <h4 className="text-xs uppercase text-accent font-semibold tracking-wider">
                  Create Daily Note / Markdown
                </h4>
                <div className="w-44">
                  <CalendarPicker
                    value={newNoteDate}
                    onChange={setNewNoteDate}
                    placeholder="Linked Date"
                  />
                </div>
              </div>

              <input
                type="text"
                placeholder="Note Title (e.g., Daily Reflection, Bitmask DP Pattern)"
                value={newNoteTitle}
                onChange={(e) => setNewNoteTitle(e.target.value)}
                className="w-full bg-surface border border-border-subtle rounded-md px-3 py-2 text-xs text-foreground outline-none focus:border-accent"
              />

              <textarea
                rows={6}
                placeholder="Write Markdown, code blocks (```python), or checklist items (- [ ] Task)..."
                value={newNoteContent}
                onChange={(e) => setNewNoteContent(e.target.value)}
                required
                className="w-full bg-surface border border-border-subtle rounded-md px-3 py-2 text-xs font-mono text-foreground outline-none focus:border-accent resize-y"
              />

              <input
                type="text"
                placeholder="Comma separated tags (e.g. daily, dsa, contest, idea)"
                value={newNoteTags}
                onChange={(e) => setNewNoteTags(e.target.value)}
                className="w-full bg-surface border border-border-subtle rounded-md px-3 py-2 text-xs text-foreground outline-none focus:border-accent"
              />

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddNote(false)}
                  className="px-3 py-1.5 bg-surface hover:bg-surface-elevated text-muted-foreground hover:text-foreground border border-border-subtle rounded-md text-xs transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-accent-primary hover:bg-accent-hover text-accent-foreground font-medium rounded-md text-xs transition cursor-pointer"
                >
                  Save Note
                </button>
              </div>
            </form>
          )}

          {/* Notes Grid */}
          {filteredNotes.length === 0 ? (
            <div className="text-center py-12 bg-surface-muted border border-border-subtle rounded-lg text-muted-foreground text-xs space-y-1">
              <p>
                {noteScope === "date"
                  ? `No notes for ${formatDisplayDate(currentDate)}.`
                  : "No notes found matching your search."}
              </p>
              <p className="text-[11px] text-muted-foreground">
                Click &quot;New Note&quot; to jot down daily thoughts, Markdown,
                or code snippets!
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 max-h-[560px] overflow-y-auto scrollbar-thin scrollbar-thumb-border-subtle pr-1">
              {filteredNotes.map((n) => {
                const isEditing = editingNoteId === n.id;

                if (isEditing) {
                  return (
                    <div
                      key={n.id}
                      className="p-4 rounded-lg border border-accent bg-surface-elevated space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-accent">
                          Edit Note
                        </span>
                        <button
                          onClick={() => setEditingNoteId(null)}
                          className="text-muted-foreground hover:text-foreground cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        placeholder="Title"
                        className="w-full bg-surface-muted border border-border-subtle rounded-md px-3 py-1.5 text-xs text-foreground outline-none focus:border-accent"
                      />

                      <textarea
                        rows={6}
                        value={editContent}
                        onChange={(e) => setEditContent(e.target.value)}
                        className="w-full bg-surface-muted border border-border-subtle rounded-md px-3 py-2 text-xs font-mono text-foreground outline-none focus:border-accent resize-y"
                      />

                      <div className="grid grid-cols-2 gap-2">
                        <CalendarPicker
                          value={editDate}
                          onChange={setEditDate}
                          placeholder="Linked Date"
                        />
                        <input
                          type="text"
                          value={editTags}
                          onChange={(e) => setEditTags(e.target.value)}
                          placeholder="Tags"
                          className="bg-surface-muted border border-border-subtle rounded-md px-3 py-1.5 text-xs text-foreground outline-none focus:border-accent"
                        />
                      </div>

                      <div className="flex justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setEditingNoteId(null)}
                          className="px-3 py-1 bg-surface hover:bg-surface-elevated text-muted-foreground hover:text-foreground border border-border-subtle rounded-lg text-xs cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSaveEditNote(n.id)}
                          className="px-3.5 py-1 bg-accent-primary hover:bg-accent-hover text-accent-foreground font-medium rounded-lg text-xs cursor-pointer"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={n.id}
                    className={`p-4 rounded-lg border flex flex-col justify-between transition-all ${
                      n.isPinned
                        ? "bg-surface-elevated border-accent"
                        : "bg-surface-elevated border-border-subtle hover:border-border-strong"
                    }`}
                  >
                    <div>
                      {/* Card Header */}
                      <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-border-subtle gap-2">
                        <div className="min-w-0 flex-1 flex items-center gap-1.5">
                          {n.isPinned && (
                            <Pin className="w-3 h-3 text-accent shrink-0 fill-accent" />
                          )}
                          <span className="text-xs font-semibold text-foreground truncate">
                            {n.title}
                          </span>
                        </div>

                        {/* Note Actions */}
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            onClick={() => handleTogglePinNote(n.id)}
                            className={`p-1 rounded-lg transition cursor-pointer ${
                              n.isPinned
                                ? "text-accent bg-accent-subtle"
                                : "text-muted-foreground hover:text-foreground hover:bg-surface-muted"
                            }`}
                            title={n.isPinned ? "Unpin Note" : "Pin Note to Top"}
                          >
                            <Pin className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleStartEditNote(n)}
                            className="p-1 rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface-muted transition cursor-pointer"
                            title="Edit Note"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleCopyNoteContent(n)}
                            className="p-1 rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface-muted transition cursor-pointer"
                            title="Copy Content"
                          >
                            {copiedNoteId === n.id ? (
                              <Check className="w-3.5 h-3.5 text-accent" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            onClick={() => handleDeleteNote(n.id)}
                            className="p-1 rounded-lg text-muted-foreground hover:text-rose-500 hover:bg-surface-muted transition cursor-pointer"
                            title="Delete Note"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Markdown Rendered Content */}
                      <div className="max-h-48 overflow-y-auto scrollbar-thin scrollbar-thumb-border-subtle pr-1">
                        <MarkdownViewer
                          content={n.content}
                          onToggleCheckbox={(lineIdx, nextChecked) =>
                            handleToggleNoteCheckbox(n.id, lineIdx, nextChecked)
                          }
                        />
                      </div>
                    </div>

                    {/* Card Footer: Date & Tags */}
                    <div className="flex items-center justify-between gap-2 flex-wrap pt-3 mt-2.5 border-t border-border-subtle text-[10px]">
                      {n.date ? (
                        <button
                          type="button"
                          onClick={() => onSelectDate?.(n.date!)}
                          className="text-muted-foreground hover:text-accent flex items-center gap-1 transition cursor-pointer font-mono"
                          title="Filter to this date"
                        >
                          <Calendar className="w-3 h-3 text-accent" />
                          <span>{formatDisplayDate(n.date)}</span>
                        </button>
                      ) : (
                        <span className="text-muted-foreground font-mono text-[9px]">
                          Undated
                        </span>
                      )}

                      {n.tags.length > 0 && (
                        <div className="flex items-center gap-1 flex-wrap">
                          {n.tags.map((tag) => (
                            <span
                              key={tag}
                              className="px-1.5 py-0.2 rounded bg-surface-muted border border-border-subtle text-muted-foreground text-[9px] flex items-center gap-1"
                            >
                              <Tag className="w-2.5 h-2.5 text-muted-foreground" />
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {deletedTask && (
        <UndoToast
          message={`Deleted task "${deletedTask.title}"`}
          onUndo={handleUndoDeleteTask}
          onDismiss={() => setDeletedTask(null)}
        />
      )}
    </div>
  );
}
