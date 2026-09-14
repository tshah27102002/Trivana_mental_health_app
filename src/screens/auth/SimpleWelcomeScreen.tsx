import React from 'react';
import { View, Text, StyleSheet, SafeAreaView, StatusBar } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import LinearGradient from 'react-native-linear-gradient';
import { useTheme } from '../../contexts';
import { Button } from '../../components/common';
import { AuthStackParamList } from '../../types/navigation';

type WelcomeScreenNavigationProp = NativeStackNavigationProp<AuthStackParamList, 'Welcome'>;

const SimpleWelcomeScreen: React.FC = () => {
  const navigation = useNavigation<WelcomeScreenNavigationProp>();
  const { theme } = useTheme();
  
  const gradientColors = theme.isDark
    ? [theme.colors.dark.background, theme.colors.primary[900], theme.colors.secondary[900]]
    : [theme.colors.light.background, theme.colors.primary[50], theme.colors.secondary[50]];

  const handleGetStarted = () => {
    navigation.navigate('Signup');
  };
  
  const handleSignIn = () => {
    navigation.navigate('Login');
  };

  return (
    <LinearGradient
      colors={gradientColors}
      style={styles.container}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
    >
      <StatusBar
        barStyle={theme.isDark ? 'light-content' : 'dark-content'}
        backgroundColor="transparent"
        translucent
      />
      
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.content}>
          <View style={styles.header}>
            <Text
              style={[
                styles.welcomeText,
                {
                  color: theme.isDark ? theme.colors.dark.text.secondary : theme.colors.light.text.secondary,
                  fontFamily: theme.typography.fontFamily.regular,
                  fontSize: theme.typography.fontSize.lg,
                }
              ]}
            >
              Welcome to
            </Text>
            
            <Text
              style={[
                styles.appName,
                {
                  color: theme.isDark ? theme.colors.dark.text.primary : theme.colors.light.text.primary,
                  fontFamily: theme.typography.fontFamily.bold,
                  fontSize: theme.typography.fontSize['5xl'],
                }
              ]}
            >
              Trivana
            </Text>
            
            <Text
              style={[
                styles.tagline,
                {
                  color: theme.colors.primary[500],
                  fontFamily: theme.typography.fontFamily.semibold,
                  fontSize: theme.typography.fontSize.lg,
                }
              ]}
            >
              Your wellness companion
            </Text>
            
            <Text
              style={[
                styles.description,
                {
                  color: theme.isDark ? theme.colors.dark.text.secondary : theme.colors.light.text.secondary,
                  fontFamily: theme.typography.fontFamily.regular,
                  fontSize: theme.typography.fontSize.base,
                }
              ]}
            >
              Mental health support designed specifically for college students
            </Text>
          </View>
          
          <View style={styles.buttons}>
            <Button
              title="Get Started"
              onPress={handleGetStarted}
              size="large"
              style={styles.primaryButton}
            />
            
            <Button
              title="I already have an account"
              onPress={handleSignIn}
              variant="ghost"
              size="medium"
              style={styles.secondaryButton}
            />
          </View>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
    justifyContent: 'space-between',
    paddingTop: 60,
    paddingBottom: 40,
  },
  header: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
  },
  welcomeText: {
    marginBottom: 8,
  },
  appName: {
    marginBottom: 16,
    letterSpacing: -2,
  },
  tagline: {
    letterSpacing: 0.5,
    marginBottom: 24,
  },
  description: {
    textAlign: 'center',
    lineHeight: 24,
    paddingHorizontal: 20,
  },
  buttons: {
    gap: 12,
  },
  primaryButton: {
    marginBottom: 8,
  },
  secondaryButton: {
    marginTop: 4,
  },
});

export default SimpleWelcomeScreen;