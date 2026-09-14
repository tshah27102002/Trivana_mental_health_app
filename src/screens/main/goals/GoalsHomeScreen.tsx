// src/screens/main/goals/GoalsHomeScreen.tsx
import React, { useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  RefreshControl, ActivityIndicator
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/Ionicons';
import { SafeScreen } from '../../../components/common';
import { useTheme } from '../../../contexts';
import { useGoals } from '../../../contexts/GoalsContext';
import { useRewards } from '../../../contexts/RewardsContext';
import { ToastManager } from '../../../components/RewardToast';
import GoalCard from '../../../components/goals/GoalCard';

const GoalsHomeScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const { theme } = useTheme();
  const isDark = theme.isDark;
  const {
    todayGoals, loading, error,
    refreshTodayGoals, checkIn, uncheckIn, todayProgress
  } = useGoals();
  const { refreshRewards } = useRewards();

  useFocusEffect(
    useCallback(() => {
      refreshTodayGoals();
    }, [refreshTodayGoals])
  );

  const handleCheckIn = async (goalId: string) => {
    try {
      const result = await checkIn(goalId);
      // Sync local gem/XP balance with the backend award from check-in
      await refreshRewards();
      if (result?.gemsAwarded > 0) {
        ToastManager.showReward(
          'Goal Completed! 🎯',
          `+${result.gemsAwarded} gems, +${result.xpAwarded} XP`,
          result.gemsAwarded,
          result.xpAwarded,
        );
      }
    } catch (err: any) {
      console.error('Check-in failed:', err);
    }
  };

  const handleUncheck = async (goalId: string) => {
    try {
      await uncheckIn(goalId);
    } catch (err: any) {
      console.error('Uncheck failed:', err);
    }
  };

  const todoGoals = (todayGoals || []).filter(g => !g.completedToday);
  const doneGoals = (todayGoals || []).filter(g => g.completedToday);

  const textPrimary = isDark ? theme.colors.dark.text.primary : theme.colors.light.text.primary;
  const textSecondary = isDark ? theme.colors.dark.text.secondary : theme.colors.light.text.secondary;
  const bgColor = isDark ? theme.colors.dark.background : theme.colors.light.background;

  return (
    <SafeScreen>
      <ScrollView
        style={[styles.container, { backgroundColor: bgColor }]}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={refreshTodayGoals} />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={[styles.headerTitle, { color: textPrimary }]}>My Goals</Text>
            <Text style={[styles.headerSubtitle, { color: textSecondary }]}>
              {todayProgress.completed}/{todayProgress.total} completed today
            </Text>
          </View>
          <View style={styles.headerActions}>
            <TouchableOpacity
              style={styles.iconButton}
              onPress={() => navigation.navigate('GoalAnalytics')}
            >
              <Icon name="stats-chart-outline" size={24} color={textPrimary} />
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.addButton, { backgroundColor: theme.colors.primary[500] }]}
              onPress={() => navigation.navigate('GoalSetup')}
            >
              <Icon name="add" size={24} color="#FFF" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Progress Bar */}
        {todayGoals.length > 0 && (
          <View style={styles.progressContainer}>
            <View style={[styles.progressBar, { backgroundColor: isDark ? '#374151' : '#E5E7EB' }]}>
              <View style={[
                styles.progressFill,
                {
                  backgroundColor: theme.colors.primary[500],
                  width: `${todayProgress.total > 0 ? (todayProgress.completed / todayProgress.total) * 100 : 0}%`
                }
              ]} />
            </View>
          </View>
        )}

        {/* Error State */}
        {error && todayGoals.length === 0 && !loading && (
          <View style={styles.errorState}>
            <Text style={{ fontSize: 36 }}>⚠️</Text>
            <Text style={[styles.errorTitle, { color: textPrimary }]}>Couldn't load goals</Text>
            <Text style={[styles.errorSubtitle, { color: textSecondary }]}>{error}</Text>
            <TouchableOpacity
              style={[styles.retryButton, { backgroundColor: theme.colors.primary[500] }]}
              onPress={refreshTodayGoals}
            >
              <Text style={styles.retryButtonText}>Try Again</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Loading State (first load only) */}
        {loading && todayGoals.length === 0 && !error && (
          <View style={styles.loadingState}>
            <ActivityIndicator size="large" color={theme.colors.primary[500]} />
            <Text style={[{ color: textSecondary, marginTop: 12 }]}>Loading your goals...</Text>
          </View>
        )}

        {/* Empty State */}
        {!loading && !error && todayGoals.length === 0 && (
          <View style={styles.emptyState}>
            <Text style={{ fontSize: 48 }}>🎯</Text>
            <Text style={[styles.emptyTitle, { color: textPrimary }]}>Set your first goal</Text>
            <Text style={[styles.emptySubtitle, { color: textSecondary }]}>
              Small daily actions build the person you want to become
            </Text>
            <TouchableOpacity
              style={[styles.emptyButton, { backgroundColor: theme.colors.primary[500] }]}
              onPress={() => navigation.navigate('GoalSetup')}
            >
              <Text style={styles.emptyButtonText}>Get Started</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* To Do Section */}
        {todoGoals.length > 0 && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: textSecondary }]}>TO DO</Text>
            {todoGoals.map(goal => (
              <GoalCard
                key={goal._id}
                goal={goal}
                onCheckIn={handleCheckIn}
                onUncheck={handleUncheck}
                onPress={(id) => navigation.navigate('GoalDetail', { goalId: id })}
              />
            ))}
          </View>
        )}

        {/* Completed Section */}
        {doneGoals.length > 0 && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: textSecondary }]}>COMPLETED</Text>
            {doneGoals.map(goal => (
              <GoalCard
                key={goal._id}
                goal={goal}
                onCheckIn={handleCheckIn}
                onUncheck={handleUncheck}
                onPress={(id) => navigation.navigate('GoalDetail', { goalId: id })}
              />
            ))}
          </View>
        )}

        <View style={{ height: 32 }} />
      </ScrollView>
    </SafeScreen>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  headerTitle: { fontSize: 28, fontWeight: '700' },
  headerSubtitle: { fontSize: 14, marginTop: 2 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconButton: { padding: 8 },
  addButton: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  progressContainer: { marginBottom: 20 },
  progressBar: { height: 8, borderRadius: 4, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 4 },
  section: { marginBottom: 16 },
  sectionTitle: { fontSize: 12, fontWeight: '700', letterSpacing: 1, marginBottom: 8 },
  emptyState: { alignItems: 'center', paddingVertical: 60 },
  emptyTitle: { fontSize: 20, fontWeight: '600', marginTop: 16 },
  emptySubtitle: { fontSize: 14, textAlign: 'center', marginTop: 8, paddingHorizontal: 40 },
  emptyButton: { marginTop: 24, paddingHorizontal: 32, paddingVertical: 14, borderRadius: 12 },
  emptyButtonText: { color: '#FFF', fontSize: 16, fontWeight: '600' },
  errorState: { alignItems: 'center', paddingVertical: 40 },
  errorTitle: { fontSize: 18, fontWeight: '600', marginTop: 12 },
  errorSubtitle: { fontSize: 14, textAlign: 'center', marginTop: 4, paddingHorizontal: 40 },
  retryButton: { marginTop: 16, paddingHorizontal: 24, paddingVertical: 10, borderRadius: 10 },
  retryButtonText: { color: '#FFF', fontSize: 14, fontWeight: '600' },
  loadingState: { alignItems: 'center', paddingVertical: 60 },
});

export default GoalsHomeScreen;
