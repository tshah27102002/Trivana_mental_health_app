/**
 * COLLECTION HEALTH CARD
 *
 * Surfaces the live state of background collection so the user can see
 * "is my data actually being captured right now?" without scraping logs.
 *
 * Pulls from BackgroundCollectionStatus (run log) so it reflects what
 * actually ran (foreground service, BackgroundFetch fallback, headless
 * task, manual collect) rather than what we *intended* to run.
 */

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import type { SnapshotRunEntry } from '../../services/BackgroundCollectionStatus';

interface Props {
  isCollecting: boolean;
  health: {
    state: 'ok' | 'stale' | 'degraded' | 'unknown';
    minutesSinceLastRun: number | null;
    consecutiveFailures: number;
  } | null;
  lastRun: SnapshotRunEntry | null;
  collectionCount: number;
  loading?: boolean;
  onCollectNow?: () => void;
  onShowLog?: () => void;
}

const STATE_CONFIG: Record<
  'ok' | 'stale' | 'degraded' | 'unknown',
  { color: string; icon: string; label: string; sub: string }
> = {
  ok: {
    color: '#10B981',
    icon: 'checkmark-circle',
    label: 'Healthy',
    sub: 'Background snapshots are running on schedule',
  },
  stale: {
    color: '#F59E0B',
    icon: 'time',
    label: 'Stale',
    sub: 'Last snapshot was a while ago — service may have been killed',
  },
  degraded: {
    color: '#EF4444',
    icon: 'alert-circle',
    label: 'Degraded',
    sub: 'Recent snapshots failed — check permissions and battery settings',
  },
  unknown: {
    color: '#9CA3AF',
    icon: 'help-circle',
    label: 'No Runs Yet',
    sub: 'Waiting for the first background snapshot',
  },
};

const formatLastRun = (minutes: number | null): string => {
  if (minutes === null) return 'Never';
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
};

const SOURCE_LABELS: Record<string, string> = {
  activity: 'Activity',
  phone_usage: 'Phone',
  location: 'Location',
  health: 'Health',
  features: 'Features',
};

const sourceColor = (status: string) => {
  switch (status) {
    case 'ok': return '#10B981';
    case 'empty': return '#9CA3AF';
    case 'timeout': return '#F59E0B';
    case 'error': return '#EF4444';
    default: return '#D1D5DB';
  }
};

const TRIGGER_LABELS: Record<string, string> = {
  foreground_service: 'Foreground service',
  background_fetch: 'BackgroundFetch fallback',
  headless_task: 'Headless task',
  app_launch: 'App launch',
  foreground_resume: 'App resumed',
  manual: 'Manual',
  catch_up: 'Catch-up',
};

const CollectionHealthCard: React.FC<Props> = ({
  isCollecting,
  health,
  lastRun,
  collectionCount,
  loading,
  onCollectNow,
  onShowLog,
}) => {
  const state = health?.state ?? 'unknown';
  const cfg = STATE_CONFIG[state];

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.cardTitle}>Collection Health</Text>
          <Text style={styles.cardSubtitle}>Live background status</Text>
        </View>
        <View style={[styles.statePill, { backgroundColor: cfg.color + '18', borderColor: cfg.color }]}>
          <Icon name={cfg.icon} size={14} color={cfg.color} />
          <Text style={[styles.statePillText, { color: cfg.color }]}>{cfg.label}</Text>
        </View>
      </View>

      <Text style={styles.stateSub}>{cfg.sub}</Text>

      <View style={styles.metricsRow}>
        <View style={styles.metric}>
          <Text style={styles.metricValue}>
            {formatLastRun(health?.minutesSinceLastRun ?? null)}
          </Text>
          <Text style={styles.metricLabel}>Last snapshot</Text>
        </View>
        <View style={styles.metric}>
          <Text style={styles.metricValue}>{collectionCount}</Text>
          <Text style={styles.metricLabel}>Snapshots today</Text>
        </View>
        <View style={styles.metric}>
          <Text style={[styles.metricValue, { color: isCollecting ? '#10B981' : '#9CA3AF' }]}>
            {isCollecting ? 'Running' : 'Stopped'}
          </Text>
          <Text style={styles.metricLabel}>Service</Text>
        </View>
      </View>

      {lastRun && (
        <View style={styles.lastRunBox}>
          <View style={styles.lastRunHeader}>
            <Text style={styles.lastRunTitle}>Last run</Text>
            <Text style={styles.lastRunTrigger}>
              {TRIGGER_LABELS[lastRun.trigger] || lastRun.trigger}
            </Text>
          </View>
          <View style={styles.sourceRow}>
            {Object.entries(lastRun.sources).map(([key, status]) => (
              <View key={key} style={styles.sourceChip}>
                <View
                  style={[styles.sourceDot, { backgroundColor: sourceColor(String(status)) }]}
                />
                <Text style={styles.sourceLabel}>{SOURCE_LABELS[key] ?? key}</Text>
                <Text style={[styles.sourceStatus, { color: sourceColor(String(status)) }]}>
                  {String(status)}
                </Text>
              </View>
            ))}
          </View>
          {lastRun.errors && Object.keys(lastRun.errors).length > 0 && (
            <View style={styles.errorBox}>
              {Object.entries(lastRun.errors).map(([key, msg]) => (
                <Text key={key} style={styles.errorText} numberOfLines={2}>
                  {(SOURCE_LABELS[key] ?? key) + ': ' + msg}
                </Text>
              ))}
            </View>
          )}
        </View>
      )}

      <View style={styles.actionsRow}>
        {onCollectNow && (
          <TouchableOpacity
            style={[styles.actionBtn, styles.actionBtnPrimary]}
            onPress={onCollectNow}
            disabled={loading}
            activeOpacity={0.75}
          >
            {loading ? (
              <ActivityIndicator size="small" color="#FFF" />
            ) : (
              <Icon name="refresh" size={15} color="#FFF" />
            )}
            <Text style={styles.actionBtnPrimaryText}>Collect Now</Text>
          </TouchableOpacity>
        )}
        {onShowLog && (
          <TouchableOpacity
            style={[styles.actionBtn, styles.actionBtnSecondary]}
            onPress={onShowLog}
            activeOpacity={0.75}
          >
            <Icon name="document-text-outline" size={15} color="#6366F1" />
            <Text style={styles.actionBtnSecondaryText}>View Log</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFF',
    margin: 16,
    marginBottom: 0,
    borderRadius: 18,
    padding: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 8,
    elevation: 3,
  },
  headerRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 6 },
  cardTitle: { fontSize: 17, fontWeight: '700', color: '#111827', marginBottom: 2 },
  cardSubtitle: { fontSize: 12, color: '#9CA3AF' },
  statePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  statePillText: { fontSize: 12, fontWeight: '700' },
  stateSub: { fontSize: 12, color: '#6B7280', marginTop: 4, marginBottom: 14 },
  metricsRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  metric: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 6,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
  },
  metricValue: { fontSize: 15, fontWeight: '700', color: '#111827', textAlign: 'center' },
  metricLabel: { fontSize: 10, color: '#9CA3AF', marginTop: 4, textAlign: 'center' },
  lastRunBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  lastRunHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  lastRunTitle: { fontSize: 12, fontWeight: '700', color: '#374151' },
  lastRunTrigger: { fontSize: 11, color: '#6B7280' },
  sourceRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  sourceChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: '#FFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  sourceDot: { width: 7, height: 7, borderRadius: 4 },
  sourceLabel: { fontSize: 11, color: '#374151', fontWeight: '600' },
  sourceStatus: { fontSize: 11, fontWeight: '700' },
  errorBox: {
    marginTop: 8,
    padding: 8,
    backgroundColor: '#FEF2F2',
    borderRadius: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#EF4444',
  },
  errorText: { fontSize: 11, color: '#7F1D1D', lineHeight: 16 },
  actionsRow: { flexDirection: 'row', gap: 8 },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 12,
    gap: 6,
  },
  actionBtnPrimary: { backgroundColor: '#6366F1' },
  actionBtnPrimaryText: { color: '#FFF', fontSize: 13, fontWeight: '700' },
  actionBtnSecondary: { backgroundColor: '#EEF2FF', borderWidth: 1, borderColor: '#C7D2FE' },
  actionBtnSecondaryText: { color: '#6366F1', fontSize: 13, fontWeight: '700' },
});

export default CollectionHealthCard;
