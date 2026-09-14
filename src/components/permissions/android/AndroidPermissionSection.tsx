import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

interface AndroidPermissionSectionProps {
  title: string;
  description: string;
  icon: string;
  children: React.ReactNode;
}

const AndroidPermissionSection: React.FC<AndroidPermissionSectionProps> = ({
  title,
  description,
  icon,
  children,
}) => {
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.description}>{description}</Text>
      </View>
      <View style={styles.content}>{children}</View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: 32,
  },
  header: {
    marginBottom: 16,
    paddingHorizontal: 4,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF', // White text for gradient
    marginBottom: 4,
    letterSpacing: -0.5,
    fontFamily: 'sans-serif-medium',
  },
  description: {
    fontSize: 15,
    color: 'rgba(255, 255, 255, 0.8)', // Semi-transparent white
    lineHeight: 20,
    fontFamily: 'sans-serif',
  },
  content: {
    gap: 12,
  },
});

export default AndroidPermissionSection;
