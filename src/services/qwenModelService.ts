import RNFS from 'react-native-fs';
import { Platform, AppState } from 'react-native';
import { initLlama, loadLlamaModelInfo } from 'llama.rn';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { VANA_SYSTEM_PROMPT } from '../config/vanaSystemPrompt';

export interface ModelDownloadProgress {
  bytesWritten: number;
  contentLength: number;
  progress: number;
  stage: 'downloading' | 'initializing' | 'complete' | 'error';
  error?: string;
}

export interface QwenModelConfig {
  name: string;
  url: string;
  size: number; // Size in bytes
  filename: string;
  description: string;
}

// ========================================
// MODEL COMPARISON TESTING
// ========================================
// Comment/uncomment the model you want to test

// Qwen2.5-3B-Instruct-Q4_K_M — ~1.9 GB on-device.
const QWEN_MODEL_CONFIG: QwenModelConfig = {
  name: 'Qwen2.5-3B-Instruct-Q4_K_M',
  url: 'https://huggingface.co/Qwen/Qwen2.5-3B-Instruct-GGUF/resolve/main/qwen2.5-3b-instruct-q4_k_m.gguf',
  size: 1.9 * 1024 * 1024 * 1024, // ~1.9 GB on-device
  filename: 'qwen2.5-3b-instruct-q4_k_m.gguf',
  description: 'Qwen2.5 3B Q4_K_M - Best quality model for the device RAM budget'
};

// 📝 COMMENTED OUT: Previous models tested for comparison

// Llama 3.2 1B Instruct Q8_0 - FASTEST Meta model (WINNER for emulator limits!)
/*
const QWEN_MODEL_CONFIG: QwenModelConfig = {
  name: 'Llama-3.2-1B-Instruct-Q8_0',
  url: 'https://huggingface.co/bartowski/Llama-3.2-1B-Instruct-GGUF/resolve/main/Llama-3.2-1B-Instruct-Q8_0.gguf',
  size: 1.3 * 1024 * 1024 * 1024, // ~1.3GB
  filename: 'llama-3.2-1b-instruct-q8_0.gguf',
  description: 'Llama 3.2 1B with Q8_0 quantization - Ultra-fast with 128K context, best for speed mode'
};
*/

// Qwen2.5 1.5B Instruct Q8_0 - Fast with excellent reasoning + Q8 quality
/*
const QWEN_MODEL_CONFIG: QwenModelConfig = {
  name: 'Qwen2.5-1.5B-Instruct-Q8_0',
  url: 'https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/main/qwen2.5-1.5b-instruct-q8_0.gguf',
  size: 1.7 * 1024 * 1024 * 1024, // ~1.7GB
  filename: 'qwen2.5-1.5b-instruct-q8_0.gguf',
  description: 'Qwen2.5 1.5B with Q8_0 - Best reasoning for size, fast inference, 32K context, multilingual'
};

// Phi-3 Mini 4K Instruct Q4_K_M - Microsoft's compact model with exceptional quality
const QWEN_MODEL_CONFIG: QwenModelConfig = {
  name: 'Phi-3-Mini-4K-Instruct-Q4_K_M',
  url: 'https://huggingface.co/microsoft/Phi-3-mini-4k-instruct-gguf/resolve/main/Phi-3-mini-4k-instruct-q4.gguf',
  size: 2.3 * 1024 * 1024 * 1024, // ~2.3GB
  filename: 'phi-3-mini-4k-instruct-q4.gguf',
  description: 'Microsoft Phi-3 Mini (3.8B params) - Best quality for size, exceptional empathy and reasoning'
};

// Llama 3.2 3B Instruct Q4_K_M - Latest Meta model for superior mental health conversations
const QWEN_MODEL_CONFIG: QwenModelConfig = {
  name: 'Llama-3.2-3B-Instruct-Q4_K_M',
  url: 'https://huggingface.co/bartowski/Llama-3.2-3B-Instruct-GGUF/resolve/main/Llama-3.2-3B-Instruct-Q4_K_M.gguf',
  size: 2 * 1024 * 1024 * 1024, // ~2GB estimated
  filename: 'llama-3.2-3b-instruct-q4_k_m.gguf',
  description: 'Latest Meta Llama 3.2 model for superior mental health conversations with advanced reasoning'
};
*/

class QwenModelService {
  private static instance: QwenModelService;
  private modelPath: string;
  private context: any = null;
  private isInitialized: boolean = false;
  private downloadPromise: Promise<string> | null = null;
  private initPromise: Promise<void> | null = null;
  private progressCallbacks: Set<(progress: ModelDownloadProgress) => void> = new Set();
  // Priority job queue — serializes completion calls; high-priority (chat) preempts low-priority (background)
  private _queue: Array<{
    priority: 'high' | 'low';
    label: string;
    retries: number;
    maxRetries: number;
    fn: () => Promise<any>;
    resolve: (v: any) => void;
    reject: (e: any) => void;
  }> = [];
  private _queueRunning = false;
  constructor() {
    this.modelPath = `${RNFS.DocumentDirectoryPath}/models/${QWEN_MODEL_CONFIG.filename}`;
    AppState.addEventListener('change', state => {
      if (state === 'background' || state === 'inactive') {
        this._clearQueue();
      }
    });
  }

  static getInstance(): QwenModelService {
    if (!QwenModelService.instance) {
      QwenModelService.instance = new QwenModelService();
    }
    return QwenModelService.instance;
  }

  async isModelDownloaded(): Promise<boolean> {
    try {
      const exists = await RNFS.exists(this.modelPath);
      if (!exists) return false;

      // Verify file integrity
      const stats = await RNFS.stat(this.modelPath);
      return stats.size > 100 * 1024 * 1024; // At least 100MB
    } catch (error) {
      console.error('Error checking model existence:', error);
      return false;
    }
  }

  async getModelInfo(): Promise<any> {
    try {
      const modelExists = await this.isModelDownloaded();
      if (!modelExists) {
        throw new Error('Model not found');
      }

      const modelInfo = await loadLlamaModelInfo(`file://${this.modelPath}`);
      return modelInfo;
    } catch (error) {
      console.error('Error loading model info:', error);
      throw error;
    }
  }

  subscribeToProgress(callback: (progress: ModelDownloadProgress) => void): () => void {
    this.progressCallbacks.add(callback);
    return () => this.progressCallbacks.delete(callback);
  }

  private notifyProgress(progress: ModelDownloadProgress) {
    this.progressCallbacks.forEach(callback => {
      try {
        callback(progress);
      } catch (error) {
        console.error('Error in progress callback:', error);
      }
    });
  }

  async downloadModel(): Promise<string> {
    // If already downloading, return existing promise
    if (this.downloadPromise) {
      return this.downloadPromise;
    }

    // If model already exists, return path
    const modelExists = await this.isModelDownloaded();
    if (modelExists) {
      return this.modelPath;
    }

    this.downloadPromise = this._performDownload();
    return this.downloadPromise;
  }

  private async _performDownload(): Promise<string> {
    try {
      // Ensure models directory exists
      const modelsDir = `${RNFS.DocumentDirectoryPath}/models`;
      await RNFS.mkdir(modelsDir);

      this.notifyProgress({
        bytesWritten: 0,
        contentLength: QWEN_MODEL_CONFIG.size,
        progress: 0,
        stage: 'downloading'
      });

      console.log(`🤖 Starting ${QWEN_MODEL_CONFIG.name} model download to: ${this.modelPath}`);

      // Download the model with progress tracking
      // iOS: background: true uses NSURLSession background sessions which defer downloads
      // and suppress progress callbacks. Use foreground on iOS.
      // Android: background: true uses DownloadManager which works correctly.
      const isIOS = Platform.OS === 'ios';

      const downloadResult = RNFS.downloadFile({
        fromUrl: QWEN_MODEL_CONFIG.url,
        toFile: this.modelPath,
        background: !isIOS, // Foreground on iOS for proper progress
        discretionary: false, // Never defer - user is waiting
        cacheable: false,
        progressInterval: 500, // More frequent updates (500ms)
        progressDivider: 1, // Report every update on iOS
        begin: (res) => {
          console.log(`🤖 Download started, content length: ${res.contentLength}`);
          this.notifyProgress({
            bytesWritten: 0,
            contentLength: res.contentLength > 0 ? res.contentLength : QWEN_MODEL_CONFIG.size,
            progress: 0,
            stage: 'downloading'
          });
        },
        progress: (res) => {
          const contentLen = res.contentLength > 0 ? res.contentLength : QWEN_MODEL_CONFIG.size;
          const progress = contentLen > 0 ? res.bytesWritten / contentLen : 0;

          this.notifyProgress({
            bytesWritten: res.bytesWritten,
            contentLength: contentLen,
            progress,
            stage: 'downloading'
          });

          console.log(`🤖 Download progress: ${(progress * 100).toFixed(1)}%`);
        }
      });

      const result = await downloadResult.promise;

      if (result.statusCode === 200) {
        console.log(`🤖 ${QWEN_MODEL_CONFIG.name} model downloaded successfully`);

        // Verify download integrity
        const stats = await RNFS.stat(this.modelPath);
        console.log(`🤖 Downloaded model size: ${(stats.size / 1024 / 1024).toFixed(1)}MB`);

        // Store download completion in AsyncStorage
        await AsyncStorage.setItem('qwen_model_downloaded', 'true');
        await AsyncStorage.setItem('qwen_model_path', this.modelPath);
        await AsyncStorage.setItem('qwen_model_download_date', new Date().toISOString());

        this.notifyProgress({
          bytesWritten: stats.size,
          contentLength: stats.size,
          progress: 1,
          stage: 'complete'
        });

        this.downloadPromise = null;
        return this.modelPath;
      } else {
        throw new Error(`Download failed with status code: ${result.statusCode}`);
      }
    } catch (error) {
      console.error(`🤖 Error downloading ${QWEN_MODEL_CONFIG.name} model:`, error);

      // Clean up partial download
      try {
        await RNFS.unlink(this.modelPath);
      } catch (cleanupError) {
        console.error('Error cleaning up partial download:', cleanupError);
      }

      this.notifyProgress({
        bytesWritten: 0,
        contentLength: 0,
        progress: 0,
        stage: 'error',
        error: error instanceof Error ? error.message : 'Unknown error'
      });

      this.downloadPromise = null;
      throw error;
    }
  }

  /** Write a timestamped checkpoint that survives an OOM kill (AsyncStorage). */
  private async checkpoint(label: string): Promise<void> {
    try {
      await AsyncStorage.setItem('llm_crash_checkpoint', `${label}|${Date.now()}`);
    } catch { /* best-effort */ }
  }

  async initializeModel(): Promise<void> {
    if (this.isInitialized && this.context) return;
    // Coalesce parallel callers — only one initLlama runs at a time.
    if (this.initPromise) return this.initPromise;
    this.initPromise = this._doInitialize();
    return this.initPromise;
  }

  private async _doInitialize(): Promise<void> {
    try {

      // Clean up superseded model files so they don't waste storage.
      const oldModels = [
        `${RNFS.DocumentDirectoryPath}/models/llama-3.2-1b-instruct-q4_k_m.gguf`,
        `${RNFS.DocumentDirectoryPath}/models/llama-3.2-1b-instruct-q8_0.gguf`,
        `${RNFS.DocumentDirectoryPath}/models/llama-3.2-3b-instruct-q4_k_m.gguf`,
        `${RNFS.DocumentDirectoryPath}/models/qwen2.5-1.5b-instruct-q4_k_m.gguf`,
        `${RNFS.DocumentDirectoryPath}/models/qwen2.5-1.5b-instruct-q8_0.gguf`,
        `${RNFS.DocumentDirectoryPath}/models/qwen2.5-0.5b-instruct-q4_k_m.gguf`,
        `${RNFS.DocumentDirectoryPath}/models/qwen2.5-0.5b-instruct-q8_0.gguf`,
      ];

      for (const oldModelPath of oldModels) {
        if (oldModelPath === this.modelPath) {
          // Skip the active model.
          continue;
        }

        const oldModelExists = await RNFS.exists(oldModelPath);
        if (oldModelExists) {
          const modelName = oldModelPath.split('/').pop();
          console.log(`🗑️ Removing old model: ${modelName}`);
          await RNFS.unlink(oldModelPath);
          console.log(`✅ Removed: ${modelName}`);
        }
      }

      // Ensure model is downloaded
      const modelExists = await this.isModelDownloaded();
      if (!modelExists) {
        throw new Error(`${QWEN_MODEL_CONFIG.name} model not downloaded. Please download the model first.`);
      }

      this.notifyProgress({
        bytesWritten: 0,
        contentLength: 0,
        progress: 0,
        stage: 'initializing'
      });

      console.log(`🚀 Initializing ${QWEN_MODEL_CONFIG.name} model...`);

      // Include actual file size in the checkpoint so the debug message confirms
      // which model file was found (rules out a wrong/missing file being the issue).
      const modelStats = await RNFS.stat(this.modelPath);
      const modelMB = Math.round(modelStats.size / 1024 / 1024);
      await this.checkpoint(`initLlama_before[${modelMB}MB]`);

      this.context = await initLlama({
        model: `file://${this.modelPath}`,
        use_mlock: false,
        n_ctx: 2048,
        n_gpu_layers: 0,
        ctx_shift: false,
        embedding: false,
        n_threads: 2, // Reduced from 6 to prevent thread exhaustion
        n_batch: 32,
      });

      await this.checkpoint('initLlama_after');
      this.isInitialized = true;

      console.log(`🤖 ${QWEN_MODEL_CONFIG.name} model initialized successfully`);

      // Store initialization status
      await AsyncStorage.setItem('qwen_model_initialized', 'true');
      await AsyncStorage.setItem('qwen_model_init_date', new Date().toISOString());

      this.notifyProgress({
        bytesWritten: 0,
        contentLength: 0,
        progress: 1,
        stage: 'complete'
      });

    } catch (error) {
      console.error(`🤖 Error initializing ${QWEN_MODEL_CONFIG.name} model:`, error);
      this.isInitialized = false;
      this.context = null;

      // Translate common Llama.cpp native allocator crashes into a UI-readable memory warning
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      let uiFriendlyError = errorMessage;
      if (errorMessage.toLowerCase().includes('memory') || errorMessage.toLowerCase().includes('alloc')) {
        uiFriendlyError = 'Device out of memory. Please close other apps or restart the device to load the AI model.';
        console.warn('⚠️ Llama.cpp triggered a Memory Warning. The model is too large for the currently available RAM.');
      }

      this.notifyProgress({
        bytesWritten: 0,
        contentLength: 0,
        progress: 0,
        stage: 'error',
        error: uiFriendlyError
      });

      this.initPromise = null;
      throw new Error(uiFriendlyError);
    } finally {
      this.initPromise = null;
    }
  }

  async ensureModelReady(): Promise<void> {
    // Download model if not present
    const modelExists = await this.isModelDownloaded();
    if (!modelExists) {
      await this.downloadModel();
    }

    // Initialize model if not initialized
    if (!this.isInitialized) {
      await this.initializeModel();
    }
  }

  async generateResponse(
    message: string,
    options: {
      maxTokens?: number;
      temperature?: number;
      systemPrompt?: string;
      conversationHistory?: Array<{ user: string; ai: string }>;
    } = {}
  ): Promise<{ text: string; tokens?: any; model: string }> {
    const {
      maxTokens = 300,
      temperature = 0.65,
      systemPrompt = VANA_SYSTEM_PROMPT,
      conversationHistory = [],
    } = options;

    // Build messages array with conversation history
    const messages: Array<{ role: string; content: string }> = [
      { role: 'system', content: systemPrompt },
    ];

    const recentHistory = conversationHistory.slice(-1);
    for (const exchange of recentHistory) {
      messages.push(
        { role: 'user', content: exchange.user },
        { role: 'assistant', content: exchange.ai }
      );
    }

    messages.push({ role: 'user', content: message });

    console.log(`[QwenModel] Prompt: ${messages.length} messages (${recentHistory.length} history exchanges)`);

    const stopWords = ['</s>', '<|end|>', '<|eot_id|>', '<|end_of_text|>',
      '<|im_end|>', '<|EOT|>', '<|END_OF_TURN_TOKEN|>',
      '<|end_of_turn|>', '<|endoftext|>', 'User:', 'Human:'];

    try {
      await this.ensureModelReady();

      if (!this.context) {
        throw new Error('Model not initialized');
      }

      return await this.scheduleJob('low', 'background-generate', 1, async () => {
        console.log(`🤖 Generating response with ${QWEN_MODEL_CONFIG.name} model...`);
        await this.checkpoint('completion_before');

        const result = await this.context!.completion({
          messages,
          n_predict: maxTokens,
          temperature,
          top_p: 0.9,
          top_k: 40,
          min_p: 0.05,
          repeat_penalty: 1.15,
          stop: stopWords,
          n_threads: 4,
          n_batch: 512,
          seed: -1,
        });

        await this.checkpoint('completion_after');
        console.log(`[QwenModel] Response generated (${QWEN_MODEL_CONFIG.name})`);

        // Empty text means stopCompletion() was called (preempted by chat)
        if (!result?.text?.trim()) {
          throw new Error('pre-empted');
        }

        return {
          text: result.text.trim(),
          tokens: result.timings,
          model: QWEN_MODEL_CONFIG.name,
        };
      });

    } catch (error) {
      console.error('🤖 Error generating response:', error);
      throw error;
    }
  }

  async generateStreamingResponse(
    message: string,
    onToken: (data: { token: string; text: string }) => void,
    options: {
      maxTokens?: number;
      temperature?: number;
      systemPrompt?: string;
      conversationHistory?: Array<{ user: string; ai: string }>;
    } = {}
  ): Promise<{ text: string; tokens?: any; model: string }> {
    const {
      maxTokens = 300,
      temperature = 0.65,
      systemPrompt = VANA_SYSTEM_PROMPT,
      conversationHistory = [],
    } = options;

    // Build messages array with conversation history
    const messages: Array<{ role: string; content: string }> = [
      { role: 'system', content: systemPrompt },
    ];

    const recentHistory = conversationHistory.slice(-1);
    for (const exchange of recentHistory) {
      messages.push(
        { role: 'user', content: exchange.user },
        { role: 'assistant', content: exchange.ai }
      );
    }

    messages.push({ role: 'user', content: message });

    console.log(`[QwenModel] Streaming prompt: ${messages.length} messages (${recentHistory.length} history exchanges)`);

    const stopWords = ['</s>', '<|end|>', '<|eot_id|>', '<|end_of_text|>',
      '<|im_end|>', '<|EOT|>', '<|END_OF_TURN_TOKEN|>',
      '<|end_of_turn|>', '<|endoftext|>', 'User:', 'Human:'];

    try {
      await this.ensureModelReady();

      if (!this.context) {
        throw new Error('Model not initialized');
      }

      const t0 = Date.now();

      return await this.scheduleJob('high', 'chat', 0, async () => {
        console.log(`[QwenModel] Generating streaming response...`);
        await this.checkpoint('streaming_before');

        const result = await this.context!.completion({
          messages,
          n_predict: maxTokens,
          temperature,
          top_p: 0.9,
          top_k: 40,
          min_p: 0.05,
          repeat_penalty: 1.15,
          stop: stopWords,
          n_threads: 4,
          n_batch: 512,
          seed: -1,
        }, (data: any) => {
          onToken({
            token: data.token,
            text: data.text || ''
          });
        });

        await this.checkpoint('streaming_after');
        const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
        const timings = result.timings;
        console.log(`🤖 ${QWEN_MODEL_CONFIG.name} streaming response completed in ${elapsed}s — prompt: ${timings?.prompt_n ?? '?'} tokens (${timings?.prompt_ms ?? '?'}ms), gen: ${timings?.predicted_n ?? '?'} tokens (${timings?.predicted_ms ?? '?'}ms), speed: ${timings?.predicted_per_second?.toFixed(1) ?? '?'} tok/s`);

        return {
          text: result.text.trim(),
          tokens: result.timings,
          model: QWEN_MODEL_CONFIG.name,
        };
      });

    } catch (error) {
      console.error('🤖 Error generating streaming response:', error);
      throw error;
    }
  }

  isModelInitialized(): boolean {
    return this.isInitialized && this.context !== null;
  }

  /**
   * If the model is downloaded (but not yet initialized), triggers initialization
   * and waits up to `timeoutMs` for it to become ready.
   * Does NOT trigger a download.
   */
  async waitForModelIfDownloaded(timeoutMs: number): Promise<boolean> {
    if (this.isModelInitialized()) return true;
    const isDownloaded = await this.isModelDownloaded().catch(() => false);
    if (!isDownloaded) return false;
    // Kick off initialization if not already in progress
    this.initializeModel().catch(() => {});
    const deadline = Date.now() + timeoutMs;
    while (!this.isModelInitialized() && Date.now() < deadline) {
      await new Promise(r => setTimeout(r, 500));
    }
    return this.isModelInitialized();
  }

  isContextBusy(): boolean {
    return this._isGenerating;
  }

  private _isGenerating = false;
  private _currentJobType: 'chat' | 'background' | null = null;

  /** True only while a chat streaming response is being generated. */
  isChatActive(): boolean {
    return this._currentJobType === 'chat';
  }

  /**
   * Schedules a job on the priority queue.
   * High-priority (chat) jobs jump to the front and preempt any running low-priority job.
   * Low-priority (background) jobs are re-queued once if preempted.
   */
  private scheduleJob<T>(
    priority: 'high' | 'low',
    label: string,
    maxRetries: number,
    fn: () => Promise<T>,
  ): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const job = { priority, label, retries: 0, maxRetries, fn, resolve, reject } as any;

      if (priority === 'high') {
        // Insert before any low-priority jobs already waiting
        const insertIdx = this._queue.findIndex(j => j.priority === 'low');
        if (insertIdx === -1) this._queue.push(job);
        else this._queue.splice(insertIdx, 0, job);

        // Preempt any currently running low-priority job
        if (this._queueRunning && this._currentJobType === 'background') {
          console.log(`[QwenModel] High-priority "${label}" preempting running background job`);
          this.context?.stopCompletion();
        }
      } else {
        this._queue.push(job);
      }

      this._drainQueue();
    });
  }

  private _drainQueue(): void {
    if (this._queueRunning) return;
    this._queueRunning = true;

    const run = async () => {
      while (this._queue.length > 0) {
        const job = this._queue.shift()!;
        this._isGenerating = true;
        this._currentJobType = job.priority === 'high' ? 'chat' : 'background';

        try {
          const result = await job.fn();
          job.resolve(result);
        } catch (error: any) {
          const isPreempted = error?.message === 'pre-empted';
          if (isPreempted && job.priority === 'low' && job.retries < job.maxRetries) {
            console.log(`[QwenModel] Re-queuing preempted background job "${job.label}" (retry ${job.retries + 1}/${job.maxRetries})`);
            this._queue.push({ ...job, retries: job.retries + 1 });
          } else {
            job.reject(error);
          }
        } finally {
          this._isGenerating = false;
          this._currentJobType = null;
        }
      }
      this._queueRunning = false;
    };

    run().catch(e => {
      console.error('[QwenModel] drainQueue fatal error:', e);
      this._queueRunning = false;
    });
  }

  private _clearQueue(): void {
    const dropped = this._queue.splice(0);
    dropped.forEach(job => job.reject(new Error('app-backgrounded')));
    if (this._isGenerating) {
      console.log('[QwenModel] App backgrounded — stopping active generation');
      this.context?.stopCompletion();
    }
  }

  getCurrentModel(): string {
    return QWEN_MODEL_CONFIG.name;
  }

  getModelPath(): string {
    return this.modelPath;
  }

  getModelConfig(): QwenModelConfig {
    return { ...QWEN_MODEL_CONFIG };
  }

  async getModelStatus(): Promise<{
    downloaded: boolean;
    initialized: boolean;
    modelPath: string;
    modelSize?: number;
    downloadDate?: string;
    initDate?: string;
  }> {
    try {
      const downloaded = await this.isModelDownloaded();
      let modelSize;

      if (downloaded) {
        try {
          const stats = await RNFS.stat(this.modelPath);
          modelSize = stats.size;
        } catch (error) {
          console.error('Error getting model size:', error);
        }
      }

      const downloadDate = await AsyncStorage.getItem('qwen_model_download_date');
      const initDate = await AsyncStorage.getItem('qwen_model_init_date');

      return {
        downloaded,
        initialized: this.isInitialized,
        modelPath: this.modelPath,
        modelSize,
        downloadDate: downloadDate || undefined,
        initDate: initDate || undefined
      };
    } catch (error) {
      console.error('Error getting model status:', error);
      return {
        downloaded: false,
        initialized: false,
        modelPath: this.modelPath
      };
    }
  }

  async cleanupModel(): Promise<void> {
    try {
      // Cleanup context
      if (this.context) {
        // Note: llama.rn doesn't have explicit cleanup method in the docs
        // The context should be automatically cleaned up when app closes
        this.context = null;
      }

      this.isInitialized = false;

      // Remove model file
      const exists = await RNFS.exists(this.modelPath);
      if (exists) {
        await RNFS.unlink(this.modelPath);
        console.log('🤖 Model file deleted');
      }

      // Clear AsyncStorage
      await AsyncStorage.multiRemove([
        'qwen_model_downloaded',
        'qwen_model_path',
        'qwen_model_download_date',
        'qwen_model_initialized',
        'qwen_model_init_date'
      ]);

      console.log('🤖 Model cleanup completed');
    } catch (error) {
      console.error('Error during model cleanup:', error);
      throw error;
    }
  }
}

export default QwenModelService.getInstance();