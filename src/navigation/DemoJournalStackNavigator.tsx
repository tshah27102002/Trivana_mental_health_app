import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { DemoJournalStackParamList } from '../types/navigation';

// Import demo journal screens
import DemoJournalListScreen from '../screens/demo/DemoJournalListScreen';
import DemoJournalSwipeScreen from '../screens/demo/DemoJournalSwipeScreen';
import DemoJournalAnalyticsScreen from '../screens/demo/DemoJournalAnalyticsScreen';
import DemoNewEntryJournalScreen from '../screens/demo/DemoNewEntryJournalScreen';
import DemoGratitudeJournalScreen from '../screens/demo/DemoGratitudeJournalScreen';
import DemoAdvancedJournalScreen from '../screens/demo/DemoAdvancedJournalScreen';
import DemoJournalReadScreen from '../screens/demo/DemoJournalReadScreen';
import DemoFavoritesJournalScreen from '../screens/demo/DemoFavoritesJournalScreen';

const Stack = createNativeStackNavigator<DemoJournalStackParamList>();

const DemoJournalStackNavigator: React.FC = () => {
  return (
    <Stack.Navigator 
      initialRouteName="DemoJournalList"
      screenOptions={{ 
        headerShown: false,
        gestureEnabled: true,
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen 
        name="DemoJournalList" 
        component={DemoJournalListScreen}
        options={{
          gestureDirection: 'horizontal',
        }}
      />
      <Stack.Screen 
        name="DemoJournalSwipe" 
        component={DemoJournalSwipeScreen}
        options={{
          gestureDirection: 'horizontal',
          animation: 'slide_from_bottom',
        }}
      />
      <Stack.Screen 
        name="DemoNewEntryJournal" 
        component={DemoNewEntryJournalScreen}
        options={{
          gestureDirection: 'horizontal',
          animation: 'slide_from_right',
          presentation: 'modal',
        }}
      />
      <Stack.Screen 
        name="DemoGratitudeJournal" 
        component={DemoGratitudeJournalScreen}
        options={{
          gestureDirection: 'horizontal',
          animation: 'slide_from_right',
          presentation: 'modal',
        }}
      />
      <Stack.Screen 
        name="DemoAdvancedJournal" 
        component={DemoAdvancedJournalScreen}
        options={{
          gestureDirection: 'horizontal',
          animation: 'slide_from_right',
          presentation: 'modal',
        }}
      />
      <Stack.Screen 
        name="DemoJournalRead" 
        component={DemoJournalReadScreen}
        options={{
          gestureDirection: 'horizontal',
          animation: 'slide_from_right',
        }}
      />
      <Stack.Screen 
        name="DemoFavoritesJournal" 
        component={DemoFavoritesJournalScreen}
        options={{
          gestureDirection: 'horizontal',
          animation: 'slide_from_right',
        }}
      />
      <Stack.Screen 
        name="DemoJournalAnalytics" 
        component={DemoJournalAnalyticsScreen}
        options={{
          gestureDirection: 'horizontal',
          animation: 'slide_from_bottom',
        }}
      />
    </Stack.Navigator>
  );
};

export default DemoJournalStackNavigator;