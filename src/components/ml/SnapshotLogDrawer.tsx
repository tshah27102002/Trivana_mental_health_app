/**
 * SNAPSHOT LOG DRAWER
 *
 * Developer-mode bottom sheet that shows the full rolling snapshot run
 * log persisted by `BackgroundCollectionStatus`. Each entry shows when
 * it ran, how long it took, what trigger fired it, which sources
 * succeeded/failed, and any error message.
 *
 * Useful for debugging real-device reliability issues without having to
 * scrape `adb logcat`.
 */

import React, { useEffect, useState, useCallback } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import BackgroundCollectionStatus, {
  SnapshotRunEntry,
} from '../../services/BackgroundCollectionStatus';

interface Props {
  visible: boolean;
  onClose: () => void;
}

const TRIGGER_LABELS: Record<string, string> = {
  foreground_service: 'Foreground service',
  background_fetch: 'BackgroundFetch fallback',
  headless_task: 'Headless task',
  app_launch: 'App launch',
  foreground_resume: 'App resumed',
  manual: 'Manual',
  catch_up: 'Catch-up',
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

const formatTime = (ts: number): string => {
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
};

const SnapshotLogDrawer: React.FC<Props> = ({ visible, onClose }) => {
  const [entries, setEntries] = useState<SnapshotRunEntry[]>([]);

  const refresh = useCallback(async () => {
    const log = await BackgroundCollectionStatus.getRunLog();
    setEntries(log);
  }, []);

  useEffect(() => {
    if (visible) refresh();
  }, [visible, refresh]);

  const handleClear = () => {
    Alert.alert(
      'Clear snapshot log?',
      'This only clears the diagnostic log shown here — your collected ML data is not affected.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: async () => {
            await BackgroundCollectionStatus.clear();
            await refresh();
          },
        },
      ]
    );
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={styles.container}>
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Snapshot Log</Text>
            <Text style={styles.subtitle}>{entries.length} runs (most recent first)</Text>
          </View>
          <TouchableOpacity onPress={refresh} style={styles.headerBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Icon name="refresh" size={18} color="#6366F1" />
          </TouchableOpacity>
          <TouchableOpacity onPress={handleClear} style={styles.headerBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Icon name="trash-outline" size={18} color="#EF4444" />
          </TouchableOpacity>
          <TouchableOpacity onPress={onClose} style={styles.headerBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Icon name="close" size={20} color="#374151" />
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.list} contentContainerStyle={{ padding: 16 }}>
          {entries.length === 0 && (
            <View style={styles.empty}>
              <Icon name="document-text-outline" size={42} color="#D1D5DB" />
              <Text style={styles.emptyText}>No snapshot runs yet.</Text>
              <Text style={styles.emptySub}>
                Open the dashboard, tap "Collect Now", and pull-to-refresh to populate the log.
              </Text>
            </View>
          )}

          {entries.map((entry, idx) => (
            <View key={`${entry.timestamp}-${idx}`} style={styles.entry}>
              <View style={styles.entryHeader}>
                <View style={styles.entryMeta}>
                  <Text style={styles.entryTime}>{formatTime(entry.timestamp)}</Text>
                  <Text style={styles.entryTrigger}>
                    {TRIGGER_LABELS[entry.trigger] || entry.trigger}
                  </Text>
                </View>
                <View
                  style={[
                    styles.entryStatus,
                    {
                      backgroundColor: entry.successCount === entry.totalSources
                        ? '#ECFDF5'
                        : entry.successCount > 0
                        ? '#FFFBEB'
                        : '#FEF2F2',
                      borderColor: entry.successCount === entry.totalSources
                        ? '#10B981'
                        : entry.successCount > 0
                        ? '#F59E0B'
                        : '#EF4444',
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.entryStatusText,
                      {
                        color: entry.successCount === entry.totalSources
                          ? '#065F46'
                          : entry.successCount > 0
                          ? '#92400E'
                          : '#7F1D1D',
                      },
                    ]}
                  >
                    {entry.successCount}/{entry.totalSources} ok
                  </Text>
                </View>
              </View>

              <Text style={styles.entryDuration}>{entry.durationMs}ms</Text>

              <View style={styles.entrySources}>
                {Object.entries(entry.sources).map(([key, status]) => (
                  <View key={key} style={styles.entryChip}>
                    <View
                      style={[styles.entryChipDot, { backgroundColor: sourceColor(String(status)) }]}
                    />
                    <Text style={styles.entryChipLabel}>{key}</Text>
                    <Text style={[styles.entryChipStatus, { color: sourceColor(String(status)) }]}>
                      {String(status)}
                    </Text>
                  </View>
                ))}
              </View>

              {entry.errors && Object.keys(entry.errors).length > 0 && (
                <View style={styles.entryErrors}>
                  {Object.entries(entry.errors).map(([key, msg]) => (
                    <Text key={key} style={styles.entryErrorText}>
                      {key}: {msg}
                    </Text>
                  ))}
                </View>
              )}
            </View>
          ))}
        </ScrollView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#FFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  title: { fontSize: 17, fontWeight: '700', color: '#111827' },
  subtitle: { fontSize: 11, color: '#9CA3AF', marginTop: 2 },
  headerBtn: { paddingHorizontal: 8, paddingVertical: 4 },
  list: { flex: 1 },
  empty: { alignItems: 'center', paddingVertical: 60, gap: 8 },
  emptyText: { fontSize: 14, fontWeight: '600', color: '#9CA3AF', marginTop: 8 },
  emptySub: { fontSize: 12, color: '#D1D5DB', textAlign: 'center', paddingHorizontal: 32 },
  entry: {
    backgroundColor: '#FFF',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  entryHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  entryMeta: { flex: 1 },
  entryTime: { fontSize: 13, fontWeight: '700', color: '#111827', fontFamily: 'monospace' },
  entryTrigger: { fontSize: 11, color: '#6B7280', marginTop: 2 },
  entryStatus: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 },
  entryStatusText: { fontSize: 11, fontWeight: '700' },
  entryDuration: { fontSize: 10, color: '#9CA3AF', marginTop: 6, fontFamily: 'monospace' },
  entrySources: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 8 },
  entryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
  },
  entryChipDot: { width: 6, height: 6, borderRadius: 4 },
  entryChipLabel: { fontSize: 10, color: '#374151', fontWeight: '600' },
  entryChipStatus: { fontSize: 10, fontWeight: '700' },
  entryErrors: {
    marginTop: 8,
    padding: 8,
    backgroundColor: '#FEF2F2',
    borderRadius: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#EF4444',
  },
  entryErrorText: { fontSize: 10, color: '#7F1D1D', fontFamily: 'monospace', lineHeight: 14 },
});

export default SnapshotLogDrawer;
