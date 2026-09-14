import AsyncStorage from '@react-native-async-storage/async-storage';
import SQLite from 'react-native-sqlite-storage';
import { Message } from '../components/chat/MessageBubble';

// Enable SQLite debugging
SQLite.DEBUG(true);
SQLite.enablePromise(true);

export interface ChatSession {
  id: string;
  userId: string;
  createdAt: Date;
  updatedAt: Date;
  messageCount: number;
  isActive: boolean;
}

export interface StoredMessage extends Message {
  sessionId: string;
  localId: string;
  syncStatus: 'local' | 'synced' | 'failed';
}

export interface ChatAnalytics {
  totalSessions: number;
  totalMessages: number;
  averageSessionLength: number;
  commonTopics: string[];
  moodTrends: Array<{ date: string; mood: string }>;
}

class LocalChatStorage {
  private db: SQLite.SQLiteDatabase | null = null;
  private isInitialized = false;
  private readonly DB_NAME = 'trivana_chat_local.db';
  private readonly DB_VERSION = '1.0';
  private readonly DB_DISPLAY_NAME = 'Trivana Chat Local Database';
  private readonly DB_SIZE = 2000000; // 2MB

  async initialize(): Promise<boolean> {
    if (this.isInitialized) {
      return true;
    }

    try {
      console.log('🗃️ Initializing local chat storage...');
      
      // Open database
      this.db = await SQLite.openDatabase({
        name: this.DB_NAME,
        version: this.DB_VERSION,
        displayName: this.DB_DISPLAY_NAME,
        size: this.DB_SIZE,
        location: 'default'
      });

      // Create tables
      await this.createTables();
      
      this.isInitialized = true;
      console.log('✅ Local chat storage initialized successfully');
      return true;
    } catch (error) {
      console.error('❌ Failed to initialize local chat storage:', error);
      return false;
    }
  }

  private async createTables(): Promise<void> {
    if (!this.db) throw new Error('Database not initialized');

    const createSessionsTable = `
      CREATE TABLE IF NOT EXISTS chat_sessions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        message_count INTEGER DEFAULT 0,
        is_active INTEGER DEFAULT 1,
        metadata TEXT
      )
    `;

    const createMessagesTable = `
      CREATE TABLE IF NOT EXISTS chat_messages (
        local_id TEXT PRIMARY KEY,
        id TEXT NOT NULL,
        session_id TEXT NOT NULL,
        text TEXT NOT NULL,
        sender TEXT NOT NULL,
        timestamp TEXT NOT NULL,
        type TEXT DEFAULT 'text',
        metadata TEXT,
        sync_status TEXT DEFAULT 'local',
        FOREIGN KEY (session_id) REFERENCES chat_sessions (id)
      )
    `;

    const createAnalyticsTable = `
      CREATE TABLE IF NOT EXISTS chat_analytics (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        session_id TEXT NOT NULL,
        event_type TEXT NOT NULL,
        event_data TEXT,
        timestamp TEXT NOT NULL,
        FOREIGN KEY (session_id) REFERENCES chat_sessions (id)
      )
    `;

    // Create indexes for better performance
    const createIndexes = [
      'CREATE INDEX IF NOT EXISTS idx_messages_session_id ON chat_messages (session_id)',
      'CREATE INDEX IF NOT EXISTS idx_messages_timestamp ON chat_messages (timestamp)',
      'CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON chat_sessions (user_id)',
      'CREATE INDEX IF NOT EXISTS idx_analytics_session_id ON chat_analytics (session_id)'
    ];

    try {
      await this.db.executeSql(createSessionsTable);
      await this.db.executeSql(createMessagesTable);
      await this.db.executeSql(createAnalyticsTable);
      
      for (const indexQuery of createIndexes) {
        await this.db.executeSql(indexQuery);
      }
      
      console.log('✅ Database tables created successfully');
    } catch (error) {
      console.error('❌ Error creating tables:', error);
      throw error;
    }
  }

  async createSession(userId: string): Promise<ChatSession> {
    if (!this.isInitialized || !this.db) {
      throw new Error('Local storage not initialized');
    }

    const sessionId = `local_session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const now = new Date().toISOString();
    
    const session: ChatSession = {
      id: sessionId,
      userId,
      createdAt: new Date(now),
      updatedAt: new Date(now),
      messageCount: 0,
      isActive: true
    };

    try {
      await this.db.executeSql(
        'INSERT INTO chat_sessions (id, user_id, created_at, updated_at, message_count, is_active) VALUES (?, ?, ?, ?, ?, ?)',
        [sessionId, userId, now, now, 0, 1]
      );

      console.log('✅ Chat session created locally:', sessionId);
      return session;
    } catch (error) {
      console.error('❌ Error creating session:', error);
      throw error;
    }
  }

  async saveMessage(message: Message, sessionId: string): Promise<StoredMessage> {
    if (!this.isInitialized || !this.db) {
      throw new Error('Local storage not initialized');
    }

    const localId = `local_msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const storedMessage: StoredMessage = {
      ...message,
      sessionId,
      localId,
      syncStatus: 'local'
    };

    try {
      await this.db.executeSql(
        `INSERT INTO chat_messages 
         (local_id, id, session_id, text, sender, timestamp, type, metadata, sync_status) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          localId,
          message.id,
          sessionId,
          message.text,
          message.sender,
          message.timestamp.toISOString(),
          message.type || 'text',
          JSON.stringify(message.metadata || {}),
          'local'
        ]
      );

      // Update session message count and timestamp
      await this.db.executeSql(
        'UPDATE chat_sessions SET message_count = message_count + 1, updated_at = ? WHERE id = ?',
        [new Date().toISOString(), sessionId]
      );

      console.log('✅ Message saved locally:', localId);
      return storedMessage;
    } catch (error) {
      console.error('❌ Error saving message:', error);
      throw error;
    }
  }

  async getSessionMessages(sessionId: string, limit = 50, offset = 0): Promise<StoredMessage[]> {
    if (!this.isInitialized || !this.db) {
      throw new Error('Local storage not initialized');
    }

    try {
      const results = await this.db.executeSql(
        `SELECT * FROM chat_messages 
         WHERE session_id = ? 
         ORDER BY timestamp DESC 
         LIMIT ? OFFSET ?`,
        [sessionId, limit, offset]
      );

      const messages: StoredMessage[] = [];
      const rows = results[0].rows;
      
      for (let i = 0; i < rows.length; i++) {
        const row = rows.item(i);
        messages.push({
          localId: row.local_id,
          id: row.id,
          sessionId: row.session_id,
          text: row.text,
          sender: row.sender,
          timestamp: new Date(row.timestamp),
          type: row.type,
          metadata: row.metadata ? JSON.parse(row.metadata) : undefined,
          syncStatus: row.sync_status
        });
      }

      return messages.reverse(); // Return in chronological order
    } catch (error) {
      console.error('❌ Error getting session messages:', error);
      throw error;
    }
  }

  async getAllSessions(userId: string): Promise<ChatSession[]> {
    if (!this.isInitialized || !this.db) {
      throw new Error('Local storage not initialized');
    }

    try {
      const results = await this.db.executeSql(
        'SELECT * FROM chat_sessions WHERE user_id = ? ORDER BY updated_at DESC',
        [userId]
      );

      const sessions: ChatSession[] = [];
      const rows = results[0].rows;
      
      for (let i = 0; i < rows.length; i++) {
        const row = rows.item(i);
        sessions.push({
          id: row.id,
          userId: row.user_id,
          createdAt: new Date(row.created_at),
          updatedAt: new Date(row.updated_at),
          messageCount: row.message_count,
          isActive: row.is_active === 1
        });
      }

      return sessions;
    } catch (error) {
      console.error('❌ Error getting sessions:', error);
      throw error;
    }
  }

  async deleteSession(sessionId: string): Promise<boolean> {
    if (!this.isInitialized || !this.db) {
      throw new Error('Local storage not initialized');
    }

    try {
      // Delete messages first
      await this.db.executeSql('DELETE FROM chat_messages WHERE session_id = ?', [sessionId]);
      
      // Delete analytics
      await this.db.executeSql('DELETE FROM chat_analytics WHERE session_id = ?', [sessionId]);
      
      // Delete session
      await this.db.executeSql('DELETE FROM chat_sessions WHERE id = ?', [sessionId]);
      
      console.log('✅ Session deleted:', sessionId);
      return true;
    } catch (error) {
      console.error('❌ Error deleting session:', error);
      return false;
    }
  }

  async exportChatData(userId: string, format: 'json' | 'csv' = 'json'): Promise<string> {
    if (!this.isInitialized || !this.db) {
      throw new Error('Local storage not initialized');
    }

    try {
      const sessions = await this.getAllSessions(userId);
      const exportData: any = {
        exportDate: new Date().toISOString(),
        userId,
        totalSessions: sessions.length,
        sessions: []
      };

      for (const session of sessions) {
        const messages = await this.getSessionMessages(session.id);
        exportData.sessions.push({
          ...session,
          messages: messages.map(msg => ({
            id: msg.id,
            text: msg.text,
            sender: msg.sender,
            timestamp: msg.timestamp,
            type: msg.type,
            metadata: msg.metadata
          }))
        });
      }

      if (format === 'json') {
        return JSON.stringify(exportData, null, 2);
      } else {
        // Convert to CSV format
        let csv = 'Session ID,Message ID,Sender,Text,Timestamp,Type\n';
        for (const session of exportData.sessions) {
          for (const message of session.messages) {
            csv += `"${session.id}","${message.id}","${message.sender}","${message.text.replace(/"/g, '""')}","${message.timestamp}","${message.type}"\n`;
          }
        }
        return csv;
      }
    } catch (error) {
      console.error('❌ Error exporting chat data:', error);
      throw error;
    }
  }

  async getChatAnalytics(userId: string): Promise<ChatAnalytics> {
    if (!this.isInitialized || !this.db) {
      throw new Error('Local storage not initialized');
    }

    try {
      // Get total sessions
      const sessionResults = await this.db.executeSql(
        'SELECT COUNT(*) as total FROM chat_sessions WHERE user_id = ?',
        [userId]
      );
      const totalSessions = sessionResults[0].rows.item(0).total;

      // Get total messages
      const messageResults = await this.db.executeSql(
        `SELECT COUNT(*) as total FROM chat_messages cm 
         JOIN chat_sessions cs ON cm.session_id = cs.id 
         WHERE cs.user_id = ?`,
        [userId]
      );
      const totalMessages = messageResults[0].rows.item(0).total;

      // Calculate average session length
      const avgResults = await this.db.executeSql(
        'SELECT AVG(message_count) as avg_length FROM chat_sessions WHERE user_id = ?',
        [userId]
      );
      const averageSessionLength = avgResults[0].rows.item(0).avg_length || 0;

      // Get common topics (simplified - based on keywords in messages)
      const topicResults = await this.db.executeSql(
        `SELECT text FROM chat_messages cm 
         JOIN chat_sessions cs ON cm.session_id = cs.id 
         WHERE cs.user_id = ? AND cm.sender = 'user'`,
        [userId]
      );
      
      const commonTopics = this.extractCommonTopics(topicResults[0]);

      return {
        totalSessions,
        totalMessages,
        averageSessionLength: Math.round(averageSessionLength),
        commonTopics,
        moodTrends: [] // Could be implemented with mood tracking
      };
    } catch (error) {
      console.error('❌ Error getting chat analytics:', error);
      return {
        totalSessions: 0,
        totalMessages: 0,
        averageSessionLength: 0,
        commonTopics: [],
        moodTrends: []
      };
    }
  }

  private extractCommonTopics(results: any): string[] {
    const topicKeywords = {
      'stress': ['stress', 'stressed', 'overwhelmed', 'pressure'],
      'anxiety': ['anxious', 'anxiety', 'worried', 'panic'],
      'academic': ['school', 'study', 'exam', 'grade', 'assignment'],
      'sleep': ['sleep', 'tired', 'insomnia', 'rest'],
      'mood': ['sad', 'happy', 'depressed', 'mood']
    };

    const topicCounts: { [key: string]: number } = {};
    
    for (let i = 0; i < results.length; i++) {
      const text = results.item(i).text.toLowerCase();
      
      for (const [topic, keywords] of Object.entries(topicKeywords)) {
        if (keywords.some(keyword => text.includes(keyword))) {
          topicCounts[topic] = (topicCounts[topic] || 0) + 1;
        }
      }
    }

    return Object.entries(topicCounts)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 5)
      .map(([topic]) => topic);
  }

  async clearAllData(userId: string): Promise<boolean> {
    if (!this.isInitialized || !this.db) {
      throw new Error('Local storage not initialized');
    }

    try {
      // Delete all user data
      await this.db.executeSql(
        'DELETE FROM chat_messages WHERE session_id IN (SELECT id FROM chat_sessions WHERE user_id = ?)',
        [userId]
      );
      
      await this.db.executeSql(
        'DELETE FROM chat_analytics WHERE session_id IN (SELECT id FROM chat_sessions WHERE user_id = ?)',
        [userId]
      );
      
      await this.db.executeSql('DELETE FROM chat_sessions WHERE user_id = ?', [userId]);
      
      console.log('✅ All chat data cleared for user:', userId);
      return true;
    } catch (error) {
      console.error('❌ Error clearing data:', error);
      return false;
    }
  }

  async getStorageSize(): Promise<{ size: number; messageCount: number }> {
    if (!this.isInitialized || !this.db) {
      return { size: 0, messageCount: 0 };
    }

    try {
      const results = await this.db.executeSql('SELECT COUNT(*) as count FROM chat_messages');
      const messageCount = results[0].rows.item(0).count;
      
      // Rough estimation: 500 bytes per message on average
      const estimatedSize = messageCount * 500;
      
      return { size: estimatedSize, messageCount };
    } catch (error) {
      console.error('❌ Error getting storage size:', error);
      return { size: 0, messageCount: 0 };
    }
  }

  async cleanup(): Promise<void> {
    try {
      if (this.db) {
        await this.db.close();
        this.db = null;
      }
      this.isInitialized = false;
      console.log('🧹 Local chat storage cleaned up');
    } catch (error) {
      console.error('❌ Error during cleanup:', error);
    }
  }

  isReady(): boolean {
    return this.isInitialized && !!this.db;
  }
}

export const localChatStorage = new LocalChatStorage();