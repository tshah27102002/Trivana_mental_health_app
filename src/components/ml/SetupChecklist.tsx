/**
 * BACKGROUND RELIABILITY SETUP CHECKLIST
 *
 * Renders a one-tap checklist for the permissions/settings that determine
 * whether 15-minute snapshots actually run on a real Android device.
 *
 * Each row is a permission/setting + a one-tap "Fix" action that requests
 * the permission or deep-links to the right Settings screen. Once every
 * row is satisfied, the whole card collapses into a "Ready" banner.
 */

import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import PermissionManager, {
  BackgroundReliabilityStatus,
} from '../../services/PermissionManager';

interface ChecklistItem {
  id: string;
  label: string;
  description: string;
  ok: boolean;
  required: boolean;
  action: { label: string; onPress: () => Promise<void> } | null;
}

const SetupChecklist: React.FC<{ onChange?: (ready: boolean) => void }> = ({ onChange }) => {
  const [status, setStatus] = useState<BackgroundReliabilityStatus | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const next = await PermissionManager.getBackgroundReliabilityStatus();
      setStatus(next);
      onChange?.(next.ready);
    } catch (e) {
      console.warn('[SetupChecklist] refresh error:', e);
    }
  }, [onChange]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  if (!status) {
    return null;
  }

  const items: ChecklistItem[] = [];

  if (Platform.OS === 'android') {
    items.push({
      id: 'notifications',
      label: 'Notifications',
      description: 'Required on Android 13+ so the persistent foreground service stays alive.',
      ok: status.postNotifications.granted,
      required: true,
      action: status.postNotifications.granted
        ? null
        : {
          label: status.postNotifications.canAskAgain ? 'Allow' : 'Settings',
          onPress: async () => {
            if (status.postNotifications.canAskAgain) {
              await PermissionManager.requestPostNotificationsPermission();
            } else {
              await PermissionManager.openAppSettings();
            }
            await refresh();
          },
        },
    });
  }

  items.push({
    id: 'locationAlways',
    label: 'Location (Always)',
    description: 'Lets us classify time at home / study / work even while the screen is off.',
    ok: status.locationAlways.granted,
    required: false,
    action: status.locationAlways.granted
      ? null
      : {
        label: status.locationAlways.canAskAgain ? 'Allow' : 'Settings',
        onPress: async () => {
          if (status.locationAlways.canAskAgain) {
            await PermissionManager.requestLocationAlwaysPermission();
          } else {
            await PermissionManager.openAppSettings();
          }
          await refresh();
        },
      },
  });

  items.push({
    id: 'activity',
    label: 'Activity Recognition',
    description: 'Enables walking / running / still detection from the phone\'s sensors.',
    ok: status.activityRecognition.granted,
    required: false,
    action: status.activityRecognition.granted
      ? null
      : {
        label: status.activityRecognition.canAskAgain ? 'Allow' : 'Settings',
        onPress: async () => {
          if (status.activityRecognition.canAskAgain) {
            await PermissionManager.requestActivityRecognitionPermission();
          } else {
            await PermissionManager.openAppSettings();
          }
          await refresh();
        },
      },
  });

  if (Platform.OS === 'android') {
    items.push({
      id: 'usage',
      label: 'Usage Access',
      description: 'Lets us read screen-time and unlock counts for phone-usage features.',
      ok: status.usageStats.granted,
      required: false,
      action: status.usageStats.granted
        ? null
        : {
          label: 'Open Settings',
          onPress: async () => {
            await PermissionManager.requestUsageStatsPermission();
            await refresh();
          },
        },
    });

    items.push({
      id: 'battery',
      label: 'Battery Optimization',
      description:
        'Turn off battery optimization for Trivana so OEM Doze mode doesn\'t kill the foreground service.',
      ok: status.batteryOptimizationConfirmed,
      required: false,
      action: status.batteryOptimizationConfirmed
        ? {
          label: 'Recheck',
          onPress: async () => {
            await PermissionManager.markBatteryOptimizationConfirmed(false);
            await refresh();
          },
        }
        : {
          label: 'Disable',
          onPress: async () => {
            setBusy(true);
            try {
              await PermissionManager.openBatteryOptimizationSettings();
              await PermissionManager.markBatteryOptimizationConfirmed(true);
            } finally {
              setBusy(false);
              await refresh();
            }
          },
        },
    });
  }

  if (Platform.OS === 'ios') {
    items.push({
      id: 'health',
      label: 'HealthKit',
      description: 'Used for sleep, steps, heart rate, and activity backfill.',
      ok: status.healthKit.granted,
      required: false,
      action: status.healthKit.granted
        ? null
        : {
          label: 'Allow',
          onPress: async () => {
            await PermissionManager.requestHealthKitPermission();
            await refresh();
          },
        },
    });
  }

  const allRequiredOk = items.filter(i => i.required).every(i => i.ok);
  const allOk = items.every(i => i.ok);

  if (allOk) {
    return (
      <View style={[styles.card, styles.cardSuccess]}>
        <Icon name="shield-checkmark" size={20} color="#10B981" />
        <View style={{ flex: 1 }}>
          <Text style={styles.successTitle}>Background reliability ready</Text>
          <Text style={styles.successSub}>
            All permissions granted — snapshots should run continuously.
          </Text>
        </View>
        <TouchableOpacity onPress={refresh} style={styles.refreshBtn}>
          <Icon name="refresh" size={15} color="#10B981" />
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.cardTitle}>Background Reliability Setup</Text>
          <Text style={styles.cardSubtitle}>
            {allRequiredOk
              ? 'Optional improvements to make data collection more reliable.'
              : 'Complete these steps so snapshots run on schedule.'}
          </Text>
        </View>
      </View>

      {items.map(item => (
        <View key={item.id} style={styles.itemRow}>
          <Icon
            name={item.ok ? 'checkmark-circle' : item.required ? 'alert-circle' : 'ellipse-outline'}
            size={22}
            color={item.ok ? '#10B981' : item.required ? '#EF4444' : '#9CA3AF'}
          />
          <View style={{ flex: 1, marginLeft: 10 }}>
            <Text style={styles.itemLabel}>
              {item.label}
              {item.required && !item.ok && <Text style={styles.itemRequiredBadge}>  required</Text>}
            </Text>
            <Text style={styles.itemDescription}>{item.description}</Text>
          </View>
          {item.action && (
            <TouchableOpacity
              style={[
                styles.fixBtn,
                item.required && !item.ok ? styles.fixBtnRequired : styles.fixBtnOptional,
              ]}
              onPress={() => {
                if (busy) return;
                item.action?.onPress();
              }}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.fixBtnText,
                  item.required && !item.ok ? styles.fixBtnTextRequired : styles.fixBtnTextOptional,
                ]}
              >
                {item.action.label}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      ))}

      <TouchableOpacity onPress={refresh} style={styles.refreshFullBtn}>
        <Icon name="refresh" size={14} color="#6366F1" />
        <Text style={styles.refreshFullBtnText}>Re-check status</Text>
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
  cardSuccess: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#ECFDF5',
    borderColor: '#10B981',
    borderWidth: 1,
  },
  successTitle: { fontSize: 14, fontWeight: '700', color: '#065F46' },
  successSub: { fontSize: 12, color: '#047857', marginTop: 2 },
  refreshBtn: { padding: 6 },
  headerRow: { marginBottom: 10 },
  cardTitle: { fontSize: 17, fontWeight: '700', color: '#111827', marginBottom: 2 },
  cardSubtitle: { fontSize: 12, color: '#9CA3AF', lineHeight: 17 },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  itemLabel: { fontSize: 13, fontWeight: '700', color: '#111827' },
  itemRequiredBadge: { fontSize: 10, color: '#EF4444', fontWeight: '700' },
  itemDescription: { fontSize: 11, color: '#6B7280', marginTop: 2, lineHeight: 16 },
  fixBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    marginLeft: 10,
    alignSelf: 'center',
  },
  fixBtnRequired: { backgroundColor: '#EF4444' },
  fixBtnOptional: { backgroundColor: '#EEF2FF', borderWidth: 1, borderColor: '#C7D2FE' },
  fixBtnText: { fontSize: 12, fontWeight: '700' },
  fixBtnTextRequired: { color: '#FFF' },
  fixBtnTextOptional: { color: '#6366F1' },
  refreshFullBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    marginTop: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  refreshFullBtnText: { fontSize: 12, color: '#6366F1', fontWeight: '600' },
});

export default SetupChecklist;
