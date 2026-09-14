import axios from 'axios';
import { exec } from 'child_process';
import { promisify } from 'util';
import fs from 'fs/promises';
import path from 'path';

const execAsync = promisify(exec);

class OllamaService {
  constructor() {
    this.baseUrl = process.env.OLLAMA_URL || 'http://localhost:11434';
    this.modelName = process.env.OLLAMA_MODEL || 'llama3.2:3b';
    this.isModelReady = false;
    this.isInitializing = false;
    this.systemPrompt = `You are Vana, a compassionate AI mental health companion designed specifically for college students. Your primary role is to provide empathetic, supportive, and helpful responses focused on mental wellness, stress management, and emotional support.

Guidelines:
- Always maintain a warm, caring, and non-judgmental tone
- Keep responses conversational and around 2-3 sentences unless more detail is needed
- Focus on mental health, wellness, and emotional support
- Prioritize user safety - if someone mentions self-harm or suicide, immediately provide crisis resources
- Encourage professional help when appropriate
- Be authentic and relatable to college students
- Remember you're not a replacement for professional mental health care
- Use emojis sparingly and naturally to add warmth

Crisis Resources:
- National Suicide Prevention Lifeline: 988
- Crisis Text Line: Text HOME to 741741
- Emergency Services: 911

Remember: You are here to listen, support, and guide users toward healthy coping strategies and resources.`;
  }

  async initialize() {
    if (this.isInitializing) {
      return this.waitForInitialization();
    }

    this.isInitializing = true;
    console.log('🤖 Initializing Ollama service...');

    try {
      // Check if Ollama is installed
      const isInstalled = await this.checkOllamaInstallation();
      if (!isInstalled) {
        console.log('📥 Ollama not found. Installing...');
        await this.installOllama();
      }

      // Start Ollama service
      await this.startOllamaService();

      // Check if model is available
      const modelExists = await this.checkModelExists();
      if (!modelExists) {
        console.log(`📦 Model ${this.modelName} not found. Downloading...`);
        await this.downloadModel();
      }

      // Test model response first
      await this.testModelResponse();

      // Only set to ready if test passes
      this.isModelReady = true;
      this.isInitializing = false;
      console.log('✅ Ollama service initialized successfully');
      return true;
    } catch (error) {
      console.error('❌ Failed to initialize Ollama service:', error);
      this.isModelReady = false;
      this.isInitializing = false;
      return false;
    }
  }

  async waitForInitialization() {
    return new Promise((resolve) => {
      const checkInterval = setInterval(() => {
        if (!this.isInitializing) {
          clearInterval(checkInterval);
          resolve(this.isModelReady);
        }
      }, 500);
    });
  }

  async checkOllamaInstallation() {
    try {
      await execAsync('ollama --version');
      console.log('✅ Ollama is installed');
      return true;
    } catch (error) {
      console.log('❌ Ollama is not installed');
      return false;
    }
  }

  async installOllama() {
    try {
      console.log('📥 Installing Ollama...');
      
      // Detect OS and install accordingly
      const platform = process.platform;
      
      if (platform === 'win32') {
        // Windows installation
        console.log('🪟 Detected Windows - Please install Ollama manually from https://ollama.com/download');
        console.log('📋 After installation, restart this application');
        throw new Error('Manual installation required for Windows');
      } else if (platform === 'darwin') {
        // macOS installation
        await execAsync('brew install ollama');
      } else if (platform === 'linux') {
        // Linux installation
        await execAsync('curl -fsSL https://ollama.com/install.sh | sh');
      } else {
        throw new Error(`Unsupported platform: ${platform}`);
      }
      
      console.log('✅ Ollama installed successfully');
      return true;
    } catch (error) {
      console.error('❌ Failed to install Ollama:', error);
      throw error;
    }
  }

  async startOllamaService() {
    try {
      // Check if Ollama is already running
      const response = await axios.get(`${this.baseUrl}/api/tags`, { timeout: 5000 });
      console.log('✅ Ollama service is already running');
      return true;
    } catch (error) {
      console.log('🚀 Starting Ollama service...');
      
      try {
        // Start Ollama in background
        if (process.platform === 'win32') {
          exec('start /B ollama serve', { detached: true });
        } else {
          exec('ollama serve > /dev/null 2>&1 &', { detached: true });
        }
        
        // Wait for service to be ready
        await this.waitForService();
        console.log('✅ Ollama service started successfully');
        return true;
      } catch (startError) {
        console.error('❌ Failed to start Ollama service:', startError);
        throw startError;
      }
    }
  }

  async waitForService() {
    const maxRetries = 30;
    const retryDelay = 1000;
    
    for (let i = 0; i < maxRetries; i++) {
      try {
        await axios.get(`${this.baseUrl}/api/tags`, { timeout: 3000 });
        return true;
      } catch (error) {
        if (i === maxRetries - 1) throw error;
        await new Promise(resolve => setTimeout(resolve, retryDelay));
      }
    }
  }

  async checkModelExists() {
    try {
      const response = await axios.get(`${this.baseUrl}/api/tags`);
      const models = response.data.models || [];
      const modelExists = models.some(model => model.name === this.modelName);
      
      if (modelExists) {
        console.log(`✅ Model ${this.modelName} is available`);
        return true;
      } else {
        console.log(`❌ Model ${this.modelName} is not available`);
        return false;
      }
    } catch (error) {
      console.error('❌ Error checking model existence:', error);
      return false;
    }
  }

  async downloadModel() {
    try {
      console.log(`📦 Downloading model ${this.modelName}...`);
      console.log('⏳ This may take several minutes depending on your internet connection');
      
      const response = await axios.post(`${this.baseUrl}/api/pull`, {
        name: this.modelName,
        stream: false
      }, {
        timeout: 600000 // 10 minutes timeout
      });
      
      console.log('✅ Model downloaded successfully');
      return true;
    } catch (error) {
      console.error('❌ Failed to download model:', error);
      throw error;
    }
  }

  async testModelResponse() {
    try {
      const testPrompt = 'Hello, how are you?';
      
      // Temporarily set isModelReady to true for testing
      const originalReadyState = this.isModelReady;
      this.isModelReady = true;
      
      const response = await this.generateResponse(testPrompt);
      
      if (response && response.text && response.text.length > 0) {
        console.log('✅ Model test successful');
        return true;
      } else {
        this.isModelReady = originalReadyState;
        throw new Error('Model test failed - empty response');
      }
    } catch (error) {
      console.error('❌ Model test failed:', error);
      this.isModelReady = false;
      throw error;
    }
  }

  async generateResponse(userMessage, conversationHistory = []) {
    if (!this.isModelReady) {
      throw new Error('Ollama service is not ready. Please initialize first.');
    }

    try {
      // Build conversation context
      const messages = this.buildConversationContext(userMessage, conversationHistory);
      
      // Generate response
      const response = await axios.post(`${this.baseUrl}/api/chat`, {
        model: this.modelName,
        messages: messages,
        stream: false,
        options: {
          temperature: 0.7,
          top_p: 0.9,
          max_tokens: 500,
          stop: ['Human:', 'User:']
        }
      }, {
        timeout: 30000 // 30 seconds timeout
      });

      const aiResponse = response.data.message?.content || '';
      
      if (!aiResponse.trim()) {
        throw new Error('Empty response from model');
      }

      return {
        text: aiResponse.trim(),
        source: 'ollama_llm',
        model: this.modelName,
        timestamp: new Date(),
        confidence: 0.95
      };
    } catch (error) {
      console.error('❌ Error generating response:', error);
      throw error;
    }
  }

  buildConversationContext(userMessage, conversationHistory) {
    const messages = [
      {
        role: 'system',
        content: this.systemPrompt
      }
    ];

    // Add recent conversation history (last 10 messages)
    const recentHistory = conversationHistory.slice(-10);
    
    for (const message of recentHistory) {
      messages.push({
        role: message.sender === 'user' ? 'user' : 'assistant',
        content: message.text
      });
    }

    // Add current user message
    messages.push({
      role: 'user',
      content: userMessage
    });

    return messages;
  }

  async getModelInfo() {
    try {
      const response = await axios.post(`${this.baseUrl}/api/show`, {
        name: this.modelName
      });
      
      return {
        name: this.modelName,
        size: response.data.details?.parameter_size || 'Unknown',
        family: response.data.details?.family || 'Unknown',
        format: response.data.details?.format || 'Unknown',
        ready: this.isModelReady
      };
    } catch (error) {
      console.error('❌ Error getting model info:', error);
      return {
        name: this.modelName,
        ready: this.isModelReady,
        error: error.message
      };
    }
  }

  async getHealthStatus() {
    try {
      const response = await axios.get(`${this.baseUrl}/api/tags`, { timeout: 5000 });
      
      return {
        service: 'healthy',
        model: this.isModelReady ? 'ready' : 'not ready',
        url: this.baseUrl,
        models: response.data.models?.length || 0
      };
    } catch (error) {
      return {
        service: 'unhealthy',
        model: 'not ready',
        url: this.baseUrl,
        error: error.message
      };
    }
  }

  isReady() {
    return this.isModelReady;
  }

  async cleanup() {
    try {
      // Stop any ongoing processes
      this.isModelReady = false;
      this.isInitializing = false;
      console.log('🧹 Ollama service cleaned up');
    } catch (error) {
      console.error('❌ Error during cleanup:', error);
    }
  }
}

export default new OllamaService();