import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../../contexts';
import { SafeScreen } from '../../components/common';
import {
  MessageBubble,
  TypingIndicator,
  ChatInput,
  Message,
} from '../../components/chat';

const ChatScreenMinimal: React.FC = () => {
  const navigation = useNavigation<any>();
  const { user } = useAuth();

  const [messages, setMessages] = useState<Message[]>([]);
  const [isTyping, setIsTyping] = useState(false);

  const scrollViewRef = useRef<ScrollView>(null);
  const messageIdCounter = useRef(0);
  const userName = user?.firstName || 'there';

  // Simple initialization without complex services
  useEffect(() => {
    console.log('🚀 ChatScreen minimal initialization...');

    const welcomeMessage: Message = {
      id: generateMessageId(),
      text: `Hi ${userName}! This is a minimal version of the chat screen for testing.`,
      sender: 'lyra',
      timestamp: new Date(),
      type: 'text',
      metadata: {
        category: 'general',
        priority: 'low',
        source: 'minimal_test'
      }
    };

    setMessages([welcomeMessage]);
  }, [userName]);

  const generateMessageId = () => {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substr(2, 9);
    const counter = ++messageIdCounter.current;
    return `msg_${timestamp}_${counter}_${random}`;
  };

  const sendMessage = async (text: string) => {
    if (!text.trim() || isTyping) return;

    const userMessage: Message = {
      id: generateMessageId(),
      text: text.trim(),
      sender: 'user',
      timestamp: new Date(),
      type: 'text'
    };

    setMessages(prev => [...prev, userMessage]);
    setIsTyping(true);

    // Simple response after delay
    setTimeout(() => {
      const response: Message = {
        id: generateMessageId(),
        text: `You said: "${text}". This is a minimal test response.`,
        sender: 'lyra',
        timestamp: new Date(),
        type: 'text',
        metadata: {
          category: 'general',
          priority: 'low',
          source: 'minimal_test'
        }
      };

      setMessages(prev => [...prev, response]);
      setIsTyping(false);
    }, 1000);
  };

  return (
    <SafeScreen
      backgroundColor="#6366F1"
      statusBarStyle="light-content"
      excludeBottom={false}
      edges={['top']}
    >
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Vana Chat (Minimal)</Text>
      </View>

      <View style={styles.container}>
        <ScrollView
          ref={scrollViewRef}
          style={styles.messagesContainer}
          contentContainerStyle={styles.messagesContent}
        >
          {messages.map((message, index) => (
            <MessageBubble
              key={message.id}
              message={message}
              isLatest={index === messages.length - 1 && message.sender === 'lyra'}
              showAvatar={message.sender === 'lyra'}
            />
          ))}
          <TypingIndicator visible={isTyping} />
        </ScrollView>

        <ChatInput
          onSendMessage={sendMessage}
          disabled={isTyping}
          placeholder="Test message..."
          maxLength={500}
        />
      </View>
    </SafeScreen>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  backButton: {
    marginRight: 16,
  },
  backText: {
    color: '#FFFFFF',
    fontSize: 16,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: 'bold',
  },
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  messagesContainer: {
    flex: 1,
  },
  messagesContent: {
    padding: 16,
  },
});

export default ChatScreenMinimal;