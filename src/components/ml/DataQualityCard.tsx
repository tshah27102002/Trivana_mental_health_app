/**
 * DATA QUALITY CARD
 *
 * Surfaces today's `collection_quality` percentage and lists which raw
 * features came back empty so the user has a concrete "what's missing"
 * view tied to permissions / data sources.
 */

import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import type { MLRawFeatureData } from '../../services/UnifiedMLDataCollector';

interface Props {
  features: MLRawFeatureData | null;
}

const FRIENDLY_LABELS: Record<string, string> = {
  activity: 'Activity (walking/running/still)',
  call: 'Call patterns',
  location: 'Location time at home/social/study',
  phone_usage: 'Phone unlocks & screen time',
  sleep: 'Sleep duration & timing',
  health: 'Health metrics',
};

const qualityColor = (q: number) => {
  if (q >= 0.8) return '#10B981';
  if (q >= 0.5) return '#F59E0B';
  return '#EF4444';
};

const qualityLabel = (q: number) => {
  if (q >= 0.8) return 'Excellent';
  if (q >= 0.5) return 'Partial';
  if (q > 0) return 'Limited';
  return 'No data';
};

const DataQualityCard: React.FC<Props> = ({ features }) => {
  if (!features) {
    return (
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Data Quality</Text>
        <Text style={styles.cardSubtitle}>No features collected yet today.</Text>
        <Text style={styles.emptyHint}>
          Use Collect Now above, or wait for background snapshots (about every 45 minutes after sensor data is saved).
        </Text>
      </View>
    );
  }

  const quality = Math.max(0, Math.min(1, features.collection_quality ?? 0));
  const missing = features.missing_data ?? [];

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.cardTitle}>Data Quality</Text>
          <Text style={styles.cardSubtitle}>
            How complete is today's ML feature row
          </Text>
        </View>
        <View style={[styles.qualityPill, { backgroundColor: qualityColor(quality) + '18', borderColor: qualityColor(quality) }]}>
          <Text style={[styles.qualityPillText, { color: qualityColor(quality) }]}>
            {qualityLabel(quality)}
          </Text>
        </View>
      </View>

      <View style={styles.scoreRow}>
        <Text style={[styles.scoreValue, { color: qualityColor(quality) }]}>
          {Math.round(quality * 100)}%
        </Text>
        <View style={styles.scoreBarTrack}>
          <View
            style={[
              styles.scoreBarFill,
              { width: `${quality * 100}%`, backgroundColor: qualityColor(quality) },
            ]}
          />
        </View>
      </View>

      {missing.length > 0 ? (
        <View style={styles.missingBox}>
          <View style={styles.missingHeader}>
            <Icon name="alert-circle-outline" size={16} color="#F59E0B" />
            <Text style={styles.missingTitle}>Missing today</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
            {missing.map(item => (
              <View key={item} style={styles.missingChip}>
                <Text style={styles.missingChipText}>{FRIENDLY_LABELS[item] ?? item}</Text>
              </View>
            ))}
          </ScrollView>
          <Text style={styles.missingSub}>
            Most missing values clear up after a full day of normal phone use with all permissions granted.
          </Text>
        </View>
      ) : (
        <View style={styles.completeBox}>
          <Icon name="checkmark-circle" size={16} color="#10B981" />
          <Text style={styles.completeText}>All ML features collected for today.</Text>
        </View>
      )}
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
  headerRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 12 },
  cardTitle: { fontSize: 17, fontWeight: '700', color: '#111827', marginBottom: 2 },
  cardSubtitle: { fontSize: 12, color: '#9CA3AF' },
  emptyHint: {
    fontSize: 11,
    color: '#9CA3AF',
    marginTop: 10,
    lineHeight: 16,
  },
  qualityPill: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 4 },
  qualityPillText: { fontSize: 12, fontWeight: '700' },
  scoreRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 },
  scoreValue: { fontSize: 28, fontWeight: '800', minWidth: 70 },
  scoreBarTrack: { flex: 1, height: 10, backgroundColor: '#F1F5F9', borderRadius: 6, overflow: 'hidden' },
  scoreBarFill: { height: '100%', borderRadius: 6 },
  missingBox: {
    backgroundColor: '#FFFBEB',
    borderLeftWidth: 3,
    borderLeftColor: '#F59E0B',
    borderRadius: 10,
    padding: 12,
  },
  missingHeader: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 8 },
  missingTitle: { fontSize: 12, fontWeight: '700', color: '#92400E' },
  missingChip: {
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: '#FBBF24',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  missingChipText: { fontSize: 11, color: '#92400E', fontWeight: '600' },
  missingSub: { fontSize: 11, color: '#78350F', marginTop: 8, lineHeight: 16 },
  completeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: '#ECFDF5',
    borderRadius: 10,
  },
  completeText: { fontSize: 12, color: '#065F46', fontWeight: '600' },
});

export default DataQualityCard;
