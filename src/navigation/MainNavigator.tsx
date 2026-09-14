import React, { useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { useTheme, useAuth } from '../contexts';
import WellnessCardModal from '../components/WellnessCard/WellnessCardModal';
import { useMLFeatures } from '../contexts/UnifiedMLFeaturesContext';
import { useDataCollection } from '../contexts/DataCollectionContext';
import qwenModelService from '../services/qwenModelService';
import { MainTabParamList } from '../types/navigation';

// Import main screens (will create these next)
import MainDashboardScreen from '../screens/main/MainDashboardScreen';
import RAGChatScreen from '../screens/main/RAGChatScreen';
import TrackingMainScreen from '../screens/main/TrackingMainScreen';
import ProfileStackNavigator from './ProfileStackNavigator';
import JournalStackNavigator from './JournalStackNavigator';
import RewardsStackNavigator from './RewardsStackNavigator';
import MindfulnessStackNavigator from './MindfulnessStackNavigator';
import MLDataDashboardScreen from '../screens/MLDataDashboardScreen';
import GoalsStackNavigator from './GoalsStackNavigator';
import PHQ4AssessmentScreen from '../screens/main/PHQ4AssessmentScreen';

const Tab = createBottomTabNavigator<MainTabParamList>();
const Stack = createNativeStackNavigator();


// Dashboard Stack Navigator
const DashboardStackNavigator: React.FC = () => {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="DashboardMain" component={MainDashboardScreen} />
      <Stack.Screen name="ActivityTracking" component={TrackingMainScreen} />
      <Stack.Screen name="PHQ4Assessment" component={PHQ4AssessmentScreen} />
      <Stack.Screen name="MLDataDashboard" component={MLDataDashboardScreen} />
    </Stack.Navigator>
  );
};

// Removed Chat Stack Navigator - no longer needed


const MainNavigator: React.FC = () => {
  const { theme } = useTheme();
  const { user } = useAuth();
  const { initialize: initializeMLFeatures, isInitialized } = useMLFeatures();
  const { initialize: initializeDataCollection } = useDataCollection();
  const insets = useSafeAreaInsets();

  // Initialize data collection for authenticated users.
  //
  // Single canonical entrypoint for background collection lives inside
  // `DataCollectionContext.initialize()` -> `BackgroundCollectionOrchestrator.start()`.
  // Do NOT start ContinuousTrackingService or BackgroundCollection directly here
  // — the orchestrator owns those services and double-starting causes duplicate
  // sensor subscriptions / battery drain.
  //
  // We also intentionally do NOT stop the orchestrator on unmount: it must keep
  // running while the user is logged in even when this navigator re-mounts.
  useEffect(() => {
    let isMounted = true;

    const initializeAllSystems = async () => {
      try {
        if (user && user.id && !isInitialized && isMounted) {
          console.log('[MainNavigator] Initializing data collection...');

          // Legacy ML features context — kept for backward compatibility.
          await initializeMLFeatures(user.id, false);

          if (!isMounted) return;

          // Canonical data collection entrypoint. This:
          //   - initializes SQLite + Health Aggregator
          //   - starts BackgroundCollectionOrchestrator (foreground service +
          //     BackgroundFetch fallback + ContinuousTrackingService)
          //   - runs an immediate catchUp() to fill any gap since last open
          await initializeDataCollection(user.id);

          // Warm up the on-device model silently (download + init if needed)
          qwenModelService.ensureModelReady().catch(() => {});

          console.log('[MainNavigator] All systems initialized');
        }
      } catch (error) {
        console.error('[MainNavigator] Init error:', error);
      }
    };

    const timeoutId = setTimeout(initializeAllSystems, 2000);

    return () => {
      isMounted = false;
      clearTimeout(timeoutId);
    };
  }, [user, isInitialized, initializeMLFeatures, initializeDataCollection]);

  return (
    <View style={styles.root}>
    <Tab.Navigator
      initialRouteName="Dashboard" // Start with main dashboard
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarIcon: ({ focused, color, size }) => {
          let iconName: string;

          switch (route.name) {
            case 'Dashboard':
              iconName = focused ? 'home' : 'home-outline';
              break;
            case 'RAGChat':
              iconName = focused ? 'chatbubble' : 'chatbubble-outline';
              break;
            case 'Journal':
              iconName = focused ? 'journal' : 'journal-outline';
              break;
            case 'Mindfulness':
              iconName = focused ? 'flower' : 'flower-outline';
              break;
            case 'Rewards':
              iconName = focused ? 'trophy' : 'trophy-outline';
              break;
            case 'Profile':
              iconName = focused ? 'person' : 'person-outline';
              break;
            case 'Goals':
              iconName = focused ? 'flag' : 'flag-outline';
              break;
            default:
              iconName = 'help-outline';
          }

          return <Icon name={iconName} size={size} color={color} />;
        },
        tabBarActiveTintColor: theme.colors.primary[500],
        tabBarInactiveTintColor: theme.isDark
          ? theme.colors.dark.text.tertiary
          : theme.colors.light.text.tertiary,
        tabBarStyle: {
          backgroundColor: theme.isDark
            ? theme.colors.dark.surface
            : theme.colors.light.surface,
          borderTopColor: theme.isDark
            ? theme.colors.dark.border
            : theme.colors.light.border,
          paddingTop: theme.spacing.xs,
          paddingBottom: Math.max(theme.spacing.xs, insets.bottom),
          height: 65 + Math.max(0, insets.bottom - theme.spacing.xs),
          paddingLeft: insets.left,
          paddingRight: insets.right,
        },
        tabBarLabelStyle: {
          fontSize: theme.typography.fontSize.xs,
          fontFamily: theme.typography.fontFamily.medium,
          marginTop: 4,
        },
      })}
    >
      <Tab.Screen
        name="Dashboard"
        component={DashboardStackNavigator}
        options={{ tabBarLabel: 'Home' }}
      />
      <Tab.Screen
        name="RAGChat"
        component={RAGChatScreen}
        options={{ tabBarLabel: 'Vana', tabBarHideOnKeyboard: true }}
      />
      <Tab.Screen
        name="Journal"
        component={JournalStackNavigator}
        options={{ tabBarLabel: 'Journal' }}
      />
      <Tab.Screen
        name="Mindfulness"
        component={MindfulnessStackNavigator}
        options={{ tabBarLabel: 'Mindfulness' }}
      />
      <Tab.Screen
        name="Rewards"
        component={RewardsStackNavigator}
        options={{ tabBarLabel: 'Rewards' }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileStackNavigator}
        options={{ tabBarLabel: 'Profile' }}
      />
      <Tab.Screen
        name="Goals"
        component={GoalsStackNavigator}
        options={{ tabBarLabel: 'Goals' }}
      />
    </Tab.Navigator>
    <WellnessCardModal />
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
});

export default MainNavigator;