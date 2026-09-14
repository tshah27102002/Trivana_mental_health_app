import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { JournalStackParamList } from '../types/navigation';

// Import modern journal screens
import ModernJournalListScreen from '../screens/main/ModernJournalListScreen';
import ModernJournalSwipeScreen from '../screens/main/ModernJournalSwipeScreen';
import JournalAnalyticsScreen from '../screens/main/JournalAnalyticsScreen';

// Import new journal types
import NewEntryJournalScreen from '../screens/main/NewEntryJournalScreen';
import GratitudeJournalScreen from '../screens/main/GratitudeJournalScreen';
import AdvancedJournalScreen from '../screens/main/AdvancedJournalScreen';
import JournalReadScreen from '../screens/main/JournalReadScreen';
import FavoritesJournalScreen from '../screens/main/FavoritesJournalScreen';
import TestJournalScreen from '../screens/main/TestJournalScreen';

// Import therapeutic journaling screens
import TherapeuticJournalScreen from '../screens/main/TherapeuticJournalScreen';
import TherapeuticJournalAnalyticsScreen from '../screens/main/TherapeuticJournalAnalyticsScreen';
import TherapyHistoryScreen from '../screens/main/TherapyHistoryScreen';

const Stack = createNativeStackNavigator<JournalStackParamList>();

const JournalStackNavigator: React.FC = () => {
  return (
    <Stack.Navigator 
      initialRouteName="JournalList"
      screenOptions={{ 
        headerShown: false,
        gestureEnabled: true,
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen 
        name="JournalList" 
        component={ModernJournalListScreen}
        options={{
          gestureDirection: 'horizontal',
        }}
      />
      <Stack.Screen 
        name="JournalSwipe" 
        component={ModernJournalSwipeScreen}
        options={{
          gestureDirection: 'horizontal',
          animation: 'slide_from_bottom',
        }}
      />
      <Stack.Screen 
        name="NewEntryJournal" 
        component={NewEntryJournalScreen}
        options={{
          gestureDirection: 'horizontal',
          animation: 'slide_from_right',
          presentation: 'modal',
        }}
      />
      <Stack.Screen 
        name="GratitudeJournal" 
        component={GratitudeJournalScreen}
        options={{
          gestureDirection: 'horizontal',
          animation: 'slide_from_right',
          presentation: 'modal',
        }}
      />
      <Stack.Screen 
        name="AdvancedJournal" 
        component={AdvancedJournalScreen}
        options={{
          gestureDirection: 'horizontal',
          animation: 'slide_from_right',
          presentation: 'modal',
        }}
      />
      <Stack.Screen 
        name="JournalRead" 
        component={JournalReadScreen}
        options={{
          gestureDirection: 'horizontal',
          animation: 'slide_from_right',
        }}
      />
      <Stack.Screen 
        name="FavoritesJournal" 
        component={FavoritesJournalScreen}
        options={{
          gestureDirection: 'horizontal',
          animation: 'slide_from_right',
        }}
      />
      <Stack.Screen 
        name="JournalAnalytics" 
        component={JournalAnalyticsScreen}
        options={{
          gestureDirection: 'horizontal',
          animation: 'slide_from_bottom',
        }}
      />
      <Stack.Screen 
        name="TestJournal" 
        component={TestJournalScreen}
        options={{
          gestureDirection: 'horizontal',
          animation: 'slide_from_right',
          presentation: 'modal',
        }}
      />
      <Stack.Screen 
        name="TherapeuticJournal" 
        component={TherapeuticJournalScreen}
        options={{
          gestureDirection: 'horizontal',
          animation: 'slide_from_right',
          presentation: 'modal',
        }}
      />
      <Stack.Screen 
        name="TherapeuticJournalAnalytics" 
        component={TherapeuticJournalAnalyticsScreen}
        options={{
          gestureDirection: 'horizontal',
          animation: 'slide_from_bottom',
        }}
      />
      <Stack.Screen 
        name="TherapyHistory" 
        component={TherapyHistoryScreen}
        options={{
          gestureDirection: 'horizontal',
          animation: 'slide_from_right',
        }}
      />
    </Stack.Navigator>
  );
};

export default JournalStackNavigator;