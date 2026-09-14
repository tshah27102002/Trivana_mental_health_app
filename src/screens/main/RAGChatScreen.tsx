/**
 * Vana AI Chat Screen
 * RAG-Enhanced on-device chatbot with clean modern UI
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Animated,
  Dimensions,
  StatusBar,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Icon from 'react-native-vector-icons/Ionicons';
import { localChatStorage } from '../../services/localChatStorage';
import LinearGradient from 'react-native-linear-gradient';

import OnDeviceRAGService from '../../services/onDeviceRAGService';
import embeddingService from '../../services/semanticEmbeddingService';
import { userAPI } from '../../services/api';
import HIPAACompliantDataManager from '../../services/hipaaCompliantDataManager';
import { useModelDownload } from '../../contexts/ModelDownloadContext';
import { useAuth } from '../../contexts/AuthContext';
import { useRewards } from '../../contexts/RewardsContext';
import { ToastManager } from '../../components/RewardToast';
import DataContextBuilder from '../../services/DataContextBuilder';
import RAGIndexManager from '../../services/RAGIndexManager';
import { getUserId } from '../../utils/getUserId';
import { VANA_SYSTEM_PROMPT } from '../../config/vanaSystemPrompt';

// ─── Types ───────────────────────────────────────────────────────────────────

interface Message {
  id: string;
  text: string;
  sender: 'user' | 'assistant';
  timestamp: number;
  isStreaming?: boolean;
}

interface RAGStats {
  totalChunks: number;
  embeddingModel: string;
  lastIndexed: number;
  averageRetrievalTime: number;
  accuracyScore: number;
}

const { width } = Dimensions.get('window');

// ─── Bubble Wrapper (entrance animation) ─────────────────────────────────────

const BubbleWrapper: React.FC<{ isNew: boolean; children: React.ReactNode }> = ({ isNew, children }) => {
  const opacity = useRef(new Animated.Value(isNew ? 0 : 1)).current;
  const translateY = useRef(new Animated.Value(isNew ? 8 : 0)).current;

  useEffect(() => {
    if (isNew) {
      Animated.parallel([
        Animated.spring(translateY, { toValue: 0, tension: 120, friction: 8, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 200, useNativeDriver: true }),
      ]).start();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Animated.View style={{ opacity, transform: [{ translateY }] }}>
      {children}
    </Animated.View>
  );
};

// ─── Typing Indicator ─────────────────────────────────────────────────────────

const TypingIndicator: React.FC = () => {
  const opacities = useRef([
    new Animated.Value(0.4),
    new Animated.Value(0.4),
    new Animated.Value(0.4),
  ]).current;

  useEffect(() => {
    const anims = opacities.map((op, i) =>
      Animated.sequence([
        Animated.delay(i * 150),
        Animated.loop(
          Animated.sequence([
            Animated.timing(op, { toValue: 1, duration: 400, useNativeDriver: true }),
            Animated.timing(op, { toValue: 0.4, duration: 400, useNativeDriver: true }),
            Animated.delay(600),
          ])
        ),
      ])
    );
    Animated.parallel(anims).start();
    return () => anims.forEach(a => a.stop());
  }, []);

  return (
    <View style={typingStyles.row}>
      <LinearGradient
        colors={['#6366F1', '#8B5CF6']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={typingStyles.avatar}
      >
        <Text style={typingStyles.avatarGlyph}>✦</Text>
      </LinearGradient>
      <View style={typingStyles.bubble}>
        <View style={typingStyles.dotsRow}>
          {opacities.map((op, i) => (
            <Animated.View key={i} style={[typingStyles.dot, { opacity: op }]} />
          ))}
        </View>
      </View>
    </View>
  );
};

const typingStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginBottom: 12,
    marginRight: 48,
  },
  avatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 4,
    marginRight: 8,
    overflow: 'hidden',
  },
  avatarGlyph: {
    fontSize: 13,
    color: '#FFFFFF',
  },
  bubble: {
    backgroundColor: '#EDEAFF',
    borderRadius: 18,
    borderBottomLeftRadius: 4,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: '#DDD6FE',
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 5,
    alignItems: 'center',
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#A78BFA',
  },
});

// ─── Main Screen ──────────────────────────────────────────────────────────────

const RAGChatScreen: React.FC = () => {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const {
    isDownloading: isModelDownloading,
    isInitializing: isModelInitializingState,
    isReady: isModelReady,
    startDownload,
    initializeModel,
  } = useModelDownload();
  const { awardActivity, refreshRewards } = useRewards();

  // Session tracking for rewards
  const sessionStartTime = useRef<number>(Date.now());
  const rewardAwarded = useRef<boolean>(false);
  const messageCount = useRef<number>(0);
  const newMessageIds = useRef<Set<string>>(new Set());
  const chatSessionId = useRef<string | null>(null);

  // State
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);
  const [ragStats, setRAGStats] = useState<RAGStats | null>(null);
  const [showRAGDetails, setShowRAGDetails] = useState(false);
  const [isIndexing, setIsIndexing] = useState(false);

  // Refs
  const scrollViewRef = useRef<ScrollView>(null);
  const inputRef = useRef<TextInput>(null);
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const [isInputFocused, setIsInputFocused] = useState(false);
  const chipsOpacity = useRef(new Animated.Value(1)).current;
  const chipsTranslateY = useRef(new Animated.Value(0)).current;
  const pillBorderAnim = useRef(new Animated.Value(0)).current;
  const sendScaleAnim = useRef(new Animated.Value(0)).current;
  const micScaleAnim = useRef(new Animated.Value(1)).current;
  const prevInputEmpty = useRef(true);

  // Mark that user has opened Vana (enables background auto-download next time)
  useEffect(() => {
    AsyncStorage.setItem('has_used_vana_chat', 'true');
  }, []);

  useEffect(() => {
    initializeRAGSystem();
  }, []);


  // ─── Initialization ───────────────────────────────────────────────────────

  const initializeRAGSystem = async () => {
    try {
      setIsInitializing(true);

      // Auto-warm the model as soon as the chat screen opens.
      // startDownload() is a no-op if already on disk.
      // initializeModel() coalesces via initPromise if already in flight.
      if (!isModelReady) {
        startDownload()
          .then(() => initializeModel())
          .catch(() => {});
      }

      await HIPAACompliantDataManager.initialize();
      await OnDeviceRAGService.initialize();
      await localChatStorage.initialize();

      if (user?.id) {
        console.log(`[RAGChat] ✅ user.id available: "${user.id}"`);
        // Seed app feature knowledge on first use (no-op if already seeded)
        DataContextBuilder.seedAppKnowledge().catch(e => console.warn('[RAGChat] App knowledge seed error:', e));

        // On Android the RAG rebuild generates embeddings for every stored
        // document — this spikes memory and can trigger OOM when the LLM model
        // is also being downloaded/initialized simultaneously. Skip the full
        // rebuild on Android; the periodic refresh will catch it later.
        if (Platform.OS !== 'android') {
          RAGIndexManager.rebuildNow(user.id).catch(e =>
            console.warn('[RAGChat] Background RAG rebuild error:', e)
          );
        }
        RAGIndexManager.startPeriodicRefresh();
      } else {
        console.warn(`[RAGChat] ⚠️ user.id is NULL at init — RAG rebuild SKIPPED!`);
        // Fallback: try AsyncStorage userId and still trigger rebuild
        const fallbackId = await getUserId();
        console.log(`[RAGChat] Fallback userId from AsyncStorage: "${fallbackId}"`);
        if (fallbackId) {
          DataContextBuilder.seedAppKnowledge().catch(e => console.warn('[RAGChat] App knowledge seed error:', e));
          if (Platform.OS !== 'android') {
            RAGIndexManager.rebuildNow(fallbackId).catch(e =>
              console.warn('[RAGChat] Background RAG rebuild error:', e)
            );
          }
          RAGIndexManager.startPeriodicRefresh();
        }
      }

      await loadRAGStats();

      // Read crash diagnostic checkpoint BEFORE any early return so it always shows.
      let debugMsg: Message | null = null;
      try {
        const cp = await AsyncStorage.getItem('llm_crash_checkpoint');
        if (cp) {
          const [label, ts] = cp.split('|');
          const when = ts ? new Date(parseInt(ts)).toLocaleTimeString() : '?';
          debugMsg = {
            id: `msg_debug_${Date.now()}`,
            text: `[DEBUG] Last checkpoint before crash: "${label}" at ${when}`,
            sender: 'assistant',
            timestamp: Date.now() - 1,
          };
        }
      } catch { /* ignore */ }

      const userId = user?.id || '';
      if (userId) {
        try {
          const sessions = await localChatStorage.getAllSessions(userId);
          const activeSession = sessions.find(s => s.isActive);

          if (activeSession) {
            chatSessionId.current = activeSession.id;
            const stored = await localChatStorage.getSessionMessages(activeSession.id, 50);
            if (stored.length > 0) {
              const msgs = stored.map(msg => ({
                id: msg.id,
                text: msg.text,
                sender: msg.sender === 'vana' ? 'assistant' : 'user',
                timestamp: msg.timestamp.getTime(),
              })) as Message[];
              if (debugMsg) msgs.unshift(debugMsg);
              setMessages(msgs);
              setIsInitializing(false);
              Animated.timing(fadeAnim, { toValue: 1, duration: 400, useNativeDriver: true }).start();
              return;
            }
            // Active session exists but has no messages — reuse it (no new session needed)
          } else {
            const newSession = await localChatStorage.createSession(userId);
            chatSessionId.current = newSession.id;
          }
        } catch (storageError) {
          console.warn('[RAGChat] Chat persistence error (non-fatal):', storageError);
        }
      }

      // Personalized welcome message
      let welcomeText = "Hi! I'm Vana, your mental wellness companion. I'm here whenever you need support. 💙";
      try {
        const response = await userAPI.getProfile();
        const profile = response?.data?.user;
        if (profile?.firstName && response?.success) {
          welcomeText = `Hi ${profile.firstName}! I'm Vana, your personal wellness companion. How are you feeling today? 💙`;
        }
      } catch {
        // use default greeting
      }

      const msgs: Message[] = [];
      if (debugMsg) msgs.push(debugMsg);

      msgs.push({
        id: `msg_${Date.now()}`,
        text: welcomeText,
        sender: 'assistant',
        timestamp: Date.now(),
      });
      setMessages(msgs);

      setIsInitializing(false);
      Animated.timing(fadeAnim, { toValue: 1, duration: 400, useNativeDriver: true }).start();

    } catch (error) {
      console.error('[RAGChat] Initialization failed:', error);
      setIsInitializing(false);
    }
  };

  const loadRAGStats = async () => {
    try {
      const stats = await OnDeviceRAGService.getStats();
      if (stats) {
        setRAGStats({
          totalChunks: stats.totalChunks || 0,
          embeddingModel: embeddingService.getStatus().model,
          lastIndexed: parseInt(await AsyncStorage.getItem('rag_last_indexed') || '0'),
          averageRetrievalTime: stats.averageQueryTime || 0,
          accuracyScore: stats.qualityScore || 0.8,
        });
      }
    } catch (error) {
      console.error('[RAGChat] Failed to load RAG stats:', error);
    }
  };

  const rebuildRAGIndex = async () => {
    try {
      setIsIndexing(true);
      if (user?.id) await RAGIndexManager.rebuildNow(user.id);
      setIsIndexing(false);
      await loadRAGStats();
    } catch (error) {
      console.error('[RAGChat] Failed to rebuild RAG index:', error);
      setIsIndexing(false);
    }
  };

  // ─── Rewards ──────────────────────────────────────────────────────────────

  const checkAndAwardChatReward = useCallback(async () => {
    if (rewardAwarded.current) return;
    const sessionDuration = (Date.now() - sessionStartTime.current) / 1000 / 60;
    if (sessionDuration < 3 || messageCount.current < 3) return;

    try {
      const rewardResult = await awardActivity(
        'chat',
        `chat-session-${sessionStartTime.current}`,
        35,
        55
      );
      if (rewardResult) {
        if (rewardResult.newAchievements?.length > 0) {
          rewardResult.newAchievements.forEach((a: any) =>
            ToastManager.showAchievement(
              a.achievementId.name, a.achievementId.description,
              a.achievementId.gemsReward || 0, a.achievementId.xpReward || 0
            )
          );
        } else if (rewardResult.leveledUp) {
          ToastManager.showLevelUp(rewardResult.newLevel || 1, rewardResult.newTier || 'Seedling', rewardResult.levelUpBonus);
        } else if (rewardResult.streakBonus > 0) {
          ToastManager.showStreakMilestone(rewardResult.streakInfo?.currentStreak || 1, rewardResult.streakBonus);
        } else {
          ToastManager.showReward('Chat Session Complete!', `+${rewardResult.gemsEarned} gems, +${rewardResult.xpEarned} XP`, rewardResult.gemsEarned || 0, rewardResult.xpEarned || 0);
        }
        await refreshRewards();
      }
      rewardAwarded.current = true;
    } catch (error: any) {
      console.error('[RAGChat] Failed to award chat reward:', error);
    }
  }, [awardActivity, refreshRewards]);

  const handleInputFocus = useCallback(() => {
    setIsInputFocused(true);
    Animated.parallel([
      Animated.timing(chipsOpacity, { toValue: 0, duration: 200, useNativeDriver: true }),
      Animated.timing(chipsTranslateY, { toValue: -8, duration: 200, useNativeDriver: true }),
    ]).start();
    Animated.timing(pillBorderAnim, { toValue: 1, duration: 200, useNativeDriver: false }).start();
  }, [chipsOpacity, chipsTranslateY, pillBorderAnim]);

  const handleInputBlur = useCallback(() => {
    setIsInputFocused(false);
    Animated.parallel([
      Animated.timing(chipsOpacity, { toValue: 1, duration: 200, useNativeDriver: true }),
      Animated.timing(chipsTranslateY, { toValue: 0, duration: 200, useNativeDriver: true }),
    ]).start();
    Animated.timing(pillBorderAnim, { toValue: 0, duration: 200, useNativeDriver: false }).start();
  }, [chipsOpacity, chipsTranslateY, pillBorderAnim]);

  useEffect(() => {
    const isEmpty = inputText.trim().length === 0;
    if (isEmpty !== prevInputEmpty.current) {
      prevInputEmpty.current = isEmpty;
      Animated.parallel([
        Animated.spring(sendScaleAnim, {
          toValue: isEmpty ? 0 : 1,
          tension: 180,
          friction: 12,
          useNativeDriver: true,
        }),
        Animated.spring(micScaleAnim, {
          toValue: isEmpty ? 1 : 0,
          tension: 180,
          friction: 12,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [inputText, sendScaleAnim, micScaleAnim]);

  // ─── Send Message ─────────────────────────────────────────────────────────

  const sendMessage = useCallback(async (overrideText?: string) => {
    const text = (overrideText ?? inputText).trim();
    if (!text || isLoading) return;

    // Block if the model file is still downloading (takes minutes, nothing to do).
    if (isModelDownloading) {
      Alert.alert(
        'Vana is Downloading',
        'The AI model is still downloading. Please wait before sending a message.',
        [{ text: 'OK' }]
      );
      return;
    }

    // If model is still warming up, proceed anyway — HybridChatService calls
    // ensureModelReady() which coalesces with the ongoing initLlama via initPromise.
    // The typing indicator will show while model finishes loading + generates.

    const userMessage: Message = {
      id: `msg_${Date.now()}_user`,
      text,
      sender: 'user',
      timestamp: Date.now(),
    };

    newMessageIds.current.add(userMessage.id);
    setMessages(prev => [...prev, userMessage]);
    setInputText('');
    setIsLoading(true);
    messageCount.current += 1;
    checkAndAwardChatReward();

    try {
      await AsyncStorage.setItem('llm_crash_checkpoint', `send_start|${Date.now()}`);

      const userId = user?.id || await getUserId() || '';

      // Resolve first name — AuthContext first, AsyncStorage profile as fallback
      let firstName = user?.firstName || '';
      if (!firstName) {
        try {
          const profileStr = await AsyncStorage.getItem('trivana_user_profile');
          if (profileStr) {
            const p = JSON.parse(profileStr);
            firstName = p.preferredName || p.firstName || p.name || '';
          }
        } catch (_) {}
      }

      const streamingId = `msg_${Date.now()}_streaming`;
      setMessages(prev => [...prev, {
        id: streamingId,
        text: '',
        sender: 'assistant',
        timestamp: Date.now(),
        isStreaming: true,
      }]);

      let streamedContent = '';
      let finalText = '';

      await AsyncStorage.setItem('llm_crash_checkpoint', `before_context_builder|${Date.now()}`);
      const dataContext = await DataContextBuilder.buildChatContext(userMessage.text, userId);
      await AsyncStorage.setItem('llm_crash_checkpoint', `after_context_builder|${Date.now()}`);

      // Keep system prompt compact: name instruction appended, no separate profile header
      // (DataContextBuilder already includes profile in CURRENT STATUS section)
      const nameInstruction = firstName
        ? ` Student's name: ${firstName}. Always call them "${firstName}", never write [Name].`
        : '';
      const enhancedSystemPrompt = dataContext
        ? `${VANA_SYSTEM_PROMPT}${nameInstruction}\nDATA:\n${dataContext}`
        : `${VANA_SYSTEM_PROMPT}${nameInstruction}`;

      // Last 3 conversation exchanges (keep context short for speed)
      const conversationHistory: Array<{ user: string; ai: string }> = [];
      for (let i = 0; i < messages.length; i++) {
        const msg = messages[i];
        const next = messages[i + 1];
        if (msg?.sender === 'user' && next?.sender === 'assistant' && !next?.isStreaming) {
          conversationHistory.push({ user: msg.text, ai: next.text });
          i++;
        }
      }
      const recentHistory = conversationHistory.slice(-2);

      // Log the full system prompt so we can verify name injection and context
      console.log('[RAGChat] ===== SYSTEM PROMPT =====');
      console.log(enhancedSystemPrompt);
      console.log('[RAGChat] ===== END SYSTEM PROMPT =====');

      const HybridChatService = require('../../services/hybridChatService.js').default;
      await AsyncStorage.setItem('llm_crash_checkpoint', `before_llm_call|${Date.now()}`);

      try {
        const llmResponse = await HybridChatService.generateResponse(
          userMessage.text,
          {
            preferLocalModel: true,
            forceLocalModel: false,
            maxTokens: 200,
            temperature: 0.65,
            enableStreaming: true,
            systemPrompt: enhancedSystemPrompt,
            conversationHistory: recentHistory,
            onToken: (tokenData: { token: string; text: string }) => {
              streamedContent += tokenData.token;
              setMessages(prev =>
                prev.map(m => m.id === streamingId ? { ...m, text: streamedContent } : m)
              );
            },
          }
        );

        finalText = llmResponse.content || llmResponse.text || streamedContent || "I'm here to support you. Could you tell me more?";
        if (firstName) finalText = finalText.replace(/\[Name\]/gi, firstName);

      } catch (modelError) {
        console.error('[RAGChat] Model failed:', modelError);
        finalText = "I understand you're looking for support. While I'm having technical difficulties, I'm still here for you. How are you feeling?";
      }
      const finalId = `${streamingId}_done`;
      newMessageIds.current.add(finalId);
      setMessages(prev =>
        prev.map(m => m.id === streamingId ? { ...m, id: finalId, text: finalText, isStreaming: false } : m)
      );

      // Persist to local storage
      if (chatSessionId.current) {
        try {
          await localChatStorage.saveMessage(
            { id: userMessage.id, text: userMessage.text, sender: 'user', timestamp: new Date(userMessage.timestamp), type: 'text' },
            chatSessionId.current
          );
          await localChatStorage.saveMessage(
            { id: finalId, text: finalText, sender: 'vana', timestamp: new Date(), type: 'text' },
            chatSessionId.current
          );
        } catch (persistError) {
          console.warn('[RAGChat] Persist failed (non-fatal):', persistError);
        }
      }

    } catch (error) {
      console.error('[RAGChat] sendMessage failed:', error);
      setMessages(prev => [...prev, {
        id: `msg_${Date.now()}_error`,
        text: "I'm sorry, I encountered an error. Please try again.",
        sender: 'assistant',
        timestamp: Date.now(),
      }]);
    } finally {
      setIsLoading(false);
    }
  }, [inputText, isLoading, user?.id, messages, isModelDownloading, checkAndAwardChatReward]);

  // ─── Render helpers ───────────────────────────────────────────────────────

  const getDateLabel = (timestamp: number): string => {
    const d = new Date(timestamp);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);
    if (d.toDateString() === today.toDateString()) return 'Today';
    if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
    return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
  };

  const renderMessage = (message: Message, isFirstInGroup: boolean = true) => {
    const isUser = message.sender === 'user';
    const time = new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    if (isUser) {
      return (
        <BubbleWrapper isNew={newMessageIds.current.has(message.id)}>
          <View style={styles.userMsgRow}>
            <View style={styles.userBubbleShadow}>
              <LinearGradient
                colors={['#6366F1', '#8B5CF6']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.userBubble}
              >
                <Text style={styles.userBubbleText}>{message.text}</Text>
              </LinearGradient>
            </View>
            <Text style={styles.msgTime}>{time}</Text>
          </View>
        </BubbleWrapper>
      );
    }

    return (
      <BubbleWrapper isNew={newMessageIds.current.has(message.id)}>
        <View style={styles.vanaMsgRow}>
          {isFirstInGroup ? (
            <LinearGradient
              colors={['#6366F1', '#8B5CF6']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.vanaAvatar}
            >
              <Text style={styles.vanaAvatarGlyph}>✦</Text>
            </LinearGradient>
          ) : (
            <View style={styles.vanaAvatarSpacer} />
          )}
          <View style={styles.vanaContentCol}>
            {message.isStreaming && !message.text ? (
              <TypingIndicator />
            ) : (
              <View style={styles.vanaBubble}>
                <Text style={styles.vanaBubbleText}>{message.text}</Text>
              </View>
            )}
            <Text style={styles.msgTime}>{time}</Text>
          </View>
        </View>
      </BubbleWrapper>
    );
  };

  const QUICK_PROMPTS = [
    { label: '😴  Sleep', text: "How has my sleep been this week?" },
    { label: '📈  Mood', text: "What's my mood trend lately?" },
    { label: '🏃  Activity', text: "How active have I been?" },
    { label: '🎯  Goals', text: "Help me with my mental health goals" },
    { label: '😤  Stress', text: "I'm feeling stressed right now" },
    { label: '🧘  Breathing', text: "Guide me through a breathing exercise" },
  ];

  // ─── Model status for header ──────────────────────────────────────────────

  const modelStatusText = isModelReady
    ? 'Online'
    : isModelDownloading
    ? 'Downloading AI…'
    : isModelInitializingState
    ? 'Loading AI…'
    : 'Ready';

  const modelStatusColor = isModelReady
    ? '#34D399'
    : (isModelDownloading || isModelInitializingState)
    ? '#FBBF24'
    : '#A5B4FC';

  // ─── Border color interpolation ──────────────────────────────────────────

  const pillBorderColor = pillBorderAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['#E8E4FF', '#6366F1'],
  });

  // ─── Loading screen ───────────────────────────────────────────────────────

  if (isInitializing) {
    return (
      <View style={styles.loadingScreen}>
        <LinearGradient
          colors={['#4338CA', '#6D28D9']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.loadingAvatarLarge}>
          <Text style={styles.loadingAvatarGlyph}>✦</Text>
        </View>
        <Text style={styles.loadingTitle}>Setting up Vana…</Text>
        <ActivityIndicator color="rgba(255,255,255,0.75)" style={{ marginTop: 16 }} />
      </View>
    );
  }

  // ─── Main render ─────────────────────────────────────────────────────────

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" backgroundColor="transparent" translucent />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {/* ── Header ── */}
        <LinearGradient
          colors={['#EEF2FF', '#F5F3FF']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.headerGradientBg, { paddingTop: insets.top + 8 }]}
        >
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => navigation.goBack()}
            activeOpacity={0.7}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <Icon name="chevron-back" size={24} color="#6366F1" />
          </TouchableOpacity>

          <View style={styles.frostedPill}>
            <LinearGradient
              colors={['#6366F1', '#8B5CF6']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.pillAvatar}
            >
              <Text style={styles.pillAvatarGlyph}>✦</Text>
            </LinearGradient>
            <View style={styles.pillTextBlock}>
              <Text style={styles.pillTitle}>Vana</Text>
              <Text style={styles.pillSubtitle}>AI Wellness Coach · {modelStatusText}</Text>
            </View>
            <LinearGradient
              colors={['#6366F1', '#8B5CF6']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.liveBadge}
            >
              <Text style={styles.liveBadgeText}>LIVE</Text>
            </LinearGradient>
          </View>

          <TouchableOpacity
            style={styles.moreBtn}
            onPress={() => setShowRAGDetails(!showRAGDetails)}
            activeOpacity={0.7}
          >
            <Icon name="ellipsis-horizontal" size={20} color="#6366F1" />
          </TouchableOpacity>
        </LinearGradient>

        {/* RAG stats panel (optional, toggled by ⋯ button) */}
        {showRAGDetails && ragStats && (
          <View style={styles.statsPanel}>
            <View style={styles.statRow}>
              <Text style={styles.statLabel}>Memories indexed</Text>
              <Text style={styles.statValue}>{ragStats.totalChunks}</Text>
            </View>
            <View style={styles.statRow}>
              <Text style={styles.statLabel}>Embedding model</Text>
              <Text style={styles.statValue}>{ragStats.embeddingModel}</Text>
            </View>
            <View style={styles.statRow}>
              <Text style={styles.statLabel}>Avg retrieval</Text>
              <Text style={styles.statValue}>{ragStats.averageRetrievalTime.toFixed(0)} ms</Text>
            </View>
            <TouchableOpacity style={styles.reindexBtn} onPress={rebuildRAGIndex} disabled={isIndexing} activeOpacity={0.8}>
              {isIndexing
                ? <ActivityIndicator size="small" color="#FFF" />
                : <Icon name="reload" size={14} color="#FFF" />}
              <Text style={styles.reindexBtnText}>{isIndexing ? 'Rebuilding…' : 'Rebuild index'}</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* ── Messages ── */}
        <Animated.View style={[styles.flex, { opacity: fadeAnim }]}>
          <ScrollView
            ref={scrollViewRef}
            style={styles.msgList}
            contentContainerStyle={styles.msgListContent}
            onContentSizeChange={() => scrollViewRef.current?.scrollToEnd({ animated: true })}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Download / init banner */}
            {(isModelDownloading || isModelInitializingState) && (
              <View style={styles.infoBanner}>
                <ActivityIndicator size="small" color="#6366F1" />
                <Text style={styles.infoBannerText}>
                  {isModelDownloading
                    ? "Downloading Vana AI (2 GB) — you can still type while you wait."
                    : "Loading AI model — almost ready…"}
                </Text>
              </View>
            )}

            {/* Empty state — shown before first message */}
            {messages.length === 0 && !isInitializing && (
              <View style={styles.emptyState}>
                <View style={styles.emptyAvatarWrapper}>
                  <LinearGradient
                    colors={['#6366F1', '#8B5CF6']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.emptyAvatar}
                  >
                    <Text style={styles.emptyAvatarGlyph}>✦</Text>
                  </LinearGradient>
                </View>
                <Text style={styles.emptyHeading}>Hi, I'm Vana 👋</Text>
                <Text style={styles.emptySubtext}>Your personal wellness companion.</Text>
                {[
                  { label: "How am I doing?", emoji: "💭" },
                  { label: "I'm feeling anxious", emoji: "😰" },
                  { label: "Help me relax", emoji: "🧘" },
                ].map(item => (
                  <TouchableOpacity
                    key={item.label}
                    style={styles.emptySuggestion}
                    onPress={() => sendMessage(item.label)}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.emptySuggestionText}>{item.emoji}  {item.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            {messages.map((message, index) => {
              const prev = messages[index - 1];
              const isFirstInGroup =
                !prev ||
                prev.sender !== message.sender ||
                message.timestamp - prev.timestamp > 60_000;
              const showDateSep =
                !prev ||
                getDateLabel(prev.timestamp) !== getDateLabel(message.timestamp);
              return (
                <React.Fragment key={message.id}>
                  {showDateSep && (
                    <View style={styles.dateSeparator}>
                      <View style={styles.dateSepLine} />
                      <Text style={styles.dateSepText}>{getDateLabel(message.timestamp)}</Text>
                      <View style={styles.dateSepLine} />
                    </View>
                  )}
                  {renderMessage(message, isFirstInGroup)}
                </React.Fragment>
              );
            })}

            {/* Typing indicator — shown while model is generating but streaming bubble not yet added */}
            {isLoading && !messages.some(m => m.isStreaming) && <TypingIndicator />}
          </ScrollView>
        </Animated.View>

        {/* ── Warming-up pill ── */}
        {isModelInitializingState && (
          <View style={styles.warmingPill}>
            <ActivityIndicator size="small" color="#6366F1" />
            <Text style={styles.warmingPillText}>Vana is warming up… your message will go through</Text>
          </View>
        )}

        {/* ── Input section ── */}
        <View style={[styles.inputSection, { paddingBottom: Math.max(insets.bottom + 4, 16) }]}>
          {/* Quick chips — fade + slide on focus */}
          <Animated.View
            pointerEvents={isInputFocused ? 'none' : 'auto'}
            style={[
              styles.chipsRow,
              { opacity: chipsOpacity, transform: [{ translateY: chipsTranslateY }] },
            ]}
          >
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipsScrollContent}
            >
              {QUICK_PROMPTS.map(item => (
                <TouchableOpacity
                  key={item.label}
                  style={styles.chip}
                  onPress={() => {
                    setInputText(item.text);
                    inputRef.current?.focus();
                  }}
                  activeOpacity={0.7}
                >
                  <Text style={styles.chipText}>{item.label}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </Animated.View>

          {/* Floating pill */}
          <Animated.View style={[styles.floatingPill, { borderColor: pillBorderColor }]}>
            <TextInput
              ref={inputRef}
              style={styles.pillTextInput}
              value={inputText}
              onChangeText={setInputText}
              onFocus={handleInputFocus}
              onBlur={handleInputBlur}
              placeholder="Ask Vana anything…"
              placeholderTextColor="#9CA3AF"
              multiline
              maxLength={500}
              editable={!isLoading}
              returnKeyType="default"
              blurOnSubmit={false}
            />

            {/* Send / mic container */}
            <View style={styles.sendMicContainer}>
              {/* Mic — visible when input empty */}
              <Animated.View
                style={[
                  StyleSheet.absoluteFill,
                  { transform: [{ scale: micScaleAnim }], opacity: micScaleAnim },
                ]}
              >
                <View style={styles.micBtn}>
                  <Icon name="mic" size={18} color="#6366F1" />
                </View>
              </Animated.View>

              {/* Send — springs in on first character */}
              <Animated.View
                style={[
                  StyleSheet.absoluteFill,
                  { transform: [{ scale: sendScaleAnim }], opacity: sendScaleAnim },
                ]}
              >
                <TouchableOpacity
                  onPress={() => sendMessage()}
                  disabled={!inputText.trim() || isLoading}
                  activeOpacity={0.8}
                >
                  <LinearGradient
                    colors={['#6366F1', '#8B5CF6']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.sendBtnGradient}
                  >
                    {isLoading
                      ? <ActivityIndicator size="small" color="#FFF" />
                      : <Icon name="arrow-up" size={18} color="#FFF" />
                    }
                  </LinearGradient>
                </TouchableOpacity>
              </Animated.View>
            </View>
          </Animated.View>

          {/* Character counter — appears at 350 characters */}
          {inputText.length >= 350 && (
            <Text style={styles.charCounter}>{inputText.length} / 500</Text>
          )}
        </View>
      </KeyboardAvoidingView>
    </View>
  );
};

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#F8F7FF',
  },
  flex: { flex: 1 },

  // ── Loading screen ──────────────────────────────────────────────────────
  loadingScreen: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingAvatarLarge: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  loadingAvatarGlyph: {
    fontSize: 30,
    color: '#FFF',
  },
  loadingTitle: {
    marginTop: 16,
    fontSize: 18,
    fontWeight: '600',
    color: '#FFF',
  },

  // ── Header ──────────────────────────────────────────────────────────────
  headerGradientBg: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingBottom: 12,
    gap: 8,
  },
  frostedPill: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.88)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.9)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 4,
    gap: 10,
  },
  pillAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.40,
    shadowRadius: 8,
    elevation: 6,
    overflow: 'hidden',
  },
  pillAvatarGlyph: {
    fontSize: 17,
    color: '#FFFFFF',
  },
  pillTextBlock: {
    flex: 1,
  },
  pillTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1E1B4B',
  },
  pillSubtitle: {
    fontSize: 10,
    fontWeight: '500',
    color: '#6366F1',
    marginTop: 1,
  },
  liveBadge: {
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  liveBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
  },
  moreBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
    backgroundColor: 'rgba(99,102,241,0.08)',
  },

  // ── RAG stats panel ─────────────────────────────────────────────────────
  statsPanel: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 14,
    marginTop: 8,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 5,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  statLabel: { fontSize: 13, color: '#6B7280' },
  statValue: { fontSize: 13, color: '#111827', fontWeight: '500' },
  reindexBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#4F46E5',
    borderRadius: 10,
    paddingVertical: 8,
    marginTop: 10,
    gap: 6,
  },
  reindexBtnText: { color: '#FFF', fontSize: 13, fontWeight: '600' },

  // ── Message list ────────────────────────────────────────────────────────
  msgList: {
    flex: 1,
    backgroundColor: '#F8F7FF',
  },
  msgListContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
  },

  // Download / init banner
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#EEF2FF',
    borderRadius: 14,
    padding: 12,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  infoBannerText: {
    flex: 1,
    fontSize: 13,
    color: '#4338CA',
    lineHeight: 18,
  },

  warmingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#EEF2FF',
    borderRadius: 20,
    paddingVertical: 7,
    paddingHorizontal: 14,
    marginHorizontal: 16,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  warmingPillText: {
    flex: 1,
    fontSize: 12,
    color: '#4338CA',
  },

  // ── Message bubbles ─────────────────────────────────────────────────────
  vanaMsgRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginBottom: 12,
    marginRight: 48,
  },
  vanaAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 4,
    marginRight: 8,
    alignSelf: 'flex-end',
    marginBottom: 18,
    overflow: 'hidden',
  },
  vanaAvatarSpacer: {
    width: 28,
    height: 28,
    marginRight: 8,
    marginBottom: 18,
  },
  vanaAvatarGlyph: {
    fontSize: 13,
    color: '#FFFFFF',
  },
  vanaContentCol: {
    flex: 1,
  },
  vanaBubble: {
    backgroundColor: '#EDEAFF',
    borderRadius: 18,
    borderBottomLeftRadius: 4,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#DDD6FE',
  },
  vanaBubbleText: {
    color: '#3730A3',
    fontSize: 15,
    lineHeight: 22,
  },
  userMsgRow: {
    alignItems: 'flex-end',
    marginBottom: 12,
    marginLeft: 56,
  },
  userBubbleShadow: {
    borderRadius: 18,
    borderBottomRightRadius: 4,
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.38,
    shadowRadius: 8,
    elevation: 5,
  },
  userBubble: {
    borderRadius: 18,
    borderBottomRightRadius: 4,
    paddingHorizontal: 16,
    paddingVertical: 12,
    overflow: 'hidden',
  },
  userBubbleText: {
    color: '#FFFFFF',
    fontSize: 15,
    lineHeight: 22,
  },
  msgTime: {
    fontSize: 11,
    color: '#9CA3AF',
    marginTop: 5,
    marginHorizontal: 4,
  },

  // ── Input section ───────────────────────────────────────────────────────
  inputSection: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F0EEFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 8,
  },
  chipsRow: {
    marginBottom: 6,
  },
  chipsScrollContent: {
    paddingVertical: 2,
    gap: 8,
    flexDirection: 'row',
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    backgroundColor: '#EDE9FE',
    borderRadius: 20,
  },
  chipText: {
    fontSize: 12,
    color: '#6366F1',
    fontWeight: '600',
  },
  floatingPill: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: '#FFFFFF',
    borderRadius: 28,
    borderWidth: 1.5,
    paddingHorizontal: 16,
    paddingVertical: 8,
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.10,
    shadowRadius: 12,
    elevation: 3,
    marginBottom: 4,
  },
  pillTextInput: {
    flex: 1,
    fontSize: 15,
    color: '#111827',
    maxHeight: 110,
    paddingVertical: 4,
    lineHeight: 21,
  },
  sendMicContainer: {
    width: 36,
    height: 36,
    marginLeft: 8,
    borderRadius: 18,
    overflow: 'hidden',
  },
  micBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#EDE9FE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnGradient: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  charCounter: {
    fontSize: 10,
    color: '#9CA3AF',
    textAlign: 'right',
    marginTop: 2,
    marginBottom: 4,
  },

  // ── Empty state ─────────────────────────────────────────────────────────
  emptyState: {
    flex: 1,
    alignItems: 'center',
    paddingTop: 60,
    paddingHorizontal: 32,
  },
  emptyAvatarWrapper: {
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 8,
    borderRadius: 32,
    marginBottom: 20,
  },
  emptyAvatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  emptyAvatarGlyph: {
    fontSize: 28,
    color: '#FFFFFF',
  },
  emptyHeading: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1E1B4B',
    marginBottom: 8,
    textAlign: 'center',
  },
  emptySubtext: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 28,
    textAlign: 'center',
  },
  emptySuggestion: {
    width: '100%',
    backgroundColor: '#EDEAFF',
    borderWidth: 1,
    borderColor: '#DDD6FE',
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 18,
    marginBottom: 10,
  },
  emptySuggestionText: {
    fontSize: 14,
    color: '#3730A3',
    fontWeight: '500',
  },

  // ── Date separators ─────────────────────────────────────────────────────
  dateSeparator: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 14,
    paddingHorizontal: 8,
  },
  dateSepLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#EDE9FE',
  },
  dateSepText: {
    fontSize: 10,
    fontWeight: '500',
    color: '#A78BFA',
    marginHorizontal: 10,
  },
});

export default RAGChatScreen;
