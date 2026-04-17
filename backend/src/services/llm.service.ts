import config from '../config';
import logger from '../utils/logger';
import { DemoLLMService } from './demo-llm.service';
import { validateLLMBaseUrl } from '../utils/llm-url';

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

interface ChatCompletionOptions {
  /** Enable web search for providers that support it (OpenAI, Anthropic). */
  webSearch?: boolean;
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
  anthropic: 'claude-sonnet-4-6',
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
   *
   * When options.webSearch is true, the request includes a web search tool
   * so the model can look up real-time information (OpenAI and Anthropic only;
   * silently ignored for Ollama / local models).
   */
  static async chatCompletion(
    llmConfig: LLMConfig,
    messages: ChatMessage[],
    options?: ChatCompletionOptions,
  ): Promise<LLMResponse> {
    if (config.demoMode) {
      return DemoLLMService.fakeCompletion(messages);
    }

    const provider = llmConfig.provider.toLowerCase();
    const model = llmConfig.model || DEFAULT_MODELS[provider] || '';
    const configuredBaseUrl = llmConfig.baseUrl || DEFAULT_BASE_URLS[provider] || '';
    const baseUrl = configuredBaseUrl ? await validateLLMBaseUrl(configuredBaseUrl, provider) : '';
    const webSearch = options?.webSearch ?? false;

    if (webSearch) {
      logger.info(`[LLM] Web search enabled for provider=${provider}, model=${model}`);
    }

    switch (provider) {
      case 'openai':
        if (webSearch) {
          return LLMService.openaiResponsesCompletion(baseUrl, llmConfig.apiKey, model, messages);
        }
        return LLMService.openaiCompletion(baseUrl, llmConfig.apiKey, model, messages);
      case 'anthropic':
        return LLMService.anthropicCompletion(baseUrl, llmConfig.apiKey, model, messages, webSearch);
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
   * OpenAI Responses API with web search tool.
   * Uses /v1/responses instead of /v1/chat/completions to enable
   * built-in tools like web_search.
   */
  private static async openaiResponsesCompletion(
    baseUrl: string,
    apiKey: string,
    model: string,
    messages: ChatMessage[],
  ): Promise<LLMResponse> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 90000); // longer timeout for web search

    try {
      // The Responses API uses "input" instead of "messages", and accepts
      // the same {role, content} format for multi-turn input.
      const input = messages.map(m => ({
        role: m.role === 'system' ? 'developer' as const : m.role,
        content: m.content,
      }));

      // Strip /v1 suffix if present, since we append /v1/responses ourselves
      const normalizedBase = baseUrl.replace(/\/v1\/?$/, '');

      const response = await fetch(`${normalizedBase}/v1/responses`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          input,
          tools: [{ type: 'web_search' }],
          temperature: 0.3,
          max_output_tokens: 1024,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errorText = await response.text().catch(() => 'Unknown error');
        throw new Error(`OpenAI Responses API error (${response.status}): ${errorText}`);
      }

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const data: any = await response.json();

      // Log web search activity from the Responses API output
      if (Array.isArray(data.output)) {
        const searchCalls = data.output.filter((item: any) => item.type === 'web_search_call');
        if (searchCalls.length > 0) {
          for (const call of searchCalls) {
            const status = call.status || 'unknown';
            const action = call.action;
            const queries = action?.type === 'search' && Array.isArray(action.queries)
              ? action.queries.join(', ')
              : undefined;
            logger.info(`[OpenAI web search] status=${status}${queries ? `, queries="${queries}"` : ''}`);
          }
          logger.info(`[OpenAI web search] ${searchCalls.length} search(es) performed for model=${model}`);
        } else {
          logger.info(`[OpenAI web search] model=${model} did not invoke web search`);
        }
      }

      // The Responses API provides a convenience field `output_text` with the
      // concatenated text from all message output items.
      if (data.output_text) {
        return { content: data.output_text };
      }

      // Fallback: iterate output items looking for message content
      if (Array.isArray(data.output)) {
        for (const item of data.output) {
          if (item.type === 'message' && Array.isArray(item.content)) {
            for (const block of item.content) {
              if (block.type === 'output_text' && block.text) {
                return { content: block.text };
              }
            }
          }
        }
      }

      throw new Error('Empty response from OpenAI Responses API');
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
    webSearch = false,
  ): Promise<LLMResponse> {
    const controller = new AbortController();
    // Longer timeout when web search is enabled since the API performs searches
    const timeout = setTimeout(() => controller.abort(), webSearch ? 90000 : 60000);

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
      if (webSearch) {
        body.tools = [{ type: 'web_search_20250305', name: 'web_search', max_uses: 3 }];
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

      // When web search is enabled, the content array may contain mixed block
      // types (server_tool_use, web_search_tool_result, text). We extract and
      // concatenate all text blocks.
      if (webSearch && Array.isArray(data.content)) {
        // Log web search activity from the response blocks
        const searchUses = data.content.filter((b: any) => b.type === 'server_tool_use' && b.name === 'web_search');
        const searchResults = data.content.filter((b: any) => b.type === 'web_search_tool_result');
        if (searchUses.length > 0) {
          for (const use of searchUses) {
            const query = use.input?.query;
            logger.info(`[Anthropic web search] query="${query || 'unknown'}"`);
          }
          const resultCount = searchResults.reduce((sum: number, r: any) => {
            return sum + (Array.isArray(r.content) ? r.content.filter((c: any) => c.type === 'web_search_result').length : 0);
          }, 0);
          logger.info(`[Anthropic web search] ${searchUses.length} search(es), ${resultCount} result(s) returned for model=${model}`);
        } else {
          logger.info(`[Anthropic web search] model=${model} did not invoke web search`);
        }

        const textParts: string[] = [];
        for (const block of data.content) {
          if (block.type === 'text' && block.text) {
            textParts.push(block.text);
          }
        }
        const content = textParts.join('');
        if (!content) {
          throw new Error('Empty response from Anthropic API');
        }
        return { content };
      }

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
