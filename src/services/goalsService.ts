// src/services/goalsService.ts
import apiService from './apiService';

export interface GoalFrequency {
  type: 'daily' | 'weekly' | 'custom';
  days?: number[];
}

export interface Goal {
  _id: string;
  user: string;
  title: string;
  description: string;
  category: 'social' | 'fitness' | 'academic' | 'mindfulness' | 'self-care' | 'custom';
  frequency: GoalFrequency;
  reminderTime: string;
  status: 'active' | 'paused' | 'archived';
  currentStreak: number;
  longestStreak: number;
  icon: string;
  color: string;
  createdAt: string;
  updatedAt: string;
}

export interface GoalCheckIn {
  _id: string;
  user: string;
  goal: string;
  date: string;
  note: string;
  gemsAwarded: number;
  xpAwarded: number;
}

export interface TodayGoal extends Goal {
  completedToday: boolean;
  checkIn: GoalCheckIn | null;
}

export interface GoalAnalytics {
  totalGoals: number;
  activeGoals: number;
  categoryBreakdown: Record<string, number>;
  bestStreak: number;
  totalCheckIns: number;
  last30Days: GoalCheckIn[];
}

export interface CheckInResult {
  checkIn: GoalCheckIn;
  streak: { currentStreak: number; longestStreak: number };
  allCompleted: boolean;
  gemsAwarded: number;
  xpAwarded: number;
}

class GoalsService {
  // apiService.request() returns the parsed JSON body directly: { success, data, message }
  // Backend responds with { success: true, data: <payload> }
  // So we access response.data (NOT response.data.data)

  async getGoals(): Promise<Goal[]> {
    const response = await apiService.get('/goals');
    return response.data || [];
  }

  async createGoal(data: {
    title: string;
    description?: string;
    category: string;
    frequency: GoalFrequency;
    reminderTime?: string;
    icon?: string;
    color?: string;
  }): Promise<Goal> {
    const response = await apiService.post('/goals', data);
    return response.data;
  }

  async getTodayGoals(): Promise<TodayGoal[]> {
    const response = await apiService.get('/goals/today');
    return response.data || [];
  }

  async getGoalDetail(goalId: string): Promise<Goal & { checkIns: GoalCheckIn[] }> {
    const response = await apiService.get(`/goals/${goalId}`);
    return response.data;
  }

  async updateGoal(goalId: string, updates: Partial<Goal>): Promise<Goal> {
    const response = await apiService.put(`/goals/${goalId}`, updates);
    return response.data;
  }

  async checkIn(goalId: string, note?: string): Promise<CheckInResult> {
    const response = await apiService.post(`/goals/${goalId}/checkin`, { note });
    return response.data;
  }

  async uncheckIn(goalId: string): Promise<void> {
    await apiService.delete(`/goals/${goalId}/checkin`);
  }

  async getAnalytics(): Promise<GoalAnalytics> {
    const response = await apiService.get('/goals/analytics');
    return response.data;
  }
}

export const goalsService = new GoalsService();
