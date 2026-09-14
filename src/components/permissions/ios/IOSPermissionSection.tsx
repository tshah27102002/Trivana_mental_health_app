import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';

interface IOSPermissionSectionProps {
  title: string;
  description: string;
  icon: string;
  children: React.ReactNode;
}

const IOSPermissionSection: React.FC<IOSPermissionSectionProps> = ({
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
    color: '#1C1C1E',
    marginBottom: 4,
    letterSpacing: -0.5,
  },
  description: {
    fontSize: 15,
    color: '#8E8E93',
    lineHeight: 20,
  },
  content: {
    gap: 12,
  },
});

export default IOSPermissionSection;
