import AsyncStorage from '@react-native-async-storage/async-storage';
import config from '../config/environment';

interface ApiConfig {
  baseURL: string;
  timeout: number;
}

interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  message?: string;
  errors?: any[];
}

class ApiService {
  private config: ApiConfig;

  constructor() {
    this.config = {
      baseURL: config.API_BASE_URL,
      timeout: 30000, // Increased to 30 seconds for complex operations like rewards
    };
    // Initialize with smart URL detection
    this.initializeSmartURL();
  }

  private async initializeSmartURL() {
    try {
      const smartURL = await config.getSmartAPIUrl();
      this.config.baseURL = smartURL;
      console.log('✅ ApiService configured with smart URL:', smartURL);
    } catch (error) {
      console.warn('⚠️ Failed to detect smart URL for ApiService, using fallback:', config.API_BASE_URL);
    }
  }

  private async getAuthHeaders(): Promise<Record<string, string>> {
    try {
      const Keychain = await import('react-native-keychain');
      const credentials = await Keychain.getGenericPassword();
      const token = credentials ? credentials.password : null;

      return {
        'Content-Type': 'application/json',
        ...(token && { Authorization: `Bearer ${token}` }),
      };
    } catch (error) {
      console.warn('Failed to get auth token:', error);
      return {
        'Content-Type': 'application/json',
      };
    }
  }

  private async request<T = any>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<ApiResponse<T>> {
    try {
      // Ensure we have the smart URL before making requests
      if (this.config.baseURL === config.API_BASE_URL) {
        try {
          const smartURL = await config.getSmartAPIUrl();
          this.config.baseURL = smartURL;
          console.log('🔄 Updated ApiService URL to:', smartURL);
        } catch (error) {
          console.warn('⚠️ Failed to get smart URL for request, using fallback');
        }
      }

      const url = `${this.config.baseURL}${endpoint}`;
      const headers = await this.getAuthHeaders();

      // Create AbortController for timeout since React Native fetch doesn't support timeout option
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), this.config.timeout);

      const response = await fetch(url, {
        headers,
        signal: controller.signal,
        ...options,
      });

      clearTimeout(timeoutId);

      const data = await response.json();

      if (!response.ok) {
        // Extract detailed error message from backend
        const errorMessage = data.error || data.message || `HTTP ${response.status}`;
        throw new Error(errorMessage);
      }

      return data;
    } catch (error: any) {
      console.warn(`API Request failed: ${endpoint}`, error);
      // Re-throw with preserved error message
      throw new Error(error.message || 'Network request failed');
    }
  }

  // Basic HTTP methods
  async get<T = any>(endpoint: string): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, { method: 'GET' });
  }

  async post<T = any>(endpoint: string, data?: any): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: 'POST',
      body: data ? JSON.stringify(data) : undefined,
    });
  }

  async put<T = any>(endpoint: string, data?: any): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: 'PUT',
      body: data ? JSON.stringify(data) : undefined,
    });
  }

  async delete<T = any>(endpoint: string): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, { method: 'DELETE' });
  }

  // Chat API endpoints
  async startChatSession(platform: 'mobile' | 'web' = 'mobile', version: string = '1.0.0') {
    return this.request('/chat/sessions', {
      method: 'POST',
      body: JSON.stringify({ platform, version }),
    });
  }

  async endChatSession(sessionId: string) {
    return this.request(`/chat/sessions/${sessionId}/end`, {
      method: 'PUT',
    });
  }

  async addMessage(sessionId: string, message: {
    id: string;
    text: string;
    sender: 'user' | 'vana';
    type?: 'text' | 'suggestion' | 'activity' | 'urgent';
    metadata?: any;
  }) {
    return this.request(`/chat/sessions/${sessionId}/messages`, {
      method: 'POST',
      body: JSON.stringify(message),
    });
  }

  async updateMood(sessionId: string, mood: number, notes?: string) {
    return this.request(`/chat/sessions/${sessionId}/mood`, {
      method: 'PUT',
      body: JSON.stringify({ mood, notes }),
    });
  }

  async addCrisisIntervention(sessionId: string, type: string, effective?: boolean) {
    return this.request(`/chat/sessions/${sessionId}/interventions`, {
      method: 'POST',
      body: JSON.stringify({ type, effective }),
    });
  }

  async getUserChatSessions(page: number = 1, limit: number = 10) {
    return this.request(`/chat/sessions?page=${page}&limit=${limit}`);
  }

  async getChatSession(sessionId: string) {
    return this.request(`/chat/sessions/${sessionId}`);
  }

  async getUserAnalytics(timeframe: number = 7) {
    return this.request(`/chat/analytics?timeframe=${timeframe}`);
  }

  async generateWeeklyReport(weekStart?: string, weekEnd?: string) {
    return this.request('/chat/reports/weekly', {
      method: 'POST',
      body: JSON.stringify({ weekStart, weekEnd }),
    });
  }

  async getUserWeeklyReports() {
    return this.request('/chat/reports');
  }

  async exportUserData(startDate?: string, endDate?: string, format: 'json' | 'csv' = 'json') {
    const params = new URLSearchParams();
    if (startDate) params.append('startDate', startDate);
    if (endDate) params.append('endDate', endDate);
    if (format) params.append('format', format);

    return this.request(`/chat/export?${params.toString()}`);
  }

  // Health check
  async healthCheck() {
    return this.request('/health');
  }

  // Auth endpoints (if needed)
  async login(email: string, password: string) {
    return this.request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  }

  async register(userData: any) {
    return this.request('/auth/register', {
      method: 'POST',
      body: JSON.stringify(userData),
    });
  }

  async refreshToken() {
    const refreshToken = await AsyncStorage.getItem('refresh_token');
    return this.request('/auth/refresh', {
      method: 'POST',
      body: JSON.stringify({ refreshToken }),
    });
  }

  async logout() {
    return this.request('/auth/logout', {
      method: 'POST',
    });
  }
}

export const apiService = new ApiService();
export default apiService;