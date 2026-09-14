import React, { useEffect } from 'react';
import { View, Text, StyleSheet, StatusBar } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import LinearGradient from 'react-native-linear-gradient';
import { useTheme } from '../contexts';
import { RootStackParamList } from '../types/navigation';

type SplashScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, 'Splash'>;

const SimpleSplashScreen: React.FC = () => {
  const navigation = useNavigation<SplashScreenNavigationProp>();
  const { theme } = useTheme();
  
  useEffect(() => {
    const timer = setTimeout(() => {
      navigation.replace('Auth');
    }, 2000);
    
    return () => clearTimeout(timer);
  }, [navigation]);
  
  const gradientColors = theme.isDark
    ? [theme.colors.dark.background, theme.colors.primary[900], theme.colors.secondary[900]]
    : [theme.colors.light.background, theme.colors.primary[100], theme.colors.secondary[100]];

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
      
      <View style={styles.content}>
        <Text
          style={[
            styles.title,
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
            styles.subtitle,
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
            styles.tagline,
            {
              color: theme.isDark ? theme.colors.dark.text.secondary : theme.colors.light.text.secondary,
              fontFamily: theme.typography.fontFamily.regular,
              fontSize: theme.typography.fontSize.base,
            }
          ]}
        >
          Mental health support for college students
        </Text>
      </View>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    textAlign: 'center',
    marginBottom: 16,
    letterSpacing: -2,
  },
  subtitle: {
    textAlign: 'center',
    marginBottom: 8,
    letterSpacing: 0.5,
  },
  tagline: {
    textAlign: 'center',
    marginTop: 16,
  },
});

export default SimpleSplashScreen;