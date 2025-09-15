import OpenAI from 'openai';
import { ConversationContext, AIPersonality } from '../../types';

export interface OpenAIServiceConfig {
  apiKey: string;
  model?: string;
  maxTokens?: number;
  temperature?: number;
}

export interface OpenAIResponse {
  content: string;
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
}

export class OpenAIService {
  private client: OpenAI;
  private model: string;
  private defaultMaxTokens: number;

  constructor(config: OpenAIServiceConfig) {
    this.client = new OpenAI({
      apiKey: config.apiKey,
    });
    this.model = config.model || 'gpt-4';
    this.defaultMaxTokens = config.maxTokens || 500;
  }

  /**
   * Generate a response based on conversation context
   */
  async generateResponse(
    context: ConversationContext,
    systemPrompt: string
  ): Promise<OpenAIResponse> {
    try {
      const messages = this.buildMessageHistory(context, systemPrompt);
      const maxTokens = this.getMaxTokensForPersonality(
        context.userPreferences.aiPersonality
      );
      const temperature = this.getTemperatureForPersonality(
        context.userPreferences.aiPersonality
      );

      const completion = await this.client.chat.completions.create({
        model: this.model,
        messages,
        max_tokens: maxTokens,
        temperature,
      });

      const choice = completion.choices[0];
      if (!choice?.message?.content) {
        throw new Error('No response content received from OpenAI');
      }

      return {
        content: choice.message.content,
        usage: completion.usage
          ? {
              promptTokens: completion.usage.prompt_tokens,
              completionTokens: completion.usage.completion_tokens,
              totalTokens: completion.usage.total_tokens,
            }
          : undefined,
      };
    } catch (error) {
      if (error instanceof Error) {
        throw new Error(`OpenAI API error: ${error.message}`);
      }
      throw new Error('Unknown OpenAI API error');
    }
  }

  /**
   * Build message history for OpenAI API
   */
  private buildMessageHistory(
    context: ConversationContext,
    systemPrompt: string
  ): OpenAI.Chat.Completions.ChatCompletionMessageParam[] {
    const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
      {
        role: 'system',
        content: systemPrompt,
      },
    ];

    // Add recent conversation history (limit to last 10 messages to manage token usage)
    const recentMessages = context.conversationHistory.slice(-10);

    for (const message of recentMessages) {
      messages.push({
        role: message.sender === 'user' ? 'user' : 'assistant',
        content: message.content,
      });
    }

    return messages;
  }

  /**
   * Get max tokens based on AI personality response length preference
   */
  private getMaxTokensForPersonality(personality: AIPersonality): number {
    switch (personality.responseLength) {
      case 'short':
        return 150;
      case 'medium':
        return 300;
      case 'long':
        return 500;
      default:
        return this.defaultMaxTokens;
    }
  }

  /**
   * Get temperature based on AI personality conversational depth
   */
  private getTemperatureForPersonality(personality: AIPersonality): number {
    // Scale conversational depth (1-10) to temperature (0.1-0.9)
    return Math.max(0.1, Math.min(0.9, personality.conversationalDepth / 10));
  }

  /**
   * Test the OpenAI connection
   */
  async testConnection(): Promise<boolean> {
    try {
      const response = await this.client.chat.completions.create({
        model: this.model,
        messages: [{ role: 'user', content: 'Hello' }],
        max_tokens: 10,
      });
      return !!response.choices[0]?.message?.content;
    } catch (error) {
      return false;
    }
  }
}
