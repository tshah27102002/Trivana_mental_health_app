// src/screens/main/goals/GoalAnalyticsScreen.tsx
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/Ionicons';
import { SafeScreen } from '../../../components/common';
import { useTheme } from '../../../contexts';
import { useGoals } from '../../../contexts/GoalsContext';
import { GoalAnalytics } from '../../../services/goalsService';

const CATEGORY_LABELS: Record<string, string> = {
  social: '🤝 Social',
  fitness: '💪 Fitness',
  academic: '📚 Academic',
  mindfulness: '🧘 Mindfulness',
  'self-care': '🌱 Self-Care',
  custom: '✏️ Custom',
};

const GoalAnalyticsScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const { theme } = useTheme();
  const isDark = theme.isDark;
  const { getAnalytics } = useGoals();
  const [analytics, setAnalytics] = useState<GoalAnalytics | null>(null);
  const [loading, setLoading] = useState(true);

  const textPrimary = isDark ? theme.colors.dark.text.primary : theme.colors.light.text.primary;
  const textSecondary = isDark ? theme.colors.dark.text.secondary : theme.colors.light.text.secondary;
  const bgColor = isDark ? theme.colors.dark.background : theme.colors.light.background;
  const surfaceColor = isDark ? theme.colors.dark.surface : theme.colors.light.surface;

  useEffect(() => {
    loadAnalytics();
  }, []);

  const loadAnalytics = async () => {
    try {
      const data = await getAnalytics();
      setAnalytics(data);
    } catch (err) {
      console.error('Failed to load analytics:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading || !analytics) {
    return (
      <SafeScreen>
        <View style={[styles.container, { backgroundColor: bgColor, justifyContent: 'center', alignItems: 'center' }]}>
          <Text style={{ color: textSecondary }}>Loading analytics...</Text>
        </View>
      </SafeScreen>
    );
  }

  if (analytics.totalCheckIns === 0) {
    return (
      <SafeScreen>
        <ScrollView style={[styles.container, { backgroundColor: bgColor }]}>
          <View style={styles.header}>
            <TouchableOpacity onPress={() => navigation.goBack()}>
              <Icon name="arrow-back" size={24} color={textPrimary} />
            </TouchableOpacity>
            <Text style={[styles.headerTitle, { color: textPrimary }]}>Analytics</Text>
            <View style={{ width: 24 }} />
          </View>
          <View style={styles.emptyState}>
            <Text style={{ fontSize: 48 }}>📊</Text>
            <Text style={[styles.emptyTitle, { color: textPrimary }]}>No data yet</Text>
            <Text style={[styles.emptySubtitle, { color: textSecondary }]}>
              Complete some goals to see your stats here
            </Text>
          </View>
        </ScrollView>
      </SafeScreen>
    );
  }

  return (
    <SafeScreen>
      <ScrollView style={[styles.container, { backgroundColor: bgColor }]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Icon name="arrow-back" size={24} color={textPrimary} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: textPrimary }]}>Analytics</Text>
          <View style={{ width: 24 }} />
        </View>

        {/* Overview stats */}
        <View style={styles.statsRow}>
          <View style={[styles.statCard, { backgroundColor: surfaceColor }]}>
            <Text style={[styles.statValue, { color: theme.colors.primary[500] }]}>{analytics.activeGoals}</Text>
            <Text style={[styles.statLabel, { color: textSecondary }]}>Active Goals</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: surfaceColor }]}>
            <Text style={[styles.statValue, { color: '#F59E0B' }]}>🔥 {analytics.bestStreak}</Text>
            <Text style={[styles.statLabel, { color: textSecondary }]}>Best Streak</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: surfaceColor }]}>
            <Text style={[styles.statValue, { color: '#10B981' }]}>{analytics.totalCheckIns}</Text>
            <Text style={[styles.statLabel, { color: textSecondary }]}>Check-ins (30d)</Text>
          </View>
        </View>

        {/* Category breakdown */}
        <View style={[styles.card, { backgroundColor: surfaceColor }]}>
          <Text style={[styles.cardTitle, { color: textPrimary }]}>Goals by Category</Text>
          {Object.entries(analytics.categoryBreakdown).map(([cat, count]) => (
            <View key={cat} style={styles.categoryRow}>
              <Text style={[styles.categoryLabel, { color: textPrimary }]}>
                {CATEGORY_LABELS[cat] || cat}
              </Text>
              <View style={styles.categoryBarContainer}>
                <View style={[styles.categoryBar, {
                  backgroundColor: theme.colors.primary[500],
                  width: `${analytics.activeGoals > 0 ? (count / analytics.activeGoals) * 100 : 0}%`
                }]} />
              </View>
              <Text style={[styles.categoryCount, { color: textSecondary }]}>{count}</Text>
            </View>
          ))}
        </View>

        <View style={{ height: 32 }} />
      </ScrollView>
    </SafeScreen>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  headerTitle: { fontSize: 20, fontWeight: '700' },
  statsRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  statCard: { flex: 1, borderRadius: 12, padding: 16, alignItems: 'center' },
  statValue: { fontSize: 22, fontWeight: '700' },
  statLabel: { fontSize: 11, marginTop: 4, textAlign: 'center' },
  card: { borderRadius: 16, padding: 20, marginBottom: 16 },
  cardTitle: { fontSize: 16, fontWeight: '600', marginBottom: 16 },
  categoryRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  categoryLabel: { width: 120, fontSize: 14 },
  categoryBarContainer: { flex: 1, height: 8, backgroundColor: '#E5E7EB', borderRadius: 4, marginHorizontal: 8, overflow: 'hidden' },
  categoryBar: { height: '100%', borderRadius: 4 },
  categoryCount: { width: 24, textAlign: 'right', fontSize: 14, fontWeight: '600' },
  emptyState: { alignItems: 'center', paddingVertical: 60 },
  emptyTitle: { fontSize: 20, fontWeight: '600', marginTop: 16 },
  emptySubtitle: { fontSize: 14, textAlign: 'center', marginTop: 8 },
});

export default GoalAnalyticsScreen;
