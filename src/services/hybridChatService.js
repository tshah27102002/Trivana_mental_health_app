import qwenModelService from './qwenModelService';

class HybridChatService {
  async isLocalModelAvailable() {
    try {
      return qwenModelService.isModelInitialized();
    } catch (error) {
      console.error('Error checking local model availability:', error);
      return false;
    }
  }

  async generateResponse(userMessage, options = {}) {
    const {
      preferLocalModel = true,
      forceLocalModel = false,
      modelReadyOverride = null,
      enableStreaming = false,
      onToken = null,
      maxTokens = 1536,
      temperature = 0.7,
      conversationHistory = null,
      systemPrompt = null
    } = options;

    try {
      const localModelAvailable = modelReadyOverride !== null ? modelReadyOverride : await this.isLocalModelAvailable();
      const useLocalModel = (preferLocalModel || forceLocalModel) && localModelAvailable;

      let response;

      if (useLocalModel) {
        console.log('[HybridChat] Using local LLM for response generation');

        if (enableStreaming && onToken) {
          response = await qwenModelService.generateStreamingResponse(
            userMessage,
            (tokenData) => {
              onToken({
                token: tokenData.token,
                text: tokenData.text
              });
            },
            {
              maxTokens,
              temperature,
              ...(conversationHistory && { conversationHistory }),
              ...(systemPrompt && { systemPrompt }),
            }
          );
        } else {
          response = await qwenModelService.generateResponse(userMessage, {
            maxTokens,
            temperature,
            ...(conversationHistory && { conversationHistory }),
            ...(systemPrompt && { systemPrompt }),
          });
        }

        return {
          id: Date.now().toString(),
          content: response.text,
          sender: 'vana',
          timestamp: new Date(),
          type: 'text',
          source: 'qwen2.5_llm',
          model: response.model,
          tokens: response.tokens
        };

      } else {
        // Model not initialized yet — ensure it's downloaded and initialized.
        // ensureModelReady() handles both download and initLlama in one call.
        // Note: initLlama for a 2+ GB model can take 30-120s; the UI typing
        // indicator will show during this time.
        console.log('[HybridChat] Local model not ready, calling ensureModelReady...');

        try {
          await qwenModelService.ensureModelReady();

          if (await qwenModelService.isModelInitialized()) {
            console.log('[HybridChat] Model ready, generating response...');

            let initResponse;
            if (enableStreaming && onToken) {
              initResponse = await qwenModelService.generateStreamingResponse(
                userMessage,
                (tokenData) => {
                  onToken({
                    token: tokenData.token,
                    text: tokenData.text
                  });
                },
                {
                  maxTokens,
                  temperature,
                  ...(conversationHistory && { conversationHistory }),
                  ...(systemPrompt && { systemPrompt }),
                }
              );
            } else {
              initResponse = await qwenModelService.generateResponse(userMessage, {
                maxTokens,
                temperature,
                ...(conversationHistory && { conversationHistory }),
                ...(systemPrompt && { systemPrompt }),
              });
            }

            return {
              id: Date.now().toString(),
              content: initResponse.text,
              sender: 'vana',
              timestamp: new Date(),
              type: 'text',
              source: 'qwen2.5_llm_initialized',
              model: initResponse.model,
              tokens: initResponse.tokens
            };
          } else {
            throw new Error('Model initialization failed');
          }
        } catch (initError) {
          console.error('[HybridChat] Failed to ensure model ready:', initError);
          throw new Error(`AI model not available: ${initError.message}`);
        }
      }

    } catch (error) {
      console.error('[HybridChat] Error generating response:', error);
      throw new Error(`Failed to generate AI model response: ${error.message}`);
    }
  }

  async generateStreamingResponse(userMessage, onToken, options = {}) {
    return this.generateResponse(userMessage, {
      ...options,
      enableStreaming: true,
      onToken
    });
  }
}

// Export singleton instance
export default new HybridChatService();
