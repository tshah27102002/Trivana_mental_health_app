import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  StatusBar,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { useAuth } from '../../contexts';
import { SafeScreen } from '../../components/common';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Ionicons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { userAPI } from '../../services/api';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface MenuItem {
  id: string;
  title: string;
  subtitle?: string;
  icon: string;
  onPress: () => void;
  color?: string;
}

const ProfileScreen: React.FC = () => {
  const { user: authUser, logout, setUser } = useAuth();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(false);
  const [fullUserData, setFullUserData] = useState<any>(null);

  // iOS Design Colors
  const IOS_COLORS = {
    primary: '#6366F1',
    secondary: '#8B5CF6',
    background: '#F8FAFC',
    surface: '#FFFFFF',
    text: '#0F172A',
    textSecondary: '#475569',
    textMuted: '#94A3B8',
    border: '#E2E8F0',
  };

  const handleLogout = () => {
    Alert.alert(
      'Log Out',
      'Are you sure you want to log out?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Log Out',
          style: 'destructive',
          onPress: async () => {
            try {
              await logout();
            } catch (error) {
              console.warn('Logout error:', error);
              Alert.alert('Error', 'Failed to logout. Please try again.');
            }
          }
        }
      ]
    );
  };

  const loadUserProfile = async () => {
    try {
      setLoading(true);
      const response = await userAPI.getProfile();
      if (response.success && response.data?.user) {
        setFullUserData(response.data.user);
        // Update auth context with complete user data
        setUser({
          ...authUser,
          ...response.data.user
        });
      }
    } catch (error) {
      console.error('Failed to load profile:', error);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    React.useCallback(() => {
      loadUserProfile();
    }, [])
  );

  const handleEditProfile = () => {
    navigation.navigate('EditProfile' as never);
  };

  const menuItems: MenuItem[] = [
    {
      id: 'edit-profile',
      title: 'Edit Profile',
      subtitle: 'Update your personal information',
      icon: 'person-outline',
      onPress: handleEditProfile
    },
    {
      id: 'address',
      title: 'Address',
      subtitle: 'Update your home address',
      icon: 'location-outline',
      onPress: () => navigation.navigate('EditAddress' as never)
    },
    {
      id: 'wellness-goals',
      title: 'Wellness Goals',
      subtitle: 'Set and track your goals',
      icon: 'flag-outline',
      onPress: () => Alert.alert('Coming Soon', 'This feature will be available soon.')
    },
    {
      id: 'notifications',
      title: 'Notifications',
      subtitle: 'Customize your alerts',
      icon: 'notifications-outline',
      onPress: () => Alert.alert('Coming Soon', 'This feature will be available soon.')
    },
    {
      id: 'privacy',
      title: 'Privacy & Data',
      subtitle: 'Control your data sharing',
      icon: 'shield-checkmark-outline',
      onPress: () => Alert.alert('Coming Soon', 'This feature will be available soon.')
    },
    {
      id: 'permissions',
      title: 'App Permissions',
      subtitle: 'Manage data collection settings',
      icon: 'lock-closed-outline',
      onPress: () => navigation.navigate('PermissionSettings' as never)
    },
    {
      id: 'help',
      title: 'Help Center',
      subtitle: 'FAQs and support',
      icon: 'help-circle-outline',
      onPress: () => Alert.alert('Coming Soon', 'This feature will be available soon.')
    }
  ];

  const renderMenuItem = (item: MenuItem) => (
    <TouchableOpacity
      key={item.id}
      style={styles.menuItem}
      onPress={item.onPress}
      activeOpacity={0.7}
    >
      <View style={styles.menuItemLeft}>
        <View style={styles.menuIcon}>
          <Icon name={item.icon} size={24} color="rgba(255, 255, 255, 0.9)" />
        </View>
        <View style={styles.menuText}>
          <Text style={styles.menuTitle}>{item.title}</Text>
          {item.subtitle && (
            <Text style={styles.menuSubtitle}>{item.subtitle}</Text>
          )}
        </View>
      </View>
      <Icon name="chevron-forward" size={20} color="rgba(255, 255, 255, 0.6)" />
    </TouchableOpacity>
  );

  // iOS Menu Item Renderer
  const renderIOSMenuItem = (item: MenuItem) => (
    <TouchableOpacity
      key={item.id}
      style={iosStyles.menuItem}
      onPress={item.onPress}
      activeOpacity={0.7}
    >
      <View style={iosStyles.menuItemLeft}>
        <View style={[iosStyles.menuIcon, { backgroundColor: `${IOS_COLORS.primary}15` }]}>
          <Icon name={item.icon} size={22} color={IOS_COLORS.primary} />
        </View>
        <View style={iosStyles.menuText}>
          <Text style={iosStyles.menuTitle}>{item.title}</Text>
          {item.subtitle && (
            <Text style={iosStyles.menuSubtitle}>{item.subtitle}</Text>
          )}
        </View>
      </View>
      <Icon name="chevron-forward" size={18} color={IOS_COLORS.textMuted} />
    </TouchableOpacity>
  );

  // ===== iOS RENDER =====
  if (Platform.OS === 'ios') {
    return (
      <View style={iosStyles.container}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

        {/* iOS Header */}
        <View style={[iosStyles.header, { paddingTop: insets.top + 8 }]}>
          <Text style={iosStyles.headerTitle}>Profile</Text>
          <TouchableOpacity
            style={iosStyles.logoutButton}
            onPress={handleLogout}
            activeOpacity={0.7}
          >
            <Icon name="log-out-outline" size={22} color={IOS_COLORS.primary} />
          </TouchableOpacity>
        </View>

        <ScrollView
          style={iosStyles.scrollContent}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
        >
          {/* iOS Profile Card */}
          <View style={iosStyles.profileCard}>
            <View style={iosStyles.avatarContainer}>
              <View style={iosStyles.avatar}>
                <Icon name="person" size={36} color={IOS_COLORS.primary} />
              </View>
            </View>
            <Text style={iosStyles.userName}>
              {authUser ? `${authUser.firstName} ${authUser.lastName}` : 'User'}
            </Text>
            <Text style={iosStyles.userEmail}>
              {authUser?.email || 'user@example.com'}
            </Text>
            {authUser?.phoneNumber && (
              <Text style={iosStyles.userPhone}>{authUser.phoneNumber}</Text>
            )}
            {authUser?.address?.city && authUser?.address?.state && (
              <Text style={iosStyles.userLocation}>
                📍 {authUser.address.city}, {authUser.address.state}
              </Text>
            )}
            <TouchableOpacity
              style={iosStyles.editProfileButton}
              onPress={handleEditProfile}
              activeOpacity={0.7}
            >
              <Icon name="pencil" size={16} color="#FFFFFF" />
              <Text style={iosStyles.editButtonText}>Edit Profile</Text>
            </TouchableOpacity>
          </View>

          {/* iOS Menu Section */}
          <View style={iosStyles.menuSection}>
            <Text style={iosStyles.sectionTitle}>Settings</Text>
            <View style={iosStyles.menuCard}>
              {menuItems.map((item, index) => (
                <View key={item.id}>
                  {renderIOSMenuItem(item)}
                  {index < menuItems.length - 1 && <View style={iosStyles.menuDivider} />}
                </View>
              ))}
            </View>
          </View>

          {/* App Version */}
          <View style={iosStyles.versionSection}>
            <Text style={iosStyles.versionText}>Trivana v1.0.0</Text>
            <Text style={iosStyles.versionSubtext}>Made with 💜 for your wellness</Text>
          </View>
        </ScrollView>
      </View>
    );
  }

  // ===== ANDROID RENDER =====
  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />

      {/* Background Gradient */}
      <LinearGradient
        colors={['#6366F1', '#8B5CF6', '#EC4899']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      <SafeScreen backgroundColor="transparent" statusBarStyle="light-content">
        {/* Fixed Header */}
        <View style={styles.fixedHeader}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.headerTitle}>Profile</Text>
            <TouchableOpacity
              style={styles.logoutButton}
              onPress={handleLogout}
              activeOpacity={0.7}
            >
              <Icon name="log-out-outline" size={24} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          {/* Profile Card - Fixed */}
          <View style={styles.profileSection}>
            <View style={styles.profileCard}>
              <LinearGradient
                colors={['rgba(255, 255, 255, 0.15)', 'rgba(255, 255, 255, 0.05)']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.profileGradient}
              >
                <View style={styles.avatarContainer}>
                  <View style={styles.avatar}>
                    <Icon name="person" size={40} color="#6366F1" />
                  </View>
                </View>
                <Text style={styles.userName}>
                  {authUser ? `${authUser.firstName} ${authUser.lastName}` : 'User'}
                </Text>
                <Text style={styles.userEmail}>
                  {authUser?.email || 'user@example.com'}
                </Text>
                {authUser?.phoneNumber && (
                  <Text style={styles.userPhone}>
                    {authUser.phoneNumber}
                  </Text>
                )}
                {authUser?.address?.city && authUser?.address?.state && (
                  <Text style={styles.userLocation}>
                    📍 {authUser.address.city}, {authUser.address.state}
                  </Text>
                )}
                <Text style={styles.joinedDate}>
                  Member since {authUser?.lastLogin ? new Date(authUser.lastLogin).toLocaleDateString() : 'Recently'}
                </Text>

                <TouchableOpacity
                  style={styles.editProfileButton}
                  onPress={handleEditProfile}
                  activeOpacity={0.7}
                >
                  <LinearGradient
                    colors={['rgba(255, 255, 255, 0.2)', 'rgba(255, 255, 255, 0.1)']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.editButtonGradient}
                  >
                    <Icon name="pencil" size={16} color="rgba(255, 255, 255, 0.9)" />
                    <Text style={styles.editButtonText}>Edit Profile</Text>
                  </LinearGradient>
                </TouchableOpacity>
              </LinearGradient>
            </View>
          </View>
        </View>

        {/* Scrollable Content */}
        <ScrollView
          style={styles.scrollableContent}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >

          {/* Menu Section */}
          <View style={styles.menuSection}>
            <Text style={styles.sectionTitle}>Settings</Text>
            <View style={styles.menuCard}>
              <LinearGradient
                colors={['rgba(255, 255, 255, 0.1)', 'rgba(255, 255, 255, 0.05)']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.menuGradient}
              >
                {menuItems.map((item, index) => (
                  <View key={item.id}>
                    {renderMenuItem(item)}
                    {index < menuItems.length - 1 && <View style={styles.menuDivider} />}
                  </View>
                ))}
              </LinearGradient>
            </View>
          </View>

          {/* App Version */}
          <View style={styles.versionSection}>
            <Text style={styles.versionText}>Trivana v1.0.0</Text>
            <Text style={styles.versionSubtext}>Made with 💜 for your wellness</Text>
          </View>
        </ScrollView>
      </SafeScreen>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  fixedHeader: {
    // Fixed header that doesn't scroll
  },
  scrollableContent: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 100,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 16,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#FFFFFF',
    fontFamily: 'System',
  },
  logoutButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  profileSection: {
    paddingHorizontal: 24,
    paddingBottom: 16,
  },
  profileCard: {
    borderRadius: 24,
    overflow: 'hidden',
  },
  profileGradient: {
    paddingVertical: 32,
    paddingHorizontal: 24,
    alignItems: 'center',
  },
  avatarContainer: {
    marginBottom: 16,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: 'rgba(0, 0, 0, 0.1)',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  userName: {
    fontSize: 24,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 4,
    fontFamily: 'System',
    textAlign: 'center',
  },
  userEmail: {
    fontSize: 16,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.8)',
    marginBottom: 4,
    fontFamily: 'System',
    textAlign: 'center',
  },
  userPhone: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.7)',
    fontWeight: '500',
    marginBottom: 4,
    fontFamily: 'System',
    textAlign: 'center',
  },
  userLocation: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.7)',
    fontWeight: '500',
    marginBottom: 8,
    fontFamily: 'System',
    textAlign: 'center',
  },
  joinedDate: {
    fontSize: 14,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.7)',
    fontFamily: 'System',
    marginBottom: 20,
    textAlign: 'center',
  },
  editProfileButton: {
    borderRadius: 20,
    overflow: 'hidden',
  },
  editButtonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  editButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.9)',
    marginLeft: 8,
    fontFamily: 'System',
  },
  menuSection: {
    paddingHorizontal: 24,
    marginBottom: 32,
    marginTop: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 16,
    fontFamily: 'System',
  },
  menuCard: {
    borderRadius: 16,
    overflow: 'hidden',
  },
  menuGradient: {
    padding: 4,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
    paddingHorizontal: 16,
  },
  menuItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  menuIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  menuText: {
    flex: 1,
  },
  menuTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 2,
    fontFamily: 'System',
  },
  menuSubtitle: {
    fontSize: 14,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.7)',
    fontFamily: 'System',
  },
  menuDivider: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    marginLeft: 72,
  },
  versionSection: {
    alignItems: 'center',
    paddingVertical: 24,
    paddingHorizontal: 24,
  },
  versionText: {
    fontSize: 14,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.6)',
    marginBottom: 4,
    fontFamily: 'System',
  },
  versionSubtext: {
    fontSize: 12,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.5)',
    fontFamily: 'System',
  },
});

// ===== iOS STYLES =====
const iosStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingBottom: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: '#0F172A',
    fontFamily: 'System',
  },
  logoutButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    flex: 1,
  },
  profileCard: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 20,
    marginTop: 20,
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },
  avatarContainer: {
    marginBottom: 16,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#EDE9FE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  userName: {
    fontSize: 22,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 4,
    fontFamily: 'System',
    textAlign: 'center',
  },
  userEmail: {
    fontSize: 15,
    fontWeight: '500',
    color: '#64748B',
    marginBottom: 4,
    fontFamily: 'System',
    textAlign: 'center',
  },
  userPhone: {
    fontSize: 14,
    color: '#64748B',
    fontWeight: '500',
    marginBottom: 4,
    fontFamily: 'System',
    textAlign: 'center',
  },
  userLocation: {
    fontSize: 14,
    color: '#64748B',
    fontWeight: '500',
    marginBottom: 16,
    fontFamily: 'System',
    textAlign: 'center',
  },
  editProfileButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#6366F1',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  editButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
    marginLeft: 8,
    fontFamily: 'System',
  },
  menuSection: {
    paddingHorizontal: 20,
    marginTop: 24,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#0F172A',
    marginBottom: 12,
    fontFamily: 'System',
  },
  menuCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  menuItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  menuIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  menuText: {
    flex: 1,
  },
  menuTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#0F172A',
    marginBottom: 2,
    fontFamily: 'System',
  },
  menuSubtitle: {
    fontSize: 13,
    fontWeight: '400',
    color: '#64748B',
    fontFamily: 'System',
  },
  menuDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginLeft: 70,
  },
  versionSection: {
    alignItems: 'center',
    paddingVertical: 32,
    paddingHorizontal: 20,
  },
  versionText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#94A3B8',
    marginBottom: 4,
    fontFamily: 'System',
  },
  versionSubtext: {
    fontSize: 12,
    fontWeight: '400',
    color: '#CBD5E1',
    fontFamily: 'System',
  },
});

export default ProfileScreen;