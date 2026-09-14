import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { RewardsStackParamList } from '../types/navigation';

// Import reward screens
import RewardsHomeScreen from '../screens/RewardsHomeScreen';
import LeaderboardScreen from '../screens/LeaderboardScreen';
import AchievementsScreen from '../screens/AchievementsScreen';
import QuestsScreen from '../screens/QuestsScreen';
import FriendsScreen from '../screens/FriendsScreen';
import ActivityHistoryScreen from '../screens/ActivityHistoryScreen';

const Stack = createNativeStackNavigator<RewardsStackParamList>();

const RewardsStackNavigator: React.FC = () => {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
      }}
    >
      <Stack.Screen name="RewardsHome" component={RewardsHomeScreen} />
      <Stack.Screen name="Leaderboard" component={LeaderboardScreen} />
      <Stack.Screen name="Achievements" component={AchievementsScreen} />
      <Stack.Screen name="Quests" component={QuestsScreen} />
      <Stack.Screen name="Friends" component={FriendsScreen} />
      <Stack.Screen name="ActivityHistory" component={ActivityHistoryScreen} />
    </Stack.Navigator>
  );
};

export default RewardsStackNavigator;
