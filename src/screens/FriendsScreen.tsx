/**
 * FriendsScreen
 * Manage friends and view friend codes
 */

import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  RefreshControl,
  Share,
  Clipboard,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Ionicons';
import rewardsService, { Friend } from '../services/rewardsService';
import { useRewards } from '../contexts/RewardsContext';
import { useAuth } from '../contexts/AuthContext';

const FriendsScreen: React.FC = () => {
  const { user } = useAuth();
  const { rewards, addFriend, removeFriend, refreshRewards } = useRewards();
  const [friends, setFriends] = useState<Friend[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [friendCode, setFriendCode] = useState('');
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    loadFriends();
  }, []);

  const loadFriends = async () => {
    setLoading(true);
    try {
      const friendsList = await rewardsService.getFriends();
      setFriends(friendsList);
    } catch (error) {
      console.error('Error loading friends:', error);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([loadFriends(), refreshRewards()]);
    setRefreshing(false);
  };

  const handleAddFriend = async () => {
    if (!friendCode.trim()) {
      Alert.alert('Error', 'Please enter a friend code');
      return;
    }

    setAdding(true);
    try {
      await addFriend(friendCode.trim().toUpperCase());
      setFriendCode('');
      await loadFriends();
      Alert.alert('Success', 'Friend added successfully!');
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to add friend');
    } finally {
      setAdding(false);
    }
  };

  const handleRemoveFriend = (friend: Friend) => {
    Alert.alert(
      'Remove Friend',
      `Are you sure you want to remove ${friend.name} from your friends?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            try {
              await removeFriend(friend.id);
              await loadFriends();
              Alert.alert('Success', 'Friend removed');
            } catch (error: any) {
              Alert.alert('Error', error.message || 'Failed to remove friend');
            }
          },
        },
      ]
    );
  };

  const handleCopyFriendCode = () => {
    if (user?.friendCode) {
      Clipboard.setString(user.friendCode);
      Alert.alert('Copied!', 'Your friend code has been copied to clipboard');
    }
  };

  const handleShareFriendCode = async () => {
    if (!user?.friendCode) return;

    try {
      await Share.share({
        message: `Add me on Trivana! My friend code is: ${user.friendCode}`,
      });
    } catch (error) {
      console.error('Error sharing friend code:', error);
    }
  };

  const renderFriendCard = (friend: Friend) => {
    return (
      <View key={friend.id} style={styles.friendCard}>
        <View style={styles.friendHeader}>
          {/* Avatar */}
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {friend.name.charAt(0).toUpperCase()}
            </Text>
          </View>

          {/* Friend Info */}
          <View style={styles.friendInfo}>
            <Text style={styles.friendName}>{friend.name}</Text>
            <Text style={styles.friendCode}>Code: {friend.friendCode}</Text>
            {friend.campus && (
              <Text style={styles.friendCampus}>📍 {friend.campus}</Text>
            )}
          </View>

          {/* Remove Button */}
          <TouchableOpacity
            style={styles.removeButton}
            onPress={() => handleRemoveFriend(friend)}
          >
            <Icon name="close-circle" size={24} color="#EF4444" />
          </TouchableOpacity>
        </View>

        {/* Stats */}
        <View style={styles.friendStats}>
          <View style={styles.friendStat}>
            <Icon name="trending-up" size={16} color="#6366F1" />
            <Text style={styles.friendStatText}>Level {friend.level}</Text>
          </View>
          <View style={styles.friendStat}>
            <Icon name="star" size={16} color="#F59E0B" />
            <Text style={styles.friendStatText}>{rewardsService.formatNumber(friend.xp)} XP</Text>
          </View>
          <View style={styles.friendStat}>
            <Icon name="flame" size={16} color="#EF4444" />
            <Text style={styles.friendStatText}>{friend.currentStreak} days</Text>
          </View>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <LinearGradient colors={['#EC4899', '#DB2777']} style={styles.header}>
        <Text style={styles.headerTitle}>Friends</Text>
        <Text style={styles.headerSubtitle}>Connect and compete!</Text>
      </LinearGradient>

      {/* Your Friend Code Card */}
      <View style={styles.codeSection}>
        <View style={styles.codeCard}>
          <Text style={styles.codeLabel}>Your Friend Code</Text>
          <View style={styles.codeDisplay}>
            <Text style={styles.codeText}>{user?.friendCode || 'Loading...'}</Text>
            <View style={styles.codeActions}>
              <TouchableOpacity style={styles.codeButton} onPress={handleCopyFriendCode}>
                <Icon name="copy-outline" size={20} color="#6366F1" />
              </TouchableOpacity>
              <TouchableOpacity style={styles.codeButton} onPress={handleShareFriendCode}>
                <Icon name="share-social-outline" size={20} color="#6366F1" />
              </TouchableOpacity>
            </View>
          </View>
          <Text style={styles.codeHint}>
            Share this code with friends so they can add you
          </Text>
        </View>
      </View>

      {/* Add Friend */}
      <View style={styles.addSection}>
        <Text style={styles.addTitle}>Add a Friend</Text>
        <View style={styles.addInputContainer}>
          <TextInput
            style={styles.addInput}
            placeholder="Enter friend code"
            placeholderTextColor="#9CA3AF"
            value={friendCode}
            onChangeText={setFriendCode}
            autoCapitalize="characters"
            maxLength={8}
          />
          <TouchableOpacity
            style={[styles.addButton, adding && styles.addButtonDisabled]}
            onPress={handleAddFriend}
            disabled={adding}
          >
            <LinearGradient
              colors={adding ? ['#9CA3AF', '#6B7280'] : ['#10B981', '#059669']}
              style={styles.addButtonGradient}
            >
              <Text style={styles.addButtonText}>
                {adding ? 'Adding...' : 'Add'}
              </Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </View>

      {/* Friends List */}
      <ScrollView
        style={styles.scrollView}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>
              Your Friends ({friends.length})
            </Text>
            {friends.length > 0 && (
              <TouchableOpacity
                onPress={() => {
                  // Navigate to friends leaderboard
                }}
              >
                <Text style={styles.viewLeaderboardText}>View Leaderboard</Text>
              </TouchableOpacity>
            )}
          </View>

          {friends.length > 0 ? (
            <View style={styles.friendsList}>
              {friends.map(renderFriendCard)}
            </View>
          ) : (
            <View style={styles.emptyContainer}>
              <Icon name="people-outline" size={64} color="#D1D5DB" />
              <Text style={styles.emptyText}>No friends yet</Text>
              <Text style={styles.emptySubtext}>
                Add friends to compete on the leaderboard!
              </Text>
            </View>
          )}
        </View>

        {/* Benefits Card */}
        <View style={styles.benefitsCard}>
          <Icon name="gift" size={24} color="#F59E0B" />
          <View style={styles.benefitsContent}>
            <Text style={styles.benefitsTitle}>Friend Benefits</Text>
            <Text style={styles.benefitsText}>
              • Compete on the Friends Leaderboard{'\n'}
              • Share progress and achievements{'\n'}
              • Motivate each other to stay consistent{'\n'}
              • Unlock social achievements
            </Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    paddingTop: 60,
    paddingBottom: 24,
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.9)',
  },
  codeSection: {
    paddingHorizontal: 16,
    marginTop: -20,
    marginBottom: 16,
  },
  codeCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  codeLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6B7280',
    marginBottom: 8,
  },
  codeDisplay: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  codeText: {
    fontSize: 32,
    fontWeight: '700',
    color: '#1F2937',
    letterSpacing: 4,
  },
  codeActions: {
    flexDirection: 'row',
  },
  codeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  codeHint: {
    fontSize: 12,
    color: '#9CA3AF',
  },
  addSection: {
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  addTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 12,
  },
  addInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  addInput: {
    flex: 1,
    height: 50,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 16,
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    borderWidth: 2,
    borderColor: '#E5E7EB',
    textTransform: 'uppercase',
    letterSpacing: 2,
  },
  addButton: {
    marginLeft: 12,
    borderRadius: 12,
    overflow: 'hidden',
  },
  addButtonDisabled: {
    opacity: 0.6,
  },
  addButtonGradient: {
    paddingHorizontal: 24,
    paddingVertical: 14,
  },
  addButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  scrollView: {
    flex: 1,
  },
  section: {
    paddingHorizontal: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1F2937',
  },
  viewLeaderboardText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#EC4899',
  },
  friendsList: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    overflow: 'hidden',
  },
  friendCard: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  friendHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  avatarText: {
    fontSize: 20,
    fontWeight: '700',
    color: '#6366F1',
  },
  friendInfo: {
    flex: 1,
  },
  friendName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 2,
  },
  friendCode: {
    fontSize: 12,
    color: '#9CA3AF',
    fontFamily: 'monospace',
    marginBottom: 2,
  },
  friendCampus: {
    fontSize: 12,
    color: '#6B7280',
  },
  removeButton: {
    padding: 4,
  },
  friendStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: '#F9FAFB',
    borderRadius: 8,
    paddingVertical: 8,
  },
  friendStat: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  friendStatText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#4B5563',
    marginLeft: 4,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#9CA3AF',
    marginTop: 16,
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#D1D5DB',
    textAlign: 'center',
    paddingHorizontal: 40,
  },
  benefitsCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFBEB',
    borderRadius: 12,
    padding: 16,
    marginHorizontal: 16,
    marginVertical: 16,
  },
  benefitsContent: {
    flex: 1,
    marginLeft: 12,
  },
  benefitsTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 6,
  },
  benefitsText: {
    fontSize: 12,
    color: '#6B7280',
    lineHeight: 18,
  },
});

export default FriendsScreen;
