import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { GoalsStackParamList } from '../types/navigation';

import GoalsHomeScreen from '../screens/main/goals/GoalsHomeScreen';
import GoalSetupScreen from '../screens/main/goals/GoalSetupScreen';
import GoalDetailScreen from '../screens/main/goals/GoalDetailScreen';
import GoalAnalyticsScreen from '../screens/main/goals/GoalAnalyticsScreen';

const Stack = createNativeStackNavigator<GoalsStackParamList>();

const GoalsStackNavigator: React.FC = () => {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
      }}
    >
      <Stack.Screen name="GoalsHome" component={GoalsHomeScreen} />
      <Stack.Screen name="GoalSetup" component={GoalSetupScreen} />
      <Stack.Screen name="GoalDetail" component={GoalDetailScreen} />
      <Stack.Screen name="GoalAnalytics" component={GoalAnalyticsScreen} />
    </Stack.Navigator>
  );
};

export default GoalsStackNavigator;
