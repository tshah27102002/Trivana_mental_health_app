/* eslint-disable react-native/no-inline-styles */
import React from 'react';
import { View, Text } from 'react-native';
import { useTheme } from '../../contexts';

const SignupStep4Screen: React.FC = () => {
  const { theme } = useTheme();
  
  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.isDark ? theme.colors.dark.background : theme.colors.light.background }}>
      <Text style={{ color: theme.isDark ? theme.colors.dark.text.primary : theme.colors.light.text.primary }}>
        Signup Step 4 - Coming Soon
      </Text>
    </View>
  );
};

export default SignupStep4Screen;