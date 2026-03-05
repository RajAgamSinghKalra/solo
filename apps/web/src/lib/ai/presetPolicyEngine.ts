import { PRESET_SEEDS, getPresetSeedById } from '@shared/constants/defaults';
import type { Task } from '@shared/types/task.types';
import type { SyncStatus } from '@/stores/syncStore';

export interface PresetPolicyContext {
  tasks: Task[];
  level: number;
  streakDays: number;
  syncStatus: SyncStatus;
  offlineModeEnabled: boolean;
  activePresetId?: string | null;
  intent?: string;
  now?: Date;
}

interface RankedPreset {
  presetId: string;
  score: number;
  reasons: string[];
}

export interface PresetSuggestion {
  presetId: string;
  score: number;
  confidence: 'low' | 'medium' | 'high';
  reasons: string[];
  alternatives: Array<{
    presetId: string;
    score: number;
    reasons: string[];
  }>;
}

interface TaskStats {
  total: number;
  backlog: number;
  todayActive: number;
  completed: number;
  aiGenerated: number;
  completionRate: number;
  highPriorityCount: number;
}

function inferTimeBlock(now: Date): 'morning' | 'afternoon' | 'evening' {
  const hour = now.getHours();
  if (hour < 12) return 'morning';
  if (hour < 18) return 'afternoon';
  return 'evening';
}

function normalizeIntent(intent: string | undefined): string {
  return intent?.trim().toLowerCase() ?? '';
}

function computeTaskStats(tasks: Task[]): TaskStats {
  const total = tasks.length;
  const backlog = tasks.filter((task) => task.status === 'backlog').length;
  const todayActive = tasks.filter(
    (task) => task.status === 'today' || task.status === 'in-progress'
  ).length;
  const completed = tasks.filter((task) => task.status === 'completed').length;
  const aiGenerated = tasks.filter((task) => task.source === 'ai').length;
  const highPriorityCount = tasks.filter((task) => task.priority >= 4).length;

  return {
    total,
    backlog,
    todayActive,
    completed,
    aiGenerated,
    completionRate: total > 0 ? completed / total : 0,
    highPriorityCount,
  };
}

function emptyScoreBoard(): Map<string, RankedPreset> {
  return new Map(
    PRESET_SEEDS.map((preset) => [
      preset.id,
      {
        presetId: preset.id,
        score: 0,
        reasons: [],
      },
    ])
  );
}

function addScore(
  board: Map<string, RankedPreset>,
  presetId: string,
  delta: number,
  reason: string
): void {
  const row = board.get(presetId);
  if (!row) return;
  row.score += delta;
  if (reason) row.reasons.push(reason);
}

function applyIntentRules(board: Map<string, RankedPreset>, intent: string): void {
  if (!intent) return;

  if (/(deep|focus|sprint|concentrat)/.test(intent)) {
    addScore(board, 'deep-work', 8, 'Intent emphasizes deep focus.');
    addScore(board, 'focus-sprint', 6, 'Sprint-oriented intent detected.');
  }
  if (/(create|content|video|write|creator|design)/.test(intent)) {
    addScore(board, 'creator-studio', 9, 'Creative workflow intent detected.');
    addScore(board, 'ai-ops-center', 2, 'AI-assisted creation may benefit operations view.');
  }
  if (/(study|learn|course|read|revision)/.test(intent)) {
    addScore(board, 'learning-lab', 9, 'Learning-oriented intent detected.');
  }
  if (/(health|habit|workout|exercise|fitness)/.test(intent)) {
    addScore(board, 'health-habit', 9, 'Health/habit intent detected.');
  }
  if (/(plan|weekly|roadmap|organize)/.test(intent)) {
    addScore(board, 'weekly-planning', 8, 'Planning-heavy intent detected.');
    addScore(board, 'project-commander', 4, 'Project orchestration intent detected.');
  }
  if (/(review|retro|retrospective|reflect)/.test(intent)) {
    addScore(board, 'review-retro', 9, 'Review/retrospective intent detected.');
  }
  if (/(minimal|clean|simple|distraction)/.test(intent)) {
    addScore(board, 'minimal-terminal', 8, 'Minimal interface intent detected.');
  }
  if (/(night|late|evening|owl)/.test(intent)) {
    addScore(board, 'night-owl', 9, 'Evening workflow intent detected.');
  }
  if (/(ai|automation|ops|agent|system)/.test(intent)) {
    addScore(board, 'ai-ops-center', 8, 'AI operations intent detected.');
  }
}

function applyContextRules(
  board: Map<string, RankedPreset>,
  context: PresetPolicyContext,
  stats: TaskStats
): void {
  const timeBlock = inferTimeBlock(context.now ?? new Date());

  addScore(board, 'solo-hud', 1.5, 'Balanced baseline layout.');

  if (timeBlock === 'morning') {
    addScore(board, 'deep-work', 2.5, 'Morning block favors focused execution.');
    addScore(board, 'focus-sprint', 2, 'Morning sprint-friendly structure.');
  } else if (timeBlock === 'afternoon') {
    addScore(board, 'project-commander', 2.5, 'Afternoon favors coordination and updates.');
    addScore(board, 'creator-studio', 1.5, 'Afternoon is suitable for creative output.');
  } else {
    addScore(board, 'night-owl', 3, 'Evening block favors low-noise night workflow.');
    addScore(board, 'minimal-terminal', 1.5, 'Evening sessions often benefit from minimal UI.');
  }

  if (stats.backlog >= 15) {
    addScore(board, 'weekly-planning', 5, 'Large backlog suggests planning-first layout.');
    addScore(board, 'project-commander', 4, 'High backlog benefits command-style overview.');
  }

  if (stats.todayActive >= 6) {
    addScore(board, 'project-commander', 4, 'High active load benefits operational overview.');
    addScore(board, 'deep-work', 3, 'Heavy active load needs stronger focus lanes.');
  } else if (stats.todayActive <= 2 && stats.total > 0) {
    addScore(board, 'focus-sprint', 2.5, 'Small active queue fits sprint layout.');
  }

  if (stats.completionRate >= 0.65 && stats.total >= 6) {
    addScore(board, 'review-retro', 3.5, 'High completion rate suggests review mode.');
  } else if (stats.completionRate < 0.25 && stats.total >= 6) {
    addScore(board, 'deep-work', 3, 'Low completion rate suggests deeper focus.');
  }

  if (stats.aiGenerated >= 4 || (stats.total > 0 && stats.aiGenerated / stats.total >= 0.35)) {
    addScore(board, 'ai-ops-center', 4.5, 'High AI task mix favors AI operations layout.');
  }

  if (stats.highPriorityCount >= 5) {
    addScore(board, 'project-commander', 3, 'Many high-priority tasks need command view.');
    addScore(board, 'deep-work', 2, 'High-priority work benefits focused execution.');
  }

  if (context.offlineModeEnabled || context.syncStatus === 'offline') {
    addScore(board, 'minimal-terminal', 3.5, 'Offline mode favors lightweight layout.');
    addScore(board, 'deep-work', 1.5, 'Offline sessions benefit from execution-first layout.');
  }

  if (context.syncStatus === 'error') {
    addScore(board, 'ai-ops-center', 2.5, 'Sync errors favor diagnostic-friendly layout.');
    addScore(board, 'review-retro', 1, 'Error state may need inspection flow.');
  }

  if (context.level >= 10) {
    addScore(
      board,
      'project-commander',
      1.5,
      'Higher level indicates readiness for advanced view.'
    );
  }

  if (context.streakDays >= 7) {
    addScore(board, 'health-habit', 2, 'Sustained streak aligns with habit-focused layout.');
  }

  if (context.activePresetId) {
    addScore(
      board,
      context.activePresetId,
      0.75,
      'Current preset receives stability boost to reduce unnecessary switching.'
    );
  }
}

function toConfidence(topScore: number, deltaFromSecond: number): 'low' | 'medium' | 'high' {
  if (topScore >= 10 && deltaFromSecond >= 2.5) return 'high';
  if (topScore >= 6 && deltaFromSecond >= 1) return 'medium';
  return 'low';
}

export function suggestPreset(context: PresetPolicyContext): PresetSuggestion {
  const board = emptyScoreBoard();
  const stats = computeTaskStats(context.tasks);
  const intent = normalizeIntent(context.intent);

  applyIntentRules(board, intent);
  applyContextRules(board, context, stats);

  const ranked = [...board.values()].sort((a, b) => b.score - a.score);
  const top = ranked[0];
  const second = ranked[1];

  const topSeed = getPresetSeedById(top.presetId);
  const reasons = [...top.reasons];
  if (topSeed && reasons.length === 0) {
    reasons.push(`Defaulted to ${topSeed.name} as a balanced baseline.`);
  }

  return {
    presetId: top.presetId,
    score: Number(top.score.toFixed(2)),
    confidence: toConfidence(top.score, second ? top.score - second.score : top.score),
    reasons: reasons.slice(0, 4),
    alternatives: ranked.slice(1, 4).map((row) => ({
      presetId: row.presetId,
      score: Number(row.score.toFixed(2)),
      reasons: row.reasons.slice(0, 2),
    })),
  };
}
