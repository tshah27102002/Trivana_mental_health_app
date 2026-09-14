// src/contexts/GoalsContext.tsx
import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import { goalsService, Goal, TodayGoal, GoalFrequency, CheckInResult, GoalAnalytics } from '../services/goalsService';
import { goalNotificationService } from '../services/GoalNotificationService';
import RAGIndexManager from '../services/RAGIndexManager';

interface GoalsContextType {
  goals: Goal[];
  todayGoals: TodayGoal[];
  loading: boolean;
  error: string | null;
  refreshGoals: () => Promise<void>;
  refreshTodayGoals: () => Promise<void>;
  createGoal: (data: {
    title: string;
    description?: string;
    category: string;
    frequency: GoalFrequency;
    reminderTime?: string;
    icon?: string;
    color?: string;
  }) => Promise<Goal>;
  updateGoal: (goalId: string, updates: Partial<Goal>) => Promise<Goal>;
  checkIn: (goalId: string, note?: string) => Promise<CheckInResult>;
  uncheckIn: (goalId: string) => Promise<void>;
  getAnalytics: () => Promise<GoalAnalytics>;
  todayProgress: { completed: number; total: number };
}

const GoalsContext = createContext<GoalsContextType | undefined>(undefined);

export const GoalsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [goals, setGoals] = useState<Goal[]>([]);
  const [todayGoals, setTodayGoals] = useState<TodayGoal[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const notificationsInitialized = useRef(false);

  // Helper: update scheduled notifications based on current goal state
  const syncNotifications = useCallback((currentTodayGoals: TodayGoal[]) => {
    try {
      const total = currentTodayGoals.length;
      const incomplete = currentTodayGoals.filter(g => !g.completedToday).length;
      // Fire and forget — don't block UI for notification scheduling
      goalNotificationService.updateNotifications(total, incomplete).catch(() => {});
    } catch {
      // notifee may not be available — ignore silently
    }
  }, []);

  const refreshGoals = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await goalsService.getGoals();
      setGoals(data || []);
    } catch (err: any) {
      console.warn('[GoalsContext] refreshGoals failed:', err?.message || err);
      setError(err.message || 'Failed to load goals');
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshTodayGoals = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await goalsService.getTodayGoals();
      const safeData = data || [];
      setTodayGoals(safeData);
      // Sync notifications whenever today's goals are refreshed
      syncNotifications(safeData);
    } catch (err: any) {
      console.warn('[GoalsContext] refreshTodayGoals failed:', err?.message || err);
      setTodayGoals([]);
    } finally {
      setLoading(false);
    }
  }, [syncNotifications]);

  // Auto-fetch today's goals on mount + request notification permission once
  useEffect(() => {
    refreshTodayGoals();

    if (!notificationsInitialized.current) {
      notificationsInitialized.current = true;
      try {
        goalNotificationService.requestPermission().then(granted => {
          console.log('[GoalsContext] Notification permission:', granted ? 'granted' : 'denied');
        }).catch(() => {});
      } catch {
        // notifee not available — skip
      }
    }
  }, [refreshTodayGoals]);

  const createGoal = useCallback(async (data: Parameters<GoalsContextType['createGoal']>[0]) => {
    const goal = await goalsService.createGoal(data);
    setGoals(prev => [goal, ...prev]);
    // Refresh today's goals so the new goal shows on the home screen
    try {
      const todayData = await goalsService.getTodayGoals();
      const safeData = todayData || [];
      setTodayGoals(safeData);
      syncNotifications(safeData);
    } catch {
      const todayGoal: TodayGoal = { ...goal, completedToday: false, checkIn: null };
      setTodayGoals(prev => {
        const updated = [todayGoal, ...prev];
        syncNotifications(updated);
        return updated;
      });
    }
    return goal;
  }, [syncNotifications]);

  const updateGoal = useCallback(async (goalId: string, updates: Partial<Goal>) => {
    const goal = await goalsService.updateGoal(goalId, updates);
    setGoals(prev => prev.map(g => g._id === goalId ? goal : g));
    if (updates.status) {
      try {
        const todayData = await goalsService.getTodayGoals();
        const safeData = todayData || [];
        setTodayGoals(safeData);
        syncNotifications(safeData);
      } catch {
        if (updates.status !== 'active') {
          setTodayGoals(prev => {
            const updated = prev.filter(g => g._id !== goalId);
            syncNotifications(updated);
            return updated;
          });
        }
      }
    }
    return goal;
  }, [syncNotifications]);

  const checkIn = useCallback(async (goalId: string, note?: string) => {
    const result = await goalsService.checkIn(goalId, note);
    setTodayGoals(prev => {
      const updated = prev.map(g =>
        g._id === goalId ? { ...g, completedToday: true, checkIn: result.checkIn } : g
      );
      syncNotifications(updated);
      return updated;
    });
    RAGIndexManager.queueRebuild();
    return result;
  }, [syncNotifications]);

  const uncheckIn = useCallback(async (goalId: string) => {
    await goalsService.uncheckIn(goalId);
    setTodayGoals(prev => {
      const updated = prev.map(g =>
        g._id === goalId ? { ...g, completedToday: false, checkIn: null } : g
      );
      syncNotifications(updated);
      return updated;
    });
  }, [syncNotifications]);

  const getAnalytics = useCallback(async () => {
    return goalsService.getAnalytics();
  }, []);

  const todayProgress = {
    completed: todayGoals.filter(g => g.completedToday).length,
    total: todayGoals.length
  };

  return (
    <GoalsContext.Provider value={{
      goals, todayGoals, loading, error,
      refreshGoals, refreshTodayGoals,
      createGoal, updateGoal, checkIn, uncheckIn,
      getAnalytics, todayProgress
    }}>
      {children}
    </GoalsContext.Provider>
  );
};

export const useGoals = () => {
  const context = useContext(GoalsContext);
  if (!context) {
    throw new Error('useGoals must be used within a GoalsProvider');
  }
  return context;
};
