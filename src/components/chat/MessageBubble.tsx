import React from 'react';
import { View, Text, StyleSheet, Image, Dimensions } from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Ionicons';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export interface Message {
  id: string;
  text: string;
  sender: 'user' | 'vana';
  timestamp: Date;
  type?: 'text' | 'suggestion' | 'activity' | 'urgent';
  metadata?: {
    category?: 'breathing' | 'sleep' | 'anxiety' | 'mood' | 'general';
    priority?: 'low' | 'medium' | 'high';
    attachments?: any[];
    source?: string;
    model?: string;
    confidence?: number;
  };
}

interface MessageBubbleProps {
  message: Message;
  isLatest?: boolean;
  showAvatar?: boolean;
}

const MessageBubble: React.FC<MessageBubbleProps> = ({ 
  message, 
  isLatest = false, 
  showAvatar = true 
}) => {
  const isUser = message.sender === 'user';
  const isActivity = message.type === 'activity';
  const isUrgent = message.type === 'urgent';

  const getCategoryIcon = () => {
    switch (message.metadata?.category) {
      case 'breathing': return 'leaf-outline';
      case 'sleep': return 'moon-outline';
      case 'anxiety': return 'heart-outline';
      case 'mood': return 'happy-outline';
      default: return 'fitness-outline';
    }
  };

  const getCategoryColor = () => {
    switch (message.metadata?.category) {
      case 'breathing': return '#10B981';
      case 'sleep': return '#8B5CF6';
      case 'anxiety': return '#EF4444';
      case 'mood': return '#F59E0B';
      default: return '#6366F1';
    }
  };

  const formatTime = (timestamp: Date) => {
    return timestamp.toLocaleTimeString([], { 
      hour: '2-digit', 
      minute: '2-digit',
      hour12: true 
    });
  };

  const renderUserMessage = () => (
    <View style={styles.messageContainer}>
      <View style={styles.userMessageWrapper}>
        <LinearGradient
          colors={['#6366F1', '#8B5CF6']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.messageBubble, styles.userBubble]}
        >
          <Text style={styles.userMessageText}>{message.text}</Text>
          <View style={styles.messageFooter}>
            <Text style={styles.userMessageTime}>{formatTime(message.timestamp)}</Text>
            <Icon name="checkmark-done" size={14} color="rgba(255, 255, 255, 0.8)" />
          </View>
        </LinearGradient>
      </View>
    </View>
  );

  const renderVanaMessage = () => (
    <View style={styles.messageContainer}>
      <View style={styles.vanaMessageWrapper}>
        {showAvatar && (
          <View style={styles.vanaAvatar}>
            <LinearGradient
              colors={['rgba(255, 255, 255, 0.2)', 'rgba(255, 255, 255, 0.1)']}
              style={styles.avatarGradient}
            >
              <Image
                source={require('../../assets/images/mascot.png')}
                style={styles.vanaAvatarImage}
                resizeMode="contain"
              />
            </LinearGradient>
          </View>
        )}
        
        <View style={styles.vanaContentWrapper}>
          <View style={[
            styles.messageBubble,
            styles.vanaBubble,
            isActivity && styles.activityBubble,
            isUrgent && styles.urgentBubble
          ]}>
            {(isActivity || isUrgent) && (
              <View style={[
                styles.messageHeader,
                isUrgent && styles.urgentHeader
              ]}>
                <Icon 
                  name={getCategoryIcon()} 
                  size={16} 
                  color={isUrgent ? '#EF4444' : getCategoryColor()} 
                />
                <Text style={[
                  styles.messageLabel,
                  isUrgent && styles.urgentLabel
                ]}>
                  {isUrgent ? 'Important Notice' : 'Wellness Activity'}
                </Text>
                {message.metadata?.priority === 'high' && (
                  <View style={styles.priorityBadge}>
                    <Text style={styles.priorityText}>Priority</Text>
                  </View>
                )}
              </View>
            )}
            
            <Text style={[
              styles.vanaMessageText,
              isUrgent && styles.urgentMessageText
            ]}>
              {message.text}
            </Text>
            
            <View style={styles.messageFooterContainer}>
              <Text style={styles.vanaMessageTime}>{formatTime(message.timestamp)}</Text>
              {message.metadata?.source && message.metadata.source.includes('ai') && (
                <View style={styles.aiIndicator}>
                  <Icon name="hardware-chip" size={10} color="#6366F1" />
                  <Text style={styles.aiIndicatorText}>AI</Text>
                </View>
              )}
            </View>
          </View>
          
          {isLatest && (
            <View style={styles.statusIndicator}>
              <View style={styles.onlineIndicator} />
              <Text style={styles.statusText}>
                {message.metadata?.source?.includes('ai') ? 'AI-powered' : 'Vana is online'}
              </Text>
            </View>
          )}
        </View>
      </View>
    </View>
  );

  return isUser ? renderUserMessage() : renderVanaMessage();
};

const styles = StyleSheet.create({
  messageContainer: {
    marginBottom: 16,
  },
  userMessageWrapper: {
    alignItems: 'flex-end',
  },
  vanaMessageWrapper: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  vanaAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    marginRight: 12,
    marginTop: 4,
  },
  avatarGradient: {
    width: '100%',
    height: '100%',
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  vanaAvatarImage: {
    width: 24,
    height: 24,
  },
  vanaContentWrapper: {
    flex: 1,
    maxWidth: SCREEN_WIDTH * 0.75,
  },
  messageBubble: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 20,
    shadowColor: 'rgba(0, 0, 0, 0.1)',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  userBubble: {
    borderBottomRightRadius: 6,
    maxWidth: SCREEN_WIDTH * 0.75,
  },
  vanaBubble: {
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderBottomLeftRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  activityBubble: {
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    borderColor: 'rgba(255, 255, 255, 0.3)',
    borderWidth: 1.5,
  },
  urgentBubble: {
    backgroundColor: 'rgba(239, 68, 68, 0.2)',
    borderColor: 'rgba(239, 68, 68, 0.4)',
    borderWidth: 1.5,
  },
  messageHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.2)',
  },
  urgentHeader: {
    borderBottomColor: 'rgba(239, 68, 68, 0.3)',
  },
  messageLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.9)',
    marginLeft: 6,
    fontFamily: 'System',
  },
  urgentLabel: {
    color: '#FFF',
  },
  priorityBadge: {
    backgroundColor: '#F59E0B',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    marginLeft: 'auto',
  },
  priorityText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#FFF',
    fontFamily: 'System',
  },
  userMessageText: {
    fontSize: 16,
    lineHeight: 22,
    color: '#FFFFFF',
    fontWeight: '500',
    fontFamily: 'System',
  },
  vanaMessageText: {
    fontSize: 16,
    lineHeight: 24,
    color: '#FFFFFF',
    fontWeight: '500',
    fontFamily: 'System',
  },
  urgentMessageText: {
    color: '#FFF',
    fontWeight: '600',
  },
  messageFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: 6,
  },
  userMessageTime: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.8)',
    marginRight: 4,
    fontFamily: 'System',
  },
  vanaMessageTime: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.7)',
    marginTop: 6,
    fontFamily: 'System',
  },
  statusIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    paddingLeft: 4,
  },
  onlineIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#10B981',
    marginRight: 6,
  },
  statusText: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.6)',
    fontWeight: '500',
    fontFamily: 'System',
  },
  messageFooterContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
  },
  aiIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(99, 102, 241, 0.1)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(99, 102, 241, 0.2)',
  },
  aiIndicatorText: {
    fontSize: 9,
    color: '#6366F1',
    fontWeight: '600',
    marginLeft: 2,
    fontFamily: 'System',
  },
});

export default MessageBubble;