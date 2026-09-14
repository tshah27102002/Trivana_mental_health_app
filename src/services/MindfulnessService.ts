/**
 * MindfulnessService
 * Manages persistence and state for mindfulness activities:
 * - Breathing, Meditation, Body Scan, Mindful Walking
 * - Tracks completion, streaks, and total sessions
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import UnifiedDatabaseService from './UnifiedDatabaseService';
import { getUserId } from '../utils/getUserId';

export type MindfulnessActivityType = 'breathing' | 'meditation' | 'body_scan' | 'mindful_walking';

export interface MindfulnessSession {
    id: string;
    type: MindfulnessActivityType;
    duration: number; // seconds
    completedAt: string; // ISO string
}

export interface MindfulnessStats {
    totalSessions: number;
    totalMinutes: number;
    sessionsByType: Record<MindfulnessActivityType, number>;
    lastCompletedByType: Record<MindfulnessActivityType, string | null>;
    currentStreak: number;
    longestStreak: number;
}

export interface MindfulnessReflection {
    sessionType: string;
    sessionDuration: number;
    moodBefore?: number;
    moodAfter: number;
    note?: string;
    timestamp: string;
}

interface DailyStatus {
    date: string; // YYYY-MM-DD
    completedTypes: MindfulnessActivityType[];
}

const STORAGE_KEYS = {
    SESSIONS: 'mindfulness_sessions',
    STATS: 'mindfulness_stats',
    DAILY_STATUS: 'mindfulness_daily_status',
    STREAK: 'mindfulness_streak',
    REFLECTIONS: 'mindfulness_reflections',
};

class MindfulnessService {
    private static instance: MindfulnessService;
    private listeners: Set<() => void> = new Set();

    private constructor() { }

    static getInstance(): MindfulnessService {
        if (!MindfulnessService.instance) {
            MindfulnessService.instance = new MindfulnessService();
        }
        return MindfulnessService.instance;
    }

    /**
     * Subscribe to state changes
     */
    subscribe(callback: () => void): () => void {
        this.listeners.add(callback);
        return () => this.listeners.delete(callback);
    }

    private notifyListeners(): void {
        this.listeners.forEach(cb => cb());
    }

    /**
     * Get current date in YYYY-MM-DD format
     */
    private getToday(): string {
        return new Date().toISOString().split('T')[0];
    }

    /**
     * Mark an activity as completed.
     * @param extras  Optional rich data (patternName, moodBefore, moodAfter, notes) written
     *                to SQLite so DataSummarizationService can surface them in chat context.
     */
    async markCompleted(
        type: MindfulnessActivityType,
        duration: number,
        timestamp?: Date,
        extras?: {
            patternName?: string;
            moodBefore?: number;
            moodAfter?: number;
            notes?: string;
        }
    ): Promise<string> {
        const completedAt = (timestamp || new Date()).toISOString();
        const session: MindfulnessSession = {
            id: `${type}_${Date.now()}`,
            type,
            duration,
            completedAt,
        };

        // Save session
        const sessions = await this.getSessions();
        sessions.push(session);
        // Keep last 100 sessions
        const trimmedSessions = sessions.slice(-100);
        await AsyncStorage.setItem(STORAGE_KEYS.SESSIONS, JSON.stringify(trimmedSessions));

        // Update daily status
        await this.updateDailyStatus(type);

        // Update streak
        await this.updateStreak();

        // Write to SQLite — awaited so DataSummarizationService sees the data
        // before any queued RAG rebuild runs.
        try {
            const userId = await getUserId();
            if (userId) {
                await UnifiedDatabaseService.saveMindfulnessSession({
                    id: session.id,
                    userId,
                    type,
                    durationSeconds: duration,
                    completedAt: new Date(completedAt).getTime(),
                    patternName: extras?.patternName,
                    moodBefore: extras?.moodBefore,
                    moodAfter: extras?.moodAfter,
                    notes: extras?.notes,
                });
            }
        } catch (e) {
            console.warn('[Mindfulness] SQLite write failed:', e);
        }

        // Notify subscribers
        this.notifyListeners();

        console.log(`✅ Mindfulness session completed: ${type} for ${duration}s`);
        return session.id;
    }

    /**
     * Get all sessions
     */
    private async getSessions(): Promise<MindfulnessSession[]> {
        try {
            const data = await AsyncStorage.getItem(STORAGE_KEYS.SESSIONS);
            return data ? JSON.parse(data) : [];
        } catch {
            return [];
        }
    }

    /**
     * Update daily completion status
     */
    private async updateDailyStatus(type: MindfulnessActivityType): Promise<void> {
        const today = this.getToday();
        const statusStr = await AsyncStorage.getItem(STORAGE_KEYS.DAILY_STATUS);
        let status: DailyStatus = statusStr ? JSON.parse(statusStr) : { date: today, completedTypes: [] };

        // Reset if new day
        if (status.date !== today) {
            status = { date: today, completedTypes: [] };
        }

        // Add type if not already completed
        if (!status.completedTypes.includes(type)) {
            status.completedTypes.push(type);
        }

        await AsyncStorage.setItem(STORAGE_KEYS.DAILY_STATUS, JSON.stringify(status));
    }

    /**
     * Update streak based on consecutive days with any mindfulness activity
     */
    private async updateStreak(): Promise<void> {
        const sessions = await this.getSessions();
        if (sessions.length === 0) return;

        // Get unique days with sessions
        const daysWithSessions = new Set<string>();
        sessions.forEach(session => {
            const day = session.completedAt.split('T')[0];
            daysWithSessions.add(day);
        });

        const sortedDays = Array.from(daysWithSessions).sort().reverse();
        const today = this.getToday();

        let streak = 0;
        let checkDate = today;

        // Check consecutive days starting from today
        for (let i = 0; i < 365; i++) {
            if (daysWithSessions.has(checkDate)) {
                streak++;
                // Move to previous day
                const d = new Date(checkDate);
                d.setDate(d.getDate() - 1);
                checkDate = d.toISOString().split('T')[0];
            } else if (i === 0) {
                // Today not yet completed - check yesterday
                const d = new Date(checkDate);
                d.setDate(d.getDate() - 1);
                checkDate = d.toISOString().split('T')[0];
            } else {
                break;
            }
        }

        // Save streak
        const streakData = await this.getStreakData();
        streakData.currentStreak = streak;
        if (streak > streakData.longestStreak) {
            streakData.longestStreak = streak;
        }
        await AsyncStorage.setItem(STORAGE_KEYS.STREAK, JSON.stringify(streakData));
    }

    private async getStreakData(): Promise<{ currentStreak: number; longestStreak: number }> {
        try {
            const data = await AsyncStorage.getItem(STORAGE_KEYS.STREAK);
            return data ? JSON.parse(data) : { currentStreak: 0, longestStreak: 0 };
        } catch {
            return { currentStreak: 0, longestStreak: 0 };
        }
    }

    /**
     * Get statistics for all mindfulness activities
     */
    async getStats(): Promise<MindfulnessStats> {
        const sessions = await this.getSessions();
        const streakData = await this.getStreakData();

        const stats: MindfulnessStats = {
            totalSessions: sessions.length,
            totalMinutes: Math.round(sessions.reduce((sum, s) => sum + s.duration, 0) / 60),
            sessionsByType: {
                breathing: 0,
                meditation: 0,
                body_scan: 0,
                mindful_walking: 0,
            },
            lastCompletedByType: {
                breathing: null,
                meditation: null,
                body_scan: null,
                mindful_walking: null,
            },
            currentStreak: streakData.currentStreak,
            longestStreak: streakData.longestStreak,
        };

        // Count sessions by type and find last completed
        sessions.forEach(session => {
            stats.sessionsByType[session.type]++;
            const existing = stats.lastCompletedByType[session.type];
            if (!existing || session.completedAt > existing) {
                stats.lastCompletedByType[session.type] = session.completedAt;
            }
        });

        return stats;
    }

    /**
     * Get today's completion status
     */
    async getTodayStatus(): Promise<{ completedTypes: MindfulnessActivityType[]; allCompleted: boolean }> {
        const today = this.getToday();
        const statusStr = await AsyncStorage.getItem(STORAGE_KEYS.DAILY_STATUS);
        const status: DailyStatus = statusStr ? JSON.parse(statusStr) : { date: today, completedTypes: [] };

        // Reset if status is from previous day
        if (status.date !== today) {
            return { completedTypes: [], allCompleted: false };
        }

        const allTypes: MindfulnessActivityType[] = ['breathing', 'meditation', 'body_scan', 'mindful_walking'];
        const allCompleted = allTypes.every(type => status.completedTypes.includes(type));

        return { completedTypes: status.completedTypes, allCompleted };
    }

    /**
     * Check if a specific activity was completed today
     */
    async isCompletedToday(type: MindfulnessActivityType): Promise<boolean> {
        const { completedTypes } = await this.getTodayStatus();
        return completedTypes.includes(type);
    }

    /**
     * Save post-session reflection
     */
    async saveReflection(reflection: MindfulnessReflection): Promise<void> {
        try {
            const data = await AsyncStorage.getItem(STORAGE_KEYS.REFLECTIONS);
            const reflections: MindfulnessReflection[] = data ? JSON.parse(data) : [];

            reflections.push(reflection);

            // Keep last 50 reflections
            const trimmed = reflections.slice(-50);
            await AsyncStorage.setItem(STORAGE_KEYS.REFLECTIONS, JSON.stringify(trimmed));

            console.log(`✅ Reflection saved: mood ${reflection.moodAfter}/5 for ${reflection.sessionType}`);
        } catch (error) {
            console.error('Failed to save reflection:', error);
            throw error;
        }
    }

    /**
     * Get recent reflections
     */
    async getReflections(limit = 10): Promise<MindfulnessReflection[]> {
        try {
            const data = await AsyncStorage.getItem(STORAGE_KEYS.REFLECTIONS);
            const reflections: MindfulnessReflection[] = data ? JSON.parse(data) : [];
            return reflections.slice(-limit).reverse();
        } catch {
            return [];
        }
    }
}

export default MindfulnessService.getInstance();
export { MindfulnessService };
