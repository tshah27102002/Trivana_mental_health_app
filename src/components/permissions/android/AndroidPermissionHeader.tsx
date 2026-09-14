import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, StatusBar } from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';

interface AndroidPermissionHeaderProps {
  onBack: () => void;
}

const ANDROID_COLORS = {
  primary: '#FFFFFF', // White for gradient context
  background: 'transparent',
  text: '#FFFFFF', // White text
  toolbarText: '#FFFFFF',
};

const AndroidPermissionHeader: React.FC<AndroidPermissionHeaderProps> = ({ onBack }) => {
  return (
    <View style={styles.container}>
      {/* Configure StatusBar for gradient background (light content) */}
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />

      {/* Toolbar Content */}
      <View style={styles.toolbar}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={onBack}
          activeOpacity={0.7}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Icon name="arrow-back" size={28} color={ANDROID_COLORS.text} />
        </TouchableOpacity>

        <Text style={styles.title}>Permissions</Text>
      </View>

      {/* Context - White text */}
      <View style={styles.contextContainer}>
        <Text style={styles.subtitle}>
          Control how Trivana uses your data to personalize your experience.
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: ANDROID_COLORS.background,
    // Apply status bar spacing to container PADDING, not inside fixed toolbar height
    paddingTop: StatusBar.currentHeight || 40,
    elevation: 0,
    shadowOpacity: 0,
    zIndex: 10,
  },
  toolbar: {
    height: 56, // Explicit height for toolbar content area
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    // No paddingTop here, it's handled by container
  },
  backButton: {
    marginRight: 16,
    padding: 4,
  },
  title: {
    fontSize: 28, // Matching Profile Screen title size
    fontWeight: '800',
    color: ANDROID_COLORS.toolbarText,
    fontFamily: 'System', // Matching Profile Screen font
    letterSpacing: 0.3,
  },
  contextContainer: {
    paddingHorizontal: 24, // Increased horizontal padding to match title indentation visually
    paddingBottom: 20,
    paddingTop: 8,
  },
  subtitle: {
    fontSize: 15,
    color: 'rgba(255, 255, 255, 0.9)',
    lineHeight: 22,
    fontFamily: 'System',
    fontWeight: '500',
  },
});

export default AndroidPermissionHeader;
