// src/components/goals/DashboardGoalsWidget.tsx
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/Ionicons';
import { useTheme } from '../../contexts';
import { useGoals } from '../../contexts/GoalsContext';

const DashboardGoalsWidget: React.FC = () => {
  const navigation = useNavigation<any>();
  const { theme } = useTheme();
  const isDark = theme.isDark;
  const { todayGoals, todayProgress } = useGoals();

  const textPrimary = isDark ? theme.colors.dark.text.primary : theme.colors.light.text.primary;
  const textSecondary = isDark ? theme.colors.dark.text.secondary : theme.colors.light.text.secondary;
  const surfaceColor = isDark ? theme.colors.dark.surface : theme.colors.light.surface;

  // No goals — show CTA
  if (todayGoals.length === 0) {
    return (
      <TouchableOpacity
        style={[styles.card, { backgroundColor: surfaceColor }]}
        onPress={() => navigation.navigate('Goals', { screen: 'GoalSetup' })}
      >
        <Text style={{ fontSize: 28 }}>🎯</Text>
        <View style={styles.content}>
          <Text style={[styles.title, { color: textPrimary }]}>Set your first micro-goal</Text>
          <Text style={[styles.subtitle, { color: textSecondary }]}>Small actions, big changes</Text>
        </View>
        <Icon name="chevron-forward" size={20} color={textSecondary} />
      </TouchableOpacity>
    );
  }

  const pct = todayProgress.total > 0
    ? Math.round((todayProgress.completed / todayProgress.total) * 100)
    : 0;

  return (
    <TouchableOpacity
      style={[styles.card, { backgroundColor: surfaceColor }]}
      onPress={() => navigation.navigate('Goals', { screen: 'GoalsHome' })}
    >
      <Text style={{ fontSize: 28 }}>🎯</Text>
      <View style={styles.content}>
        <Text style={[styles.title, { color: textPrimary }]}>
          {todayProgress.completed}/{todayProgress.total} goals done
        </Text>
        <View style={styles.progressBar}>
          <View style={[styles.progressFill, {
            backgroundColor: theme.colors.primary[500],
            width: `${pct}%`
          }]} />
        </View>
      </View>
      <Icon name="chevron-forward" size={20} color={textSecondary} />
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', padding: 16, borderRadius: 12, marginBottom: 12 },
  content: { flex: 1, marginLeft: 12 },
  title: { fontSize: 15, fontWeight: '600' },
  subtitle: { fontSize: 13, marginTop: 2 },
  progressBar: { height: 6, backgroundColor: '#E5E7EB', borderRadius: 3, marginTop: 6, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 3 },
});

export default DashboardGoalsWidget;
