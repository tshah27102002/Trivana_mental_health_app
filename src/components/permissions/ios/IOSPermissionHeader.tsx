import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, StatusBar } from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface IOSPermissionHeaderProps {
  onBack: () => void;
}

const IOS_COLORS = {
  primary: '#6366F1',
  background: '#FFFFFF',
  text: '#0F172A',
  textSecondary: '#64748B',
  border: '#E2E8F0',
};

const IOSPermissionHeader: React.FC<IOSPermissionHeaderProps> = ({ onBack }) => {
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity style={styles.backButton} onPress={onBack} activeOpacity={0.7}>
          <Icon name="arrow-back" size={24} color={IOS_COLORS.primary} />
        </TouchableOpacity>

        <View style={styles.titleContainer}>
          <Text style={styles.title}>Permissions</Text>
        </View>

        <View style={styles.placeholder} />
      </View>

      <View style={styles.descriptionContainer}>
        <View style={styles.iconBadge}>
          <Icon name="shield-checkmark" size={28} color={IOS_COLORS.primary} />
        </View>
        <Text style={styles.subtitle}>Manage your data and privacy settings</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: IOS_COLORS.background,
    borderBottomWidth: 1,
    borderBottomColor: IOS_COLORS.border,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  titleContainer: {
    flex: 1,
    alignItems: 'center',
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: IOS_COLORS.text,
    fontFamily: 'System',
    letterSpacing: -0.3,
  },
  placeholder: {
    width: 44,
  },
  descriptionContainer: {
    alignItems: 'center',
    paddingVertical: 20,
    paddingHorizontal: 20,
  },
  iconBadge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#EDE9FE',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  subtitle: {
    fontSize: 15,
    color: IOS_COLORS.textSecondary,
    textAlign: 'center',
    fontWeight: '500',
    fontFamily: 'System',
    letterSpacing: -0.1,
  },
});

export default IOSPermissionHeader;
