export interface DayPlan {
  id: string; // Format: yyyy-mm-dd
  userId: string;
  date: unknown; // Firestore Timestamp

  taskIds: string[];

  blocks: {
    morning: string[];
    afternoon: string[];
    evening: string[];
  };

  aiGenerated: boolean;
  aiPrompt: string | null;

  totalTasks: number;
  completedTasks: number;
  totalXP: number;
  earnedXP: number;

  createdAt: unknown;
  updatedAt: unknown;
}
