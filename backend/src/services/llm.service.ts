import logger from '../utils/logger';

export interface LLMConfig {
  provider: string;
  apiKey: string;
  model: string;
  baseUrl?: string;
}

interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

interface LLMResponse {
  content: string;
}

const DEFAULT_BASE_URLS: Record<string, string> = {
  openai: 'https://api.openai.com/v1',
  anthropic: 'https://api.anthropic.com',
  ollama: 'http://localhost:11434',
};

const DEFAULT_MODELS: Record<string, string> = {
  openai: 'gpt-5.4-nano',
  anthropic: 'claude-sonnet-4-20250514',
  ollama: 'llama3',
};

/**
 * OpenAI models starting with o-series (o1, o3, o4-mini, etc.) and gpt-5+
 * require `max_completion_tokens` instead of `max_tokens`.
 * Older models (gpt-4o, gpt-4o-mini, gpt-4, gpt-3.5-turbo) use `max_tokens`.
 */
function useMaxCompletionTokens(model: string): boolean {
  const m = model.toLowerCase();
  // o-series models: o1, o1-mini, o1-pro, o3, o3-mini, o4-mini, etc.
  if (/^o\d/.test(m)) return true;
  // gpt-5 and above
  if (/^gpt-(\d+)/.test(m)) {
    const majorVersion = parseInt(RegExp.$1, 10);
    if (majorVersion >= 5) return true;
  }
  // gpt-4.1 series (gpt-4.1, gpt-4.1-mini, gpt-4.1-nano)
  if (/^gpt-4\.1/.test(m)) return true;
  return false;
}

export class LLMService {
  /**
   * Send a chat completion request to the configured LLM provider.
   * Uses native fetch() -- no external dependencies needed.
   */
  static async chatCompletion(config: LLMConfig, messages: ChatMessage[]): Promise<LLMResponse> {
    const provider = config.provider.toLowerCase();
    const model = config.model || DEFAULT_MODELS[provider] || '';
    const baseUrl = config.baseUrl || DEFAULT_BASE_URLS[provider] || '';

    switch (provider) {
      case 'openai':
        return LLMService.openaiCompletion(baseUrl, config.apiKey, model, messages);
      case 'anthropic':
        return LLMService.anthropicCompletion(baseUrl, config.apiKey, model, messages);
      case 'ollama':
        return LLMService.ollamaCompletion(baseUrl, model, messages);
      default:
        throw new Error(`Unsupported LLM provider: ${provider}`);
    }
  }

  /**
   * OpenAI-compatible API (also works with LM Studio, vLLM, Together, etc.)
   */
  private static async openaiCompletion(
    baseUrl: string,
    apiKey: string,
    model: string,
    messages: ChatMessage[],
  ): Promise<LLMResponse> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 60000);
    try {
      const response = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages,
          temperature: 0.3,
          ...(useMaxCompletionTokens(model)
            ? { max_completion_tokens: 1024 }
            : { max_tokens: 1024 }),
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errorText = await response.text().catch(() => 'Unknown error');
        throw new Error(`OpenAI API error (${response.status}): ${errorText}`);
      }

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const data: any = await response.json();
      const content = data.choices?.[0]?.message?.content;
      if (!content) {
        throw new Error('Empty response from OpenAI API');
      }
      return { content };
    } finally {
      clearTimeout(timeout);
    }
  }

  /**
   * Anthropic Messages API
   */
  private static async anthropicCompletion(
    baseUrl: string,
    apiKey: string,
    model: string,
    messages: ChatMessage[],
  ): Promise<LLMResponse> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 60000);

    // Anthropic uses a separate system parameter, not a system message
    const systemMsg = messages.find(m => m.role === 'system');
    const nonSystemMessages = messages.filter(m => m.role !== 'system');

    try {
      const body: Record<string, unknown> = {
        model,
        max_tokens: 1024,
        messages: nonSystemMessages.map(m => ({ role: m.role, content: m.content })),
      };
      if (systemMsg) {
        body.system = systemMsg.content;
      }

      const response = await fetch(`${baseUrl}/v1/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errorText = await response.text().catch(() => 'Unknown error');
        throw new Error(`Anthropic API error (${response.status}): ${errorText}`);
      }

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const data: any = await response.json();
      const content = data.content?.[0]?.text;
      if (!content) {
        throw new Error('Empty response from Anthropic API');
      }
      return { content };
    } finally {
      clearTimeout(timeout);
    }
  }

  /**
   * Ollama local API
   */
  private static async ollamaCompletion(
    baseUrl: string,
    model: string,
    messages: ChatMessage[],
  ): Promise<LLMResponse> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 120000); // longer timeout for local models

    try {
      const response = await fetch(`${baseUrl}/api/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          messages,
          stream: false,
          options: {
            temperature: 0.3,
          },
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errorText = await response.text().catch(() => 'Unknown error');
        throw new Error(`Ollama API error (${response.status}): ${errorText}`);
      }

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const data: any = await response.json();
      const content = data.message?.content;
      if (!content) {
        throw new Error('Empty response from Ollama API');
      }
      return { content };
    } finally {
      clearTimeout(timeout);
    }
  }

  /**
   * Validate that the LLM config has the minimum required fields.
   */
  static validateConfig(config: Partial<LLMConfig>): config is LLMConfig {
    if (!config.provider) return false;
    const provider = config.provider.toLowerCase();
    // Ollama doesn't require an API key
    if (provider !== 'ollama' && !config.apiKey) return false;
    return true;
  }

  /**
   * Get the default model for a provider.
   */
  static getDefaultModel(provider: string): string {
    return DEFAULT_MODELS[provider.toLowerCase()] || '';
  }

  /**
   * Get the default base URL for a provider.
   */
  static getDefaultBaseUrl(provider: string): string {
    return DEFAULT_BASE_URLS[provider.toLowerCase()] || '';
  }

  /**
   * Test the connection to the LLM provider with a simple request.
   */
  static async testConnection(config: LLMConfig): Promise<{ success: boolean; error?: string }> {
    try {
      const result = await LLMService.chatCompletion(config, [
        { role: 'user', content: 'Reply with exactly: OK' },
      ]);
      if (result.content) {
        return { success: true };
      }
      return { success: false, error: 'Empty response' };
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      logger.error('LLM connection test failed:', error);
      return { success: false, error: message };
    }
  }
}
