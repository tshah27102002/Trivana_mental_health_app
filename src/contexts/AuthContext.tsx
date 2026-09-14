import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Keychain from 'react-native-keychain';
import { authAPI } from '../services/api';
import { runNetworkDiagnostics } from '../utils/networkTest';

interface User {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  isEmailVerified: boolean;
  profileCompletionStep?: string;
  phoneNumber?: string;
  birthDate?: string;
  gender?: string;
  age?: number;
  institutionType?: string;
  institutionName?: string;
  major?: string;
  currentYear?: string;
  primaryConcerns?: string[];
  address?: {
    streetAddress?: string;
    apartmentUnit?: string;
    city?: string;
    state?: string;
    zipCode?: string;
    country?: string;
    fullAddress?: string;
    coordinates?: {
      latitude?: number;
      longitude?: number;
    };
    updatedAt?: string;
  };
  lifestyleAssessment?: any;
  communicationStyle?: string;
  notificationFrequency?: string;
  profileCompletedAt?: string;
  stressAssessment?: any;
  lastLogin?: string;
}

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  setUser: (user: User | null) => void;
  persistUserSession: (userData: User, token: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface AuthProviderProps {
  children: ReactNode;
}

const USER_STORAGE_KEY = 'user';

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isInitialized, setIsInitialized] = useState(false);

  // Check for existing authentication on app start
  useEffect(() => {
    if (!isInitialized) {
      checkExistingAuth();
    }
  }, [isInitialized]);

  const checkExistingAuth = async () => {
    // Prevent multiple simultaneous auth checks
    if (isLoading && isInitialized) {
      return;
    }

    console.log('🔍 AuthContext: Starting auth check...');
    setIsLoading(true);

    try {
      // Check if we have stored credentials
      const credentials = await Keychain.getGenericPassword();
      const storedUser = await AsyncStorage.getItem(USER_STORAGE_KEY);

      console.log('🔑 AuthContext: Credentials exist:', !!credentials);
      console.log('📱 AuthContext: Stored user exists:', !!storedUser);

      if (credentials && credentials.password && storedUser) {
        const userData = JSON.parse(storedUser);
        console.log('👤 AuthContext: Found stored user:', userData.email);

        // Optimistically restore user from local storage first
        // This prevents the login loop on slow/offline backends
        setUser(userData);

        // Verify the token is still valid by making a request
        try {
          console.log('🌐 AuthContext: Testing token validity with API call...');
          const response = await authAPI.getCurrentUser();
          console.log('✅ AuthContext: API response received:', response.success);
          if (response.success) {
            // Update with fresh data from server
            setUser(response.data.user);
            console.log('👤 AuthContext: Updated user from API');
          } else {
            // Explicit failure from server — clear auth
            console.log('❌ AuthContext: Server returned failure, clearing auth');
            await clearStoredAuth();
          }
        } catch (error: any) {
          const status = error?.response?.status;
          // Only clear auth on explicit 401 (token truly invalid/expired)
          // For network errors, timeouts, or 5xx errors — keep the user logged in
          if (status === 401) {
            console.log('🔐 AuthContext: Token rejected (401), clearing auth');
            await clearStoredAuth();
          } else {
            // Network error or server error — keep user logged in with cached data
            console.log('⚠️ AuthContext: Network/server error during auth check, keeping user logged in:', error?.message);
            // User stays set from the optimistic restore above
          }
        }
      } else {
        console.log('📱 AuthContext: No valid credentials found, staying logged out');
      }
    } catch (error) {
      console.warn('💥 AuthContext: Error checking existing auth:', error);
      // On unexpected local errors, don't clear auth — just log and continue
    } finally {
      console.log('✅ AuthContext: Auth check complete, setting loading to false');
      setIsLoading(false);
      setIsInitialized(true);
    }
  };

  const clearStoredAuth = async () => {
    try {
      await Keychain.resetGenericPassword();
      await AsyncStorage.removeItem(USER_STORAGE_KEY);
      setUser(null);
    } catch (error) {
      console.warn('Error clearing stored auth:', error);
    }
  };

  const login = async (email: string, password: string) => {
    try {
      setIsLoading(true);
      const response = await authAPI.login({ email, password });

      if (!response.success || !response.data?.user) {
        throw new Error(response.message || 'Login failed. Please try again.');
      }

      const userData = response.data.user;
      setUser(userData);
      await AsyncStorage.setItem(USER_STORAGE_KEY, JSON.stringify(userData));
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    try {
      // Note: ML Data Collection cleanup is now handled by UnifiedMLFeaturesContext

      // Call logout API
      await authAPI.logout();
    } catch (error) {
      console.warn('Logout API error:', error);
    } finally {
      // Clear local storage regardless of API call success
      await clearStoredAuth();
    }
  };

  const persistUserSession = async (userData: User, token: string) => {
    try {
      // Store user data and token
      await AsyncStorage.setItem(USER_STORAGE_KEY, JSON.stringify(userData));
      await Keychain.setGenericPassword(userData.email, token);
      setUser(userData);

      // Note: ML Data Collection is now initialized by UnifiedMLFeaturesContext in MainNavigator
    } catch (error) {
      console.warn('Error persisting user session:', error);
      throw error;
    }
  };

  const isAuthenticated = !!user;

  const value: AuthContextType = {
    user,
    isLoading,
    isAuthenticated,
    login,
    logout,
    setUser,
    persistUserSession,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};