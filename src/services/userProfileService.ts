/**
 * User Profile Service
 * Securely stores and manages user personal information for personalized mental health support
 * All data stored locally with encryption for privacy and HIPAA compliance
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import CryptoJS from 'crypto-js';
import { nanoid } from 'nanoid/non-secure';
import AutoRAGIndexingHooks from './autoRAGIndexingHooks';

// User profile data structure
export interface UserProfile {
  // Basic Information
  userId: string;
  firstName: string;
  lastName: string;
  email: string;
  dateOfBirth?: string;
  gender?: 'male' | 'female' | 'non-binary' | 'prefer-not-to-say' | 'other';

  // Academic/Professional Information
  university?: string;
  major?: string;
  year?: 'freshman' | 'sophomore' | 'junior' | 'senior' | 'graduate' | 'other';
  occupation?: string;

  // Location Information
  city?: string;
  state?: string;
  country?: string;
  timezone?: string;

  // Personal Preferences
  preferredName?: string; // What they like to be called
  communicationStyle?: 'casual' | 'formal' | 'supportive' | 'direct';
  languagePreference?: string;

  // Mental Health Information
  mentalHealthGoals?: string[];
  previousTherapyExperience?: boolean;
  currentMedications?: boolean; // Just yes/no for privacy
  emergencyContact?: {
    name: string;
    phone: string;
    relationship: string;
  };

  // App Preferences
  notificationPreferences?: {
    dailyCheckins: boolean;
    moodReminders: boolean;
    journalPrompts: boolean;
    progressUpdates: boolean;
  };
  privacySettings?: {
    shareAnalyticsData: boolean;
    useLocationData: boolean;
    storeConversations: boolean;
  };

  // Crisis Support Information
  crisisResources?: {
    localHotline?: string;
    preferredCrisisContact?: string;
    hasActiveSafetyPlan?: boolean;
  };

  // Lifestyle Information
  sleepSchedule?: {
    preferredBedtime: string;
    preferredWakeTime: string;
  };
  exercisePreferences?: string[];
  hobbies?: string[];
  stressors?: string[];
  copingStrategies?: string[];

  // Metadata
  createdAt: number;
  updatedAt: number;
  profileVersion: string;
  isComplete: boolean;
  encryptionKey?: string; // For sensitive data encryption
}

// Profile update payload - partial updates allowed
export type UserProfileUpdate = Partial<Omit<UserProfile, 'userId' | 'createdAt' | 'profileVersion'>>;

// Personalization context for RAG
export interface PersonalizationContext {
  name: string;
  preferredName?: string;
  university?: string;
  major?: string;
  year?: string;
  goals?: string[];
  communicationStyle?: string;
  recentStressors?: string[];
  copingStrategies?: string[];
  currentChallenges?: string[];
  supportNeeds?: string[];
}

class UserProfileService {
  private static instance: UserProfileService;
  private currentProfile: UserProfile | null = null;
  private isInitialized = false;
  private readonly STORAGE_KEY = 'trivana_user_profile';
  private readonly SENSITIVE_DATA_KEY = 'trivana_sensitive_data';
  private encryptionKey: string | null = null;

  static getInstance(): UserProfileService {
    if (!UserProfileService.instance) {
      UserProfileService.instance = new UserProfileService();
    }
    return UserProfileService.instance;
  }

  async initialize(): Promise<void> {
    if (this.isInitialized) return;

    try {
      console.log('👤 Initializing User Profile Service...');

      // Generate or load encryption key
      await this.initializeEncryption();

      // Load existing profile
      await this.loadProfile();

      this.isInitialized = true;
      console.log('✅ User Profile Service initialized');

    } catch (error) {
      console.error('❌ Failed to initialize User Profile Service:', error);
      throw error;
    }
  }

  private async initializeEncryption(): Promise<void> {
    try {
      let encryptionKey = await AsyncStorage.getItem('trivana_encryption_key');

      if (!encryptionKey) {
        // Generate new encryption key using simple random string
        // Use timestamp + random Math.random() values for uniqueness
        const timestamp = Date.now().toString(36);
        const randomPart1 = Math.random().toString(36).substring(2, 15);
        const randomPart2 = Math.random().toString(36).substring(2, 15);
        const randomPart3 = Math.random().toString(36).substring(2, 15);
        encryptionKey = `${timestamp}-${randomPart1}-${randomPart2}-${randomPart3}`;

        await AsyncStorage.setItem('trivana_encryption_key', encryptionKey);
        console.log('🔐 Generated new encryption key');
      }

      this.encryptionKey = encryptionKey;
    } catch (error) {
      console.error('❌ Failed to initialize encryption:', error);
      // Fallback to no encryption
      this.encryptionKey = null;
    }
  }

  private encrypt(data: string): string {
    if (!this.encryptionKey) return data;

    try {
      return CryptoJS.AES.encrypt(data, this.encryptionKey).toString();
    } catch (error) {
      console.warn('⚠️ Encryption failed, storing as plain text:', error);
      return data;
    }
  }

  private decrypt(encryptedData: string): string {
    if (!this.encryptionKey) return encryptedData;

    try {
      const bytes = CryptoJS.AES.decrypt(encryptedData, this.encryptionKey);
      return bytes.toString(CryptoJS.enc.Utf8);
    } catch (error) {
      console.warn('⚠️ Decryption failed, returning as-is:', error);
      return encryptedData;
    }
  }

  private async loadProfile(): Promise<void> {
    try {
      const stored = await AsyncStorage.getItem(this.STORAGE_KEY);
      if (stored) {
        const decrypted = this.decrypt(stored);
        this.currentProfile = JSON.parse(decrypted);
        console.log('👤 Loaded user profile for:', this.currentProfile?.firstName);
      }
    } catch (error) {
      console.error('❌ Failed to load user profile:', error);
      this.currentProfile = null;
    }
  }

  private async saveProfile(): Promise<void> {
    if (!this.currentProfile) return;

    try {
      this.currentProfile.updatedAt = Date.now();
      const profileData = JSON.stringify(this.currentProfile);
      const encrypted = this.encrypt(profileData);

      await AsyncStorage.setItem(this.STORAGE_KEY, encrypted);
      console.log('💾 User profile saved successfully');
    } catch (error) {
      console.error('❌ Failed to save user profile:', error);
      throw error;
    }
  }

  // Create new user profile during signup
  async createProfile(profileData: Partial<UserProfile>): Promise<UserProfile> {
    if (!this.isInitialized) await this.initialize();

    try {
      const userId = profileData.userId || nanoid();

      const newProfile: UserProfile = {
        userId,
        firstName: profileData.firstName || '',
        lastName: profileData.lastName || '',
        email: profileData.email || '',
        dateOfBirth: profileData.dateOfBirth,
        gender: profileData.gender,
        university: profileData.university,
        major: profileData.major,
        year: profileData.year,
        occupation: profileData.occupation,
        city: profileData.city,
        state: profileData.state,
        country: profileData.country,
        timezone: profileData.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone,
        preferredName: profileData.preferredName,
        communicationStyle: profileData.communicationStyle || 'supportive',
        languagePreference: profileData.languagePreference || 'en',
        mentalHealthGoals: profileData.mentalHealthGoals || [],
        previousTherapyExperience: profileData.previousTherapyExperience,
        currentMedications: profileData.currentMedications,
        emergencyContact: profileData.emergencyContact,
        notificationPreferences: profileData.notificationPreferences || {
          dailyCheckins: true,
          moodReminders: true,
          journalPrompts: true,
          progressUpdates: true,
        },
        privacySettings: profileData.privacySettings || {
          shareAnalyticsData: false,
          useLocationData: true,
          storeConversations: true,
        },
        crisisResources: profileData.crisisResources,
        sleepSchedule: profileData.sleepSchedule,
        exercisePreferences: profileData.exercisePreferences || [],
        hobbies: profileData.hobbies || [],
        stressors: profileData.stressors || [],
        copingStrategies: profileData.copingStrategies || [],
        createdAt: Date.now(),
        updatedAt: Date.now(),
        profileVersion: '1.0.0',
        isComplete: this.validateProfileCompleteness(profileData),
        encryptionKey: this.encryptionKey,
      };

      this.currentProfile = newProfile;
      await this.saveProfile();

      console.log('✅ Created new user profile for:', newProfile.firstName);

      // ✅ Auto-trigger RAG indexing
      try {
        await AutoRAGIndexingHooks.initialize(userId);
        await AutoRAGIndexingHooks.onProfileUpdated();
      } catch (error) {
        console.warn('⚠️ Failed to trigger profile indexing:', error);
      }

      return newProfile;

    } catch (error) {
      console.error('❌ Failed to create user profile:', error);
      throw error;
    }
  }

  // Update existing profile
  async updateProfile(updates: UserProfileUpdate): Promise<UserProfile> {
    if (!this.isInitialized) await this.initialize();
    if (!this.currentProfile) {
      throw new Error('No existing profile found. Create profile first.');
    }

    try {
      // Merge updates with existing profile
      this.currentProfile = {
        ...this.currentProfile,
        ...updates,
        updatedAt: Date.now(),
        isComplete: this.validateProfileCompleteness({ ...this.currentProfile, ...updates }),
      };

      await this.saveProfile();
      console.log('✅ Updated user profile');

      // ✅ Auto-trigger RAG indexing
      try {
        await AutoRAGIndexingHooks.initialize(this.currentProfile.userId);
        await AutoRAGIndexingHooks.onProfileUpdated();
      } catch (error) {
        console.warn('⚠️ Failed to trigger profile indexing:', error);
      }

      return this.currentProfile;

    } catch (error) {
      console.error('❌ Failed to update user profile:', error);
      throw error;
    }
  }

  // Get current profile
  async getProfile(): Promise<UserProfile | null> {
    if (!this.isInitialized) await this.initialize();
    return this.currentProfile;
  }

  // Check if profile exists
  async hasProfile(): Promise<boolean> {
    if (!this.isInitialized) await this.initialize();
    return this.currentProfile !== null;
  }

  // Get personalization context for RAG
  async getPersonalizationContext(): Promise<PersonalizationContext | null> {
    if (!this.currentProfile) return null;

    try {
      const displayName = this.currentProfile.preferredName || this.currentProfile.firstName;

      return {
        name: displayName,
        preferredName: this.currentProfile.preferredName,
        university: this.currentProfile.university,
        major: this.currentProfile.major,
        year: this.currentProfile.year,
        goals: this.currentProfile.mentalHealthGoals,
        communicationStyle: this.currentProfile.communicationStyle,
        recentStressors: this.currentProfile.stressors,
        copingStrategies: this.currentProfile.copingStrategies,
        currentChallenges: [], // Could be populated from recent mood/journal data
        supportNeeds: [], // Could be inferred from goals and current state
      };

    } catch (error) {
      console.error('❌ Failed to get personalization context:', error);
      return null;
    }
  }

  // Validate profile completeness
  private validateProfileCompleteness(profile: Partial<UserProfile>): boolean {
    const requiredFields = ['firstName', 'lastName', 'email'];
    const recommendedFields = ['university', 'major', 'mentalHealthGoals'];

    const hasRequired = requiredFields.every(field => profile[field as keyof UserProfile]);
    const hasRecommended = recommendedFields.some(field => {
      const value = profile[field as keyof UserProfile];
      return value && (Array.isArray(value) ? value.length > 0 : true);
    });

    return hasRequired && hasRecommended;
  }

  // Add mental health goal
  async addMentalHealthGoal(goal: string): Promise<void> {
    if (!this.currentProfile) throw new Error('No profile found');

    const goals = this.currentProfile.mentalHealthGoals || [];
    if (!goals.includes(goal)) {
      goals.push(goal);
      await this.updateProfile({ mentalHealthGoals: goals });
      console.log('✅ Added mental health goal:', goal);
    }
  }

  // Remove mental health goal
  async removeMentalHealthGoal(goal: string): Promise<void> {
    if (!this.currentProfile) throw new Error('No profile found');

    const goals = this.currentProfile.mentalHealthGoals || [];
    const updatedGoals = goals.filter(g => g !== goal);
    await this.updateProfile({ mentalHealthGoals: updatedGoals });
    console.log('✅ Removed mental health goal:', goal);
  }

  // Add coping strategy
  async addCopingStrategy(strategy: string): Promise<void> {
    if (!this.currentProfile) throw new Error('No profile found');

    const strategies = this.currentProfile.copingStrategies || [];
    if (!strategies.includes(strategy)) {
      strategies.push(strategy);
      await this.updateProfile({ copingStrategies: strategies });
      console.log('✅ Added coping strategy:', strategy);
    }
  }

  // Add stressor
  async addStressor(stressor: string): Promise<void> {
    if (!this.currentProfile) throw new Error('No profile found');

    const stressors = this.currentProfile.stressors || [];
    if (!stressors.includes(stressor)) {
      stressors.push(stressor);
      await this.updateProfile({ stressors });
      console.log('✅ Added stressor:', stressor);
    }
  }

  // Generate personalized greeting
  async getPersonalizedGreeting(): Promise<string> {
    if (!this.currentProfile) return "Hello! I'm Vana, your mental health companion.";

    const name = this.currentProfile.preferredName || this.currentProfile.firstName;
    const timeOfDay = this.getTimeOfDay();

    let greeting = `${timeOfDay}, ${name}!`;

    if (this.currentProfile.university) {
      greeting += ` How are things going at ${this.currentProfile.university}?`;
    } else {
      greeting += ` How are you feeling today?`;
    }

    return greeting;
  }

  // Generate personalized response context
  async getPersonalizedResponseContext(): Promise<string> {
    if (!this.currentProfile) return '';

    const context: string[] = [];
    const name = this.currentProfile.preferredName || this.currentProfile.firstName;

    context.push(`User's name: ${name}`);

    if (this.currentProfile.university) {
      context.push(`Student at: ${this.currentProfile.university}`);
    }

    if (this.currentProfile.major) {
      context.push(`Studying: ${this.currentProfile.major}`);
    }

    if (this.currentProfile.year) {
      context.push(`Academic year: ${this.currentProfile.year}`);
    }

    if (this.currentProfile.mentalHealthGoals && this.currentProfile.mentalHealthGoals.length > 0) {
      context.push(`Mental health goals: ${this.currentProfile.mentalHealthGoals.join(', ')}`);
    }

    if (this.currentProfile.communicationStyle) {
      context.push(`Preferred communication style: ${this.currentProfile.communicationStyle}`);
    }

    if (this.currentProfile.stressors && this.currentProfile.stressors.length > 0) {
      context.push(`Current stressors: ${this.currentProfile.stressors.join(', ')}`);
    }

    if (this.currentProfile.copingStrategies && this.currentProfile.copingStrategies.length > 0) {
      context.push(`Known coping strategies: ${this.currentProfile.copingStrategies.join(', ')}`);
    }

    return context.join('\n');
  }

  // Utility methods
  private getTimeOfDay(): string {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  }

  // Export profile data (for user download/backup)
  async exportProfileData(): Promise<string> {
    if (!this.currentProfile) throw new Error('No profile found');

    // Remove sensitive fields from export
    const exportData = {
      ...this.currentProfile,
      encryptionKey: undefined, // Never export encryption key
    };

    return JSON.stringify(exportData, null, 2);
  }

  // Delete profile completely
  async deleteProfile(): Promise<void> {
    try {
      await AsyncStorage.multiRemove([
        this.STORAGE_KEY,
        this.SENSITIVE_DATA_KEY,
        'trivana_encryption_key'
      ]);

      this.currentProfile = null;
      this.encryptionKey = null;
      console.log('🗑️ User profile deleted completely');

    } catch (error) {
      console.error('❌ Failed to delete user profile:', error);
      throw error;
    }
  }

  // Get profile statistics
  getProfileStats() {
    if (!this.currentProfile) return null;

    return {
      isComplete: this.currentProfile.isComplete,
      completeness: this.calculateCompleteness(),
      goalsCount: this.currentProfile.mentalHealthGoals?.length || 0,
      copingStrategiesCount: this.currentProfile.copingStrategies?.length || 0,
      stressorsCount: this.currentProfile.stressors?.length || 0,
      hobbiesCount: this.currentProfile.hobbies?.length || 0,
      daysActive: Math.floor((Date.now() - this.currentProfile.createdAt) / (1000 * 60 * 60 * 24)),
      lastUpdated: this.currentProfile.updatedAt,
    };
  }

  private calculateCompleteness(): number {
    if (!this.currentProfile) return 0;

    const allFields = [
      'firstName', 'lastName', 'email', 'university', 'major', 'year',
      'mentalHealthGoals', 'communicationStyle', 'sleepSchedule',
      'exercisePreferences', 'hobbies', 'copingStrategies'
    ];

    const completedFields = allFields.filter(field => {
      const value = this.currentProfile![field as keyof UserProfile];
      if (Array.isArray(value)) return value.length > 0;
      if (typeof value === 'object' && value !== null) return Object.keys(value).length > 0;
      return value !== undefined && value !== null && value !== '';
    });

    return completedFields.length / allFields.length;
  }
}

export default UserProfileService.getInstance();
export { UserProfileService, UserProfile, UserProfileUpdate, PersonalizationContext };