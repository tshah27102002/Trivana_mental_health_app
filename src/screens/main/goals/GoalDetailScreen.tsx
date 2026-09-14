// src/screens/main/goals/GoalDetailScreen.tsx
import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/Ionicons';
import { SafeScreen } from '../../../components/common';
import { useTheme } from '../../../contexts';
import { useGoals } from '../../../contexts/GoalsContext';
import { goalsService, Goal, GoalCheckIn } from '../../../services/goalsService';

const GoalDetailScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const goalId = route.params?.goalId;
  const { theme } = useTheme();
  const isDark = theme.isDark;
  const { updateGoal } = useGoals();

  const [goal, setGoal] = useState<(Goal & { checkIns?: GoalCheckIn[] }) | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const textPrimary = isDark ? theme.colors.dark.text.primary : theme.colors.light.text.primary;
  const textSecondary = isDark ? theme.colors.dark.text.secondary : theme.colors.light.text.secondary;
  const bgColor = isDark ? theme.colors.dark.background : theme.colors.light.background;
  const surfaceColor = isDark ? theme.colors.dark.surface : theme.colors.light.surface;

  useEffect(() => {
    if (goalId) {
      loadGoal();
    } else {
      setError('No goal ID provided');
      setLoading(false);
    }
  }, [goalId]);

  const loadGoal = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await goalsService.getGoalDetail(goalId);
      setGoal(data);
    } catch (err: any) {
      console.error('Failed to load goal:', err);
      setError(err?.message || 'Failed to load goal');
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = async (status: 'active' | 'paused' | 'archived') => {
    const labels = { active: 'Resume', paused: 'Pause', archived: 'Archive' };
    Alert.alert(
      `${labels[status]} Goal?`,
      status === 'archived'
        ? 'This will permanently hide the goal. You can\'t undo this.'
        : status === 'paused'
          ? 'Your streak will be frozen while paused.'
          : 'Your goal will be active again.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: labels[status],
          style: status === 'archived' ? 'destructive' : 'default',
          onPress: async () => {
            try {
              await updateGoal(goalId, { status });
              navigation.goBack();
            } catch (err) {
              Alert.alert('Error', 'Failed to update goal');
            }
          }
        }
      ]
    );
  };

  if (loading) {
    return (
      <SafeScreen>
        <View style={[styles.container, { backgroundColor: bgColor, justifyContent: 'center', alignItems: 'center' }]}>
          <Text style={{ color: textSecondary }}>Loading...</Text>
        </View>
      </SafeScreen>
    );
  }

  if (error || !goal) {
    return (
      <SafeScreen>
        <View style={[styles.container, { backgroundColor: bgColor }]}>
          <View style={styles.header}>
            <TouchableOpacity onPress={() => navigation.goBack()}>
              <Icon name="arrow-back" size={24} color={textPrimary} />
            </TouchableOpacity>
            <Text style={[styles.headerTitle, { color: textPrimary }]}>Goal Detail</Text>
            <View style={{ width: 24 }} />
          </View>
          <View style={{ alignItems: 'center', paddingVertical: 60 }}>
            <Text style={{ fontSize: 48 }}>😕</Text>
            <Text style={[{ fontSize: 16, marginTop: 12, color: textSecondary, textAlign: 'center' }]}>
              {error || 'Goal not found'}
            </Text>
            <TouchableOpacity onPress={loadGoal} style={{ marginTop: 16 }}>
              <Text style={{ color: theme.colors.primary[500], fontWeight: '600' }}>Try Again</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeScreen>
    );
  }

  const checkIns = goal.checkIns || [];
  const totalGems = checkIns.reduce((sum, c) => sum + (c.gemsAwarded || 0), 0);
  const totalXP = checkIns.reduce((sum, c) => sum + (c.xpAwarded || 0), 0);

  return (
    <SafeScreen>
      <ScrollView style={[styles.container, { backgroundColor: bgColor }]}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Icon name="arrow-back" size={24} color={textPrimary} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: textPrimary }]}>Goal Detail</Text>
          <View style={{ width: 24 }} />
        </View>

        {/* Goal Info */}
        <View style={[styles.card, { backgroundColor: surfaceColor }]}>
          <Text style={{ fontSize: 36, textAlign: 'center' }}>{goal.icon || '🎯'}</Text>
          <Text style={[styles.goalTitle, { color: textPrimary }]}>{goal.title}</Text>
          {goal.description ? (
            <Text style={[styles.goalDesc, { color: textSecondary }]}>{goal.description}</Text>
          ) : null}
          <View style={[styles.statusBadge, {
            backgroundColor: goal.status === 'active' ? '#10B98120' : goal.status === 'paused' ? '#F59E0B20' : '#6B728020'
          }]}>
            <Text style={{
              color: goal.status === 'active' ? '#10B981' : goal.status === 'paused' ? '#F59E0B' : '#6B7280',
              fontWeight: '600', fontSize: 12
            }}>
              {goal.status.toUpperCase()}
            </Text>
          </View>
        </View>

        {/* Stats */}
        <View style={styles.statsRow}>
          <View style={[styles.statCard, { backgroundColor: surfaceColor }]}>
            <Text style={[styles.statValue, { color: textPrimary }]}>🔥 {goal.currentStreak || 0}</Text>
            <Text style={[styles.statLabel, { color: textSecondary }]}>Current Streak</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: surfaceColor }]}>
            <Text style={[styles.statValue, { color: textPrimary }]}>⭐ {goal.longestStreak || 0}</Text>
            <Text style={[styles.statLabel, { color: textSecondary }]}>Best Streak</Text>
          </View>
        </View>

        <View style={styles.statsRow}>
          <View style={[styles.statCard, { backgroundColor: surfaceColor }]}>
            <Text style={[styles.statValue, { color: textPrimary }]}>💎 {totalGems}</Text>
            <Text style={[styles.statLabel, { color: textSecondary }]}>Gems Earned</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: surfaceColor }]}>
            <Text style={[styles.statValue, { color: textPrimary }]}>✨ {totalXP}</Text>
            <Text style={[styles.statLabel, { color: textSecondary }]}>XP Earned</Text>
          </View>
        </View>

        {/* Recent Check-ins */}
        <View style={[styles.card, { backgroundColor: surfaceColor }]}>
          <Text style={[styles.cardTitle, { color: textPrimary }]}>Recent Activity</Text>
          <Text style={[styles.cardSubtitle, { color: textSecondary }]}>
            {checkIns.length} check-ins total
          </Text>
          {checkIns.length === 0 ? (
            <Text style={{ color: textSecondary, fontSize: 14, fontStyle: 'italic' }}>
              No check-ins yet. Complete your goal today!
            </Text>
          ) : (
            checkIns.slice(0, 7).map((ci) => (
              <View key={ci._id} style={styles.checkInRow}>
                <Text style={{ color: '#10B981', fontSize: 16 }}>✓</Text>
                <Text style={[styles.checkInDate, { color: textPrimary }]}>
                  {new Date(ci.date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                </Text>
                <Text style={[styles.checkInReward, { color: textSecondary }]}>
                  +{ci.gemsAwarded || 0}💎 +{ci.xpAwarded || 0}✨
                </Text>
              </View>
            ))
          )}
        </View>

        {/* Actions */}
        <View style={styles.actions}>
          {goal.status === 'active' && (
            <TouchableOpacity
              style={[styles.actionButton, { backgroundColor: '#F59E0B20' }]}
              onPress={() => handleStatusChange('paused')}
            >
              <Icon name="pause-circle-outline" size={20} color="#F59E0B" />
              <Text style={[styles.actionText, { color: '#F59E0B' }]}>Pause Goal</Text>
            </TouchableOpacity>
          )}
          {goal.status === 'paused' && (
            <TouchableOpacity
              style={[styles.actionButton, { backgroundColor: '#10B98120' }]}
              onPress={() => handleStatusChange('active')}
            >
              <Icon name="play-circle-outline" size={20} color="#10B981" />
              <Text style={[styles.actionText, { color: '#10B981' }]}>Resume Goal</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={[styles.actionButton, { backgroundColor: '#EF444420' }]}
            onPress={() => handleStatusChange('archived')}
          >
            <Icon name="archive-outline" size={20} color="#EF4444" />
            <Text style={[styles.actionText, { color: '#EF4444' }]}>Archive Goal</Text>
          </TouchableOpacity>
        </View>

        <View style={{ height: 32 }} />
      </ScrollView>
    </SafeScreen>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  headerTitle: { fontSize: 20, fontWeight: '700' },
  card: { borderRadius: 16, padding: 20, marginBottom: 16 },
  goalTitle: { fontSize: 22, fontWeight: '700', textAlign: 'center', marginTop: 8 },
  goalDesc: { fontSize: 14, textAlign: 'center', marginTop: 4 },
  statusBadge: { alignSelf: 'center', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12, marginTop: 12 },
  statsRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  statCard: { flex: 1, borderRadius: 12, padding: 16, alignItems: 'center' },
  statValue: { fontSize: 20, fontWeight: '700' },
  statLabel: { fontSize: 12, marginTop: 4 },
  cardTitle: { fontSize: 16, fontWeight: '600' },
  cardSubtitle: { fontSize: 13, marginTop: 2, marginBottom: 12 },
  checkInRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, gap: 8 },
  checkInDate: { flex: 1, fontSize: 14 },
  checkInReward: { fontSize: 12 },
  actions: { gap: 8, marginTop: 8 },
  actionButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: 14, borderRadius: 12, gap: 8 },
  actionText: { fontSize: 15, fontWeight: '600' },
});

export default GoalDetailScreen;
