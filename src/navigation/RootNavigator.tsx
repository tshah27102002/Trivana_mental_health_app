/* eslint-disable @typescript-eslint/no-unused-vars */
import React from 'react';
import { NavigationContainer, DefaultTheme, DarkTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme, useAuth } from '../contexts';
import { RootStackParamList } from '../types/navigation';
import { LoadingScreen } from '../components/common';

// Import screens
import AnimatedSplashScreen from '../screens/AnimatedSplashScreen';
import AuthNavigator from './AuthNavigator';
import MainNavigator from './MainNavigator';
import BreathingExerciseScreen from '../screens/main/BreathingExerciseScreen';
import PermissionSetupScreen from '../screens/auth/PermissionSetupScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();

const RootNavigator: React.FC = () => {
  const { theme } = useTheme();
  const { isAuthenticated, isLoading, user } = useAuth();
  const [showPermissionModal, setShowPermissionModal] = React.useState(false);

  const navigationTheme = {
    ...(theme.isDark ? DarkTheme : DefaultTheme),
    colors: {
      ...(theme.isDark ? DarkTheme.colors : DefaultTheme.colors),
      primary: theme.colors.primary[500],
      background: theme.isDark ? theme.colors.dark.background : theme.colors.light.background,
      card: theme.isDark ? theme.colors.dark.surface : theme.colors.light.surface,
      text: theme.isDark ? theme.colors.dark.text.primary : theme.colors.light.text.primary,
      border: theme.isDark ? theme.colors.dark.border : theme.colors.light.border,
      notification: theme.colors.primary[500],
    },
  };

  // Check if we should show permission modal on first access after signup
  React.useEffect(() => {
    const checkFirstTimePermissions = async () => {
      if (isAuthenticated && user && user.profileCompletionStep === 'completed') {
        try {
          const seen = await AsyncStorage.getItem('@trivana_permission_prompt_seen');
          if (!seen) {
            // First time after signup - show permission modal once
            console.log('🔍 First time access - showing permission setup modal');
            setShowPermissionModal(true);
          }
        } catch (error) {
          console.error('❌ Error checking permission prompt status:', error);
        }
      }
    };

    checkFirstTimePermissions();
  }, [isAuthenticated, user]);

  const handlePermissionDismiss = async () => {
    try {
      await AsyncStorage.setItem('@trivana_permission_prompt_seen', 'true');
      setShowPermissionModal(false);
      console.log('✅ Permission modal dismissed - user can now access main app');
    } catch (error) {
      console.error('❌ Error saving permission prompt status:', error);
      setShowPermissionModal(false);
    }
  };

  // Show loading screen while checking authentication
  if (isLoading) {
    return (
      <LoadingScreen
        title="Welcome back to Trivana"
        subtitle="Getting your wellness journey ready..."
        duration={2000}
      />
    );
  }

  // Determine if user needs to complete onboarding
  const needsProfileCompletion = isAuthenticated && user && user.profileCompletionStep && user.profileCompletionStep !== 'completed';

  return (
    <NavigationContainer theme={navigationTheme}>
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          animation: 'slide_from_right',
        }}
      >
        {!isAuthenticated ? (
          <Stack.Screen name="Auth" component={AuthNavigator} />
        ) : needsProfileCompletion ? (
          // User is logged in but needs to complete profile
          <Stack.Screen
            name="Auth"
            component={AuthNavigator}
            initialParams={{ resumeOnboarding: true, profileStep: user?.profileCompletionStep }}
          />
        ) : (
          // User is logged in and profile complete - always show main app
          <>
            <Stack.Screen name="Main" component={MainNavigator} />
            <Stack.Screen
              name="BreathingExercise"
              component={BreathingExerciseScreen}
              options={{
                presentation: 'modal',
                animation: 'slide_from_bottom',
                gestureEnabled: true,
                gestureDirection: 'vertical',
              }}
            />
            {/* Show permission setup as dismissible modal on first access */}
            {showPermissionModal && (
              <Stack.Screen
                name="PermissionSetup"
                component={PermissionSetupScreen}
                options={{
                  presentation: 'modal',
                  gestureEnabled: true,
                  headerShown: false,
                }}
                initialParams={{
                  onDismiss: handlePermissionDismiss,
                  onComplete: handlePermissionDismiss,
                }}
              />
            )}
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
};

export default RootNavigator;