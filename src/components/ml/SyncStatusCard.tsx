/**
 * SYNC STATUS CARD
 *
 * Surfaces the state of the MLDataSyncService backend uploader so the
 * dashboard can show whether collected days are reaching the API.
 */

import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import MLDataSyncService, { SyncStatus } from '../../services/MLDataSyncService';

const formatRelative = (ts: number | null): string => {
  if (!ts) return 'Never';
  const minutes = Math.round((Date.now() - ts) / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
};

const SyncStatusCard: React.FC = () => {
  const [status, setStatus] = useState<SyncStatus | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    const next = await MLDataSyncService.getSyncStatus();
    setStatus(next);
  }, []);

  useEffect(() => {
    refresh();
    const interval = setInterval(refresh, 30000);
    return () => clearInterval(interval);
  }, [refresh]);

  const handleSyncNow = useCallback(async () => {
    setBusy(true);
    try {
      await MLDataSyncService.syncPendingData();
      await refresh();
    } finally {
      setBusy(false);
    }
  }, [refresh]);

  if (!status) return null;

  const failedCount = status.failedSyncDates.length;
  const lastSync = status.lastSyncTime;

  let stateColor = '#10B981';
  let stateLabel = 'Up to date';
  let stateSub = `${status.totalSynced} day${status.totalSynced === 1 ? '' : 's'} uploaded to backend`;

  if (failedCount > 0) {
    stateColor = '#EF4444';
    stateLabel = `${failedCount} failed`;
    stateSub = 'Some days failed to upload — tap Sync Now to retry.';
    if (status.lastSyncError) {
      const code =
        status.lastSyncHttpStatus != null ? ` (HTTP ${status.lastSyncHttpStatus})` : '';
      stateSub = `${stateSub}\n\nLast error${code}: ${status.lastSyncError}`;
    }
  } else if (status.lastSyncError && !lastSync) {
    stateColor = '#EF4444';
    stateLabel = 'Error';
    const code =
      status.lastSyncHttpStatus != null ? `HTTP ${status.lastSyncHttpStatus} — ` : '';
    stateSub = `${code}${status.lastSyncError}`;
  } else if (!lastSync) {
    stateColor = '#9CA3AF';
    stateLabel = 'Pending';
    stateSub = 'No data has been synced to the backend yet.';
  } else if (Date.now() - lastSync > 6 * 60 * 60 * 1000) {
    stateColor = '#F59E0B';
    stateLabel = 'Stale';
    stateSub = 'Last sync was more than 6 hours ago.';
  }

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.cardTitle}>Backend Sync</Text>
          <Text style={styles.cardSubtitle}>ML feature uploads</Text>
        </View>
        <View style={[styles.pill, { backgroundColor: stateColor + '18', borderColor: stateColor }]}>
          <Text style={[styles.pillText, { color: stateColor }]}>{stateLabel}</Text>
        </View>
      </View>

      <Text style={styles.stateSub}>{stateSub}</Text>

      <View style={styles.metricsRow}>
        <View style={styles.metric}>
          <Text style={styles.metricValue}>{formatRelative(status.lastSyncTime)}</Text>
          <Text style={styles.metricLabel}>Last sync</Text>
        </View>
        <View style={styles.metric}>
          <Text style={styles.metricValue}>{status.totalSynced}</Text>
          <Text style={styles.metricLabel}>Synced</Text>
        </View>
        <View style={styles.metric}>
          <Text
            style={[styles.metricValue, { color: failedCount > 0 ? '#EF4444' : '#111827' }]}
          >
            {failedCount}
          </Text>
          <Text style={styles.metricLabel}>Failed</Text>
        </View>
      </View>

      <TouchableOpacity
        style={[styles.syncBtn, busy && { opacity: 0.6 }]}
        onPress={handleSyncNow}
        disabled={busy}
        activeOpacity={0.75}
      >
        {busy ? (
          <ActivityIndicator size="small" color="#6366F1" />
        ) : (
          <Icon name="cloud-upload-outline" size={15} color="#6366F1" />
        )}
        <Text style={styles.syncBtnText}>{busy ? 'Syncing…' : 'Sync Now'}</Text>
      </TouchableOpacity>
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
  pill: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 4 },
  pillText: { fontSize: 12, fontWeight: '700' },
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
  metricValue: { fontSize: 14, fontWeight: '700', color: '#111827', textAlign: 'center' },
  metricLabel: { fontSize: 10, color: '#9CA3AF', marginTop: 4, textAlign: 'center' },
  syncBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  syncBtnText: { fontSize: 13, color: '#6366F1', fontWeight: '700' },
});

export default SyncStatusCard;
