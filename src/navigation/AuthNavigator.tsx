import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuth } from '../contexts';
import { AuthStackParamList } from '../types/navigation';

// Import auth screens
import ModernWelcomeScreen from '../screens/auth/ModernWelcomeScreen';
import LoginScreen from '../screens/auth/LoginScreen';
import SignupScreen from '../screens/auth/SignupScreen';
import BirthdateScreen from '../screens/auth/BirthdateScreen';
import GenderScreen from '../screens/auth/GenderScreen';
import SignupStep1Screen from '../screens/auth/SignupStep1Screen';
import PhoneNumberScreen from '../screens/auth/PhoneNumberScreen';
import SignupStep2Screen from '../screens/auth/SignupStep2Screen';
import AddressScreen from '../screens/auth/AddressScreen';
import SignupStep3Screen from '../screens/auth/SignupStep3Screen';
import SignupStep4Screen from '../screens/auth/SignupStep4Screen';
import SignupStep5Screen from '../screens/auth/SignupStep5Screen';
import LifestyleQuestion1Screen from '../screens/auth/LifestyleQuestion1Screen';
import LifestyleQuestion2Screen from '../screens/auth/LifestyleQuestion2Screen';
import LifestyleQuestion3Screen from '../screens/auth/LifestyleQuestion3Screen';
import LifestyleQuestion4Screen from '../screens/auth/LifestyleQuestion4Screen';
import LifestyleQuestion5Screen from '../screens/auth/LifestyleQuestion5Screen';
import LifestyleQuestion6Screen from '../screens/auth/LifestyleQuestion6Screen';
import DailyRoutineScreen from '../screens/auth/DailyRoutineScreen';
import EatingHabitsScreen from '../screens/auth/EatingHabitsScreen';
import HappinessPocketScreen from '../screens/auth/HappinessPocketScreen';
import PersonalJoyScreen from '../screens/auth/PersonalJoyScreen';
import RelationshipSupportScreen from '../screens/auth/RelationshipSupportScreen';
import GoalsMotivationScreen from '../screens/auth/GoalsMotivationScreen';
import ForgotPasswordScreen from '../screens/auth/ForgotPasswordScreen';
import EmailVerificationScreen from '../screens/auth/EmailVerificationScreen';
import ResetPasswordScreen from '../screens/auth/ResetPasswordScreen';
import ResetPasswordCodeScreen from '../screens/auth/ResetPasswordCodeScreen';
import NewPasswordScreen from '../screens/auth/NewPasswordScreen';

const Stack = createNativeStackNavigator<AuthStackParamList>();

const AuthNavigator: React.FC = () => {
  const { user } = useAuth();

  // Determine initial route based on profile completion status
  const getInitialRouteName = () => {
    if (!user || !user.profileCompletionStep) return 'Login';

    // Map profile completion steps to screen names
    const stepToScreen: Record<string, any> = {
      'email-verification': 'EmailVerification',
      'birthdate': 'Birthdate',
      'gender': 'Gender',
      'academic-info': 'SignupStep1',
      'phone-number': 'PhoneNumber',
      'wellness-concerns': 'SignupStep2',
      'address': 'AddressScreen',
      'stress-level': 'SignupStep3',
      'lifestyle-assessment': 'LifestyleQuestion1',
      'daily-routine': 'DailyRoutine',
      'eating-habits': 'EatingHabits',
      'happiness-pocket': 'HappinessPocket',
      'personal-joy': 'PersonalJoy',
      'relationship-support': 'RelationshipSupport',
      'goals-motivation': 'GoalsMotivation',
      'completed': 'Login'
    };

    return stepToScreen[user.profileCompletionStep] || 'Login';
  };

  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
      }}
      initialRouteName={getInitialRouteName() as any}
    >
      <Stack.Screen name="Welcome" component={ModernWelcomeScreen} />
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="Signup" component={SignupScreen} />
      <Stack.Screen name="EmailVerification" component={EmailVerificationScreen} />
      <Stack.Screen name="Birthdate" component={BirthdateScreen} />
      <Stack.Screen name="Gender" component={GenderScreen} />
      <Stack.Screen name="SignupStep1" component={SignupStep1Screen} />
      <Stack.Screen name="PhoneNumber" component={PhoneNumberScreen} />
      <Stack.Screen name="SignupStep2" component={SignupStep2Screen} />
      <Stack.Screen name="AddressScreen" component={AddressScreen} />
      <Stack.Screen name="SignupStep3" component={SignupStep3Screen} />
      <Stack.Screen name="SignupStep4" component={SignupStep4Screen} />
      <Stack.Screen name="LifestyleQuestion1" component={LifestyleQuestion1Screen} />
      <Stack.Screen name="LifestyleQuestion2" component={LifestyleQuestion2Screen} />
      <Stack.Screen name="LifestyleQuestion3" component={LifestyleQuestion3Screen} />
      <Stack.Screen name="LifestyleQuestion4" component={LifestyleQuestion4Screen} />
      <Stack.Screen name="LifestyleQuestion5" component={LifestyleQuestion5Screen} />
      <Stack.Screen name="LifestyleQuestion6" component={LifestyleQuestion6Screen} />
      <Stack.Screen name="DailyRoutine" component={DailyRoutineScreen} />
      <Stack.Screen name="EatingHabits" component={EatingHabitsScreen} />
      <Stack.Screen name="HappinessPocket" component={HappinessPocketScreen} />
      <Stack.Screen name="PersonalJoy" component={PersonalJoyScreen} />
      <Stack.Screen name="RelationshipSupport" component={RelationshipSupportScreen} />
      <Stack.Screen name="GoalsMotivation" component={GoalsMotivationScreen} />
      <Stack.Screen name="SignupStep5" component={SignupStep5Screen} />
      <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
      <Stack.Screen name="ResetPassword" component={ResetPasswordScreen} />
      <Stack.Screen name="ResetPasswordCode" component={ResetPasswordCodeScreen} />
      <Stack.Screen name="NewPassword" component={NewPasswordScreen} />
    </Stack.Navigator>
  );
};

export default AuthNavigator;