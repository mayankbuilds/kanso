import {
  Award,
  Clock,
  Code2,
  Crown,
  Flame,
  Moon,
  Shield,
  Sparkles,
  Target,
  Trophy,
  Zap,
} from "lucide-react";
import {
  CodingAnalytics,
  CodingLog,
  CodingSyncResult,
  FocusSession,
  FocusStats,
} from "@/types";
import { getLocal, STORAGE_KEYS } from "@/lib/storage";

export interface BadgeItem {
  id: string;
  title: string;
  desc: string;
  lore: string;
  unlocked: boolean;
  icon: React.ComponentType<{ className?: string }>;
  tier: "Bronze" | "Silver" | "Gold" | "Platinum" | "Diamond" | "Mythic";
  category: "DSA" | "Streak" | "Focus" | "Special";
}

function isLateNightTimestamp(iso?: string | null): boolean {
  if (!iso) return false;
  const d = new Date(iso);
  if (isNaN(d.getTime())) return false;
  const hour = d.getHours();
  return hour >= 22 || hour < 5;
}

export function hasLateNightActivity(): boolean {
  if (typeof window === "undefined") return false;
  const logs = getLocal<CodingLog[]>(STORAGE_KEYS.LOGS, []);
  if (logs.some((l) => isLateNightTimestamp(l.created_at))) {
    return true;
  }
  const sessions = getLocal<FocusSession[]>(STORAGE_KEYS.FOCUS_SESSIONS, []);
  return sessions.some((s) => isLateNightTimestamp(s.completed_at));
}

export function buildBadges(params: {
  totalSolved: number;
  streak: number;
  focusStats: FocusStats | null;
  level: number;
  lcResult: CodingSyncResult | null;
  cfResult: CodingSyncResult | null;
  codingAnalytics: CodingAnalytics | null;
  hasNightOwl: boolean;
}): BadgeItem[] {
  const {
    totalSolved,
    streak,
    focusStats,
    level,
    lcResult,
    cfResult,
    codingAnalytics,
    hasNightOwl,
  } = params;

  return [
    {
      id: "first_blood",
      title: "First Blood",
      desc: "Solve and record your first problem in the arena",
      lore: "Every master was once a beginner who refused to quit.",
      unlocked: totalSolved >= 1,
      icon: Zap,
      tier: "Bronze",
      category: "DSA",
    },
    {
      id: "decathlete",
      title: "Decathlete",
      desc: "Solve and record 10 coding problems",
      lore: "Building the neural pathways of algorithmic intuition.",
      unlocked: totalSolved >= 10,
      icon: Target,
      tier: "Bronze",
      category: "DSA",
    },
    {
      id: "half_century",
      title: "Half Century",
      desc: "Log 50 solved coding problems",
      lore: "Consistency compounds into unbreakable confidence.",
      unlocked: totalSolved >= 50,
      icon: Trophy,
      tier: "Silver",
      category: "DSA",
    },
    {
      id: "century",
      title: "Centurion",
      desc: "Log 100 solved problems in the ledger",
      lore: "A monumental milestone reached only through relentless execution.",
      unlocked: totalSolved >= 100,
      icon: Crown,
      tier: "Gold",
      category: "DSA",
    },
    {
      id: "grandmaster",
      title: "Grandmaster Solver",
      desc: "Accumulate 250 solved problems across platforms",
      lore: "You navigate problem spaces like a seasoned cartographer.",
      unlocked: totalSolved >= 250,
      icon: Sparkles,
      tier: "Diamond",
      category: "DSA",
    },
    {
      id: "streak_initiate",
      title: "Consistency Initiate",
      desc: "Maintain an active 3-day streak",
      lore: "Momentum is starting to take over inertia.",
      unlocked: streak >= 3,
      icon: Flame,
      tier: "Bronze",
      category: "Streak",
    },
    {
      id: "streak_warrior",
      title: "Streak Warrior",
      desc: "Maintain a 7-day consistency streak",
      lore: "One full week without skipping a single day. Iron discipline.",
      unlocked: streak >= 7,
      icon: Flame,
      tier: "Silver",
      category: "Streak",
    },
    {
      id: "unstoppable",
      title: "Unstoppable Force",
      desc: "Maintain a 30-day consistency streak",
      lore: "Habit is now instinct. You are in the top 1% of dedicated builders.",
      unlocked: streak >= 30,
      icon: Flame,
      tier: "Mythic",
      category: "Streak",
    },
    {
      id: "deep_focus_pioneer",
      title: "Deep Focus Pioneer",
      desc: "Complete your first Pomodoro deep work sprint",
      lore: "Discipline is choosing what you want most over what you want now.",
      unlocked: (focusStats?.total_sessions ?? 0) >= 1,
      icon: Clock,
      tier: "Bronze",
      category: "Focus",
    },
    {
      id: "zen_adept",
      title: "Flow State Adept",
      desc: "Complete at least 10 deep focus sprints",
      lore: "Effortless concentration during extended coding sessions.",
      unlocked: (focusStats?.total_sessions ?? 0) >= 10,
      icon: Clock,
      tier: "Silver",
      category: "Focus",
    },
    {
      id: "marathon_mindset",
      title: "Marathon Mindset",
      desc: "Complete 50 deep focus sprints (over 20+ hours)",
      lore: "Deep work has become your unfair competitive advantage.",
      unlocked: (focusStats?.total_sessions ?? 0) >= 50,
      icon: Shield,
      tier: "Platinum",
      category: "Focus",
    },
    {
      id: "level_five",
      title: "Shield Bearer",
      desc: "Reach Level 5 in execution hierarchy",
      lore: "Ascending the ranks through proven consistency and XP.",
      unlocked: level >= 5,
      icon: Shield,
      tier: "Silver",
      category: "Special",
    },
    {
      id: "level_ten",
      title: "System Sovereign",
      desc: "Reach Level 10 in execution hierarchy",
      lore: "You command routines, focus, and algorithms with master precision.",
      unlocked: level >= 10,
      icon: Award,
      tier: "Diamond",
      category: "Special",
    },
    {
      id: "dual_gladiator",
      title: "Dual Gladiator",
      desc: "Sync both LeetCode and Codeforces accounts",
      lore: "Bridging the worlds of interview prep and competitive speed.",
      unlocked: Boolean(
        (lcResult && cfResult) ||
          (codingAnalytics?.platform_breakdown.some(
            (p) => p.platform === "LeetCode",
          ) &&
            codingAnalytics?.platform_breakdown.some(
              (p) => p.platform === "Codeforces",
            )),
      ),
      icon: Code2,
      tier: "Gold",
      category: "Special",
    },
    {
      id: "night_owl",
      title: "Night Owl Architect",
      desc: "Log a problem or focus sprint between 10 PM and 5 AM",
      lore: "When the rest of the world is asleep, you are building.",
      unlocked: hasNightOwl,
      icon: Moon,
      tier: "Silver",
      category: "Special",
    },
  ];
}
