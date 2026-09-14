import React, { useRef, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Animated,
  Easing,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Ionicons';


interface QuickAction {
  id: string;
  text: string;
  icon?: string;
  type: 'mood' | 'emergency' | 'activity' | 'question';
  category?: string;
  priority?: 'normal' | 'high';
}

interface QuickActionsProps {
  visible: boolean;
  onSelectAction: (action: QuickAction) => void;
  context?: 'initial' | 'mood' | 'anxiety' | 'general';
}

const QuickActions: React.FC<QuickActionsProps> = ({
  visible,
  onSelectAction,
  context = 'general',
}) => {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(20)).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 300,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 300,
          easing: Easing.out(Easing.back(1.2)),
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 200,
          easing: Easing.in(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(slideAnim, {
          toValue: 20,
          duration: 200,
          easing: Easing.in(Easing.ease),
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible, fadeAnim, slideAnim]);

  const getQuickActions = (): QuickAction[] => {
    switch (context) {
      case 'initial':
        return [
          { id: '1', text: "I'm feeling great! 😊", icon: 'happy-outline', type: 'mood' },
          { id: '2', text: "Having a tough day 😔", icon: 'sad-outline', type: 'mood' },
          { id: '3', text: "I'm feeling anxious", icon: 'heart-outline', type: 'mood', priority: 'high' },
          { id: 'journal', text: "Write in journal 📝", icon: 'journal-outline', type: 'mood' },
          { id: 'mood_track', text: "Track my mood 📊", icon: 'analytics-outline', type: 'mood' },
          { id: '4', text: "Need breathing exercises", icon: 'leaf-outline', type: 'activity' },
          { id: '5', text: "Help me sleep better", icon: 'moon-outline', type: 'activity' },
          { id: '6', text: "I need immediate help", icon: 'medical-outline', type: 'emergency', priority: 'high' },
        ];
      
      case 'mood':
        return [
          { id: '1', text: "Tell me more", icon: 'chatbubble-outline', type: 'question' },
          { id: '2', text: "Suggest activities", icon: 'fitness-outline', type: 'activity' },
          { id: '3', text: "Track my mood", icon: 'analytics-outline', type: 'mood' },
          { id: '4', text: "Different topic", icon: 'refresh-outline', type: 'question' },
        ];
      
      case 'anxiety':
        return [
          { id: '1', text: "Breathing exercise", icon: 'leaf-outline', type: 'activity', priority: 'high' },
          { id: '2', text: "Grounding technique", icon: 'finger-print-outline', type: 'activity', priority: 'high' },
          { id: '3', text: "Talk to someone", icon: 'call-outline', type: 'emergency' },
          { id: '4', text: "Calming music", icon: 'musical-notes-outline', type: 'activity' },
        ];
      
      default:
        return [
          { id: '1', text: "How are you feeling?", icon: 'heart-outline', type: 'mood' },
          { id: 'mood_track', text: "Track my mood 📊", icon: 'analytics-outline', type: 'mood' },
          { id: 'journal', text: "Write in journal 📝", icon: 'journal-outline', type: 'mood' },
          { id: '3', text: "Daily check-in", icon: 'today-outline', type: 'activity' },
          { id: '4', text: "Wellness tips", icon: 'bulb-outline', type: 'question' },
          { id: '5', text: "Breathing exercises", icon: 'leaf-outline', type: 'activity' },
          { id: '6', text: "Sleep help", icon: 'moon-outline', type: 'activity' },
        ];
    }
  };

  const quickActions = getQuickActions();

  const getActionStyle = (action: QuickAction) => {
    switch (action.type) {
      case 'emergency':
        return {
          colors: ['#EF4444', '#DC2626'],
          textColor: '#FFFFFF',
          borderColor: 'rgba(239, 68, 68, 0.4)',
        };
      case 'mood':
        return {
          colors: action.priority === 'high' 
            ? ['#F59E0B', '#D97706'] 
            : ['#6366F1', '#8B5CF6'],
          textColor: '#FFFFFF',
          borderColor: action.priority === 'high' 
            ? 'rgba(245, 158, 11, 0.4)' 
            : 'rgba(99, 102, 241, 0.4)',
        };
      case 'activity':
        return {
          colors: ['#10B981', '#059669'],
          textColor: '#FFFFFF',
          borderColor: 'rgba(16, 185, 129, 0.4)',
        };
      default:
        return {
          colors: ['rgba(255, 255, 255, 0.2)', 'rgba(255, 255, 255, 0.1)'],
          textColor: '#FFFFFF',
          borderColor: 'rgba(255, 255, 255, 0.3)',
        };
    }
  };

  const renderAction = (action: QuickAction, index: number) => {
    const style = getActionStyle(action);
    const animationDelay = index * 50;

    return (
      <Animated.View
        key={action.id}
        style={[
          styles.actionWrapper,
          {
            opacity: fadeAnim,
            transform: [
              {
                translateY: slideAnim.interpolate({
                  inputRange: [0, 20],
                  outputRange: [0, 20 + animationDelay / 10],
                }),
              },
            ],
          },
        ]}
      >
        <TouchableOpacity
          style={[
            styles.actionContainer,
            { borderColor: style.borderColor },
            action.priority === 'high' && styles.priorityAction,
          ]}
          onPress={() => onSelectAction(action)}
          activeOpacity={0.8}
        >
          <LinearGradient
            colors={style.colors}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.actionGradient}
          >
            <View style={styles.actionContent}>
              {action.icon && (
                <Icon 
                  name={action.icon} 
                  size={16} 
                  color={style.textColor} 
                  style={styles.actionIcon}
                />
              )}
              <Text style={[styles.actionText, { color: style.textColor }]}>
                {action.text}
              </Text>
              
              {action.priority === 'high' && (
                <View style={styles.priorityIndicator}>
                  <Icon name="alert-circle" size={12} color="#FFF" />
                </View>
              )}
            </View>
          </LinearGradient>
        </TouchableOpacity>
      </Animated.View>
    );
  };

  if (!visible && fadeAnim._value === 0) {
    return null;
  }

  return (
    <Animated.View
      style={[
        styles.container,
        {
          opacity: fadeAnim,
          transform: [{ translateY: slideAnim }],
        },
      ]}
    >
      <View style={styles.header}>
        <Text style={styles.title}>
          {context === 'initial' ? 'Quick replies:' : 'Suggestions:'}
        </Text>
        {quickActions.some(action => action.priority === 'high') && (
          <View style={styles.urgentBadge}>
            <Icon name="flash" size={12} color="#FFF" />
            <Text style={styles.urgentText}>Priority Actions</Text>
          </View>
        )}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.actionsContainer}
        style={styles.scrollView}
      >
        {quickActions.map(renderAction)}
      </ScrollView>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.1)',
    backgroundColor: 'rgba(0, 0, 0, 0.1)',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 14,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.8)',
    fontFamily: 'System',
  },
  urgentBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EF4444',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  urgentText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#FFF',
    marginLeft: 4,
    fontFamily: 'System',
  },
  scrollView: {
    overflow: 'visible',
  },
  actionsContainer: {
    paddingRight: 16,
  },
  actionWrapper: {
    marginRight: 8,
  },
  actionContainer: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
    shadowColor: 'rgba(0, 0, 0, 0.1)',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  priorityAction: {
    shadowColor: 'rgba(239, 68, 68, 0.3)',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  actionGradient: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    minWidth: 120,
  },
  actionContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionIcon: {
    marginRight: 6,
  },
  actionText: {
    fontSize: 14,
    fontWeight: '600',
    fontFamily: 'System',
    textAlign: 'center',
  },
  priorityIndicator: {
    marginLeft: 6,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default QuickActions;