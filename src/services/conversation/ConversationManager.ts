import { ConversationContext, Message, AIPersonality } from '../../types';
import { OpenAIService, OpenAIResponse } from './OpenAIService';
import { PromptGenerator, GeneratedPrompt } from './PromptGenerator';
import {
  PersonalityController,
  PersonalityAdjustment,
} from './PersonalityController';

export interface ConversationResponse {
  content: string;
  shouldContinue: boolean;
  shouldFollowUp: boolean;
  followUpDelay?: number;
  conversationState: 'active' | 'concluded' | 'paused';
}

export interface ConversationManagerConfig {
  openaiApiKey: string;
  openaiModel?: string;
}

export class ConversationManager {
  private openaiService: OpenAIService;
  private promptGenerator: PromptGenerator;
  private personalityController: PersonalityController;

  constructor(config: ConversationManagerConfig) {
    this.openaiService = new OpenAIService({
      apiKey: config.openaiApiKey,
      model: config.openaiModel || 'gpt-4',
    });
    this.promptGenerator = new PromptGenerator();
    this.personalityController = new PersonalityController();
  }

  /**
   * Generate a daily prompt for a user
   */
  async generateDailyPrompt(
    context: ConversationContext
  ): Promise<GeneratedPrompt> {
    return this.promptGenerator.generateDailyPrompt(context);
  }

  /**
   * Process an incoming user message and generate an appropriate response
   */
  async processUserMessage(
    context: ConversationContext,
    userMessage: string
  ): Promise<ConversationResponse> {
    try {
      // Update conversation context with user message
      const updatedContext = this.addMessageToContext(
        context,
        userMessage,
        'user'
      );

      // Check if conversation should be concluded
      const shouldConclude = this.shouldConcludeConversation(updatedContext);
      if (shouldConclude) {
        return this.concludeConversation(updatedContext);
      }

      // Get personality-based adjustments
      const personalityAdjustment =
        this.personalityController.getPersonalityAdjustment(
          updatedContext.userPreferences.aiPersonality,
          userMessage,
          updatedContext.conversationHistory.length
        );

      // Generate AI response
      const aiResponse = await this.generateAIResponse(updatedContext);

      // Apply personality adjustments to the response
      const adjustedResponse = this.personalityController.adjustResponseTone(
        aiResponse.content,
        updatedContext.userPreferences.aiPersonality,
        userMessage
      );

      // Determine if we should ask a follow-up question
      const shouldFollowUp =
        personalityAdjustment.shouldFollowUp &&
        !this.promptGenerator.shouldConcludeConversation(
          updatedContext.conversationHistory
        );

      return {
        content: adjustedResponse,
        shouldContinue: true,
        shouldFollowUp,
        followUpDelay: personalityAdjustment.followUpDelay,
        conversationState: 'active',
      };
    } catch (error) {
      console.error('Error processing user message:', error);
      return this.handleError(context);
    }
  }

  /**
   * Generate a follow-up question based on the last user message
   */
  async generateFollowUpQuestion(
    context: ConversationContext,
    lastUserMessage: Message
  ): Promise<string> {
    return this.promptGenerator.generateFollowUpQuestion(
      lastUserMessage,
      context.userPreferences.aiPersonality
    );
  }

  /**
   * Test the conversation system
   */
  async testSystem(): Promise<boolean> {
    try {
      return await this.openaiService.testConnection();
    } catch (error) {
      console.error('Conversation system test failed:', error);
      return false;
    }
  }

  /**
   * Add a message to the conversation context
   */
  private addMessageToContext(
    context: ConversationContext,
    content: string,
    sender: 'user' | 'bot'
  ): ConversationContext {
    const newMessage: Message = {
      id: `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      conversationId: context.conversationHistory[0]?.conversationId || 'temp',
      content,
      sender,
      timestamp: new Date(),
      messageType: sender === 'user' ? 'response' : 'followup',
      createdAt: new Date(),
    };

    return {
      ...context,
      conversationHistory: [...context.conversationHistory, newMessage],
    };
  }

  /**
   * Generate AI response using OpenAI service
   */
  private async generateAIResponse(
    context: ConversationContext
  ): Promise<OpenAIResponse> {
    const systemPrompt = this.promptGenerator.generateSystemPrompt(
      context.userPreferences.aiPersonality
    );

    return await this.openaiService.generateResponse(context, systemPrompt);
  }

  /**
   * Check if conversation should be concluded
   */
  private shouldConcludeConversation(context: ConversationContext): boolean {
    const { conversationHistory, userPreferences } = context;

    if (conversationHistory.length === 0) return false;

    const lastUserMessage = conversationHistory
      .filter(m => m.sender === 'user')
      .slice(-1)[0];

    if (!lastUserMessage) return false;

    // Check using prompt generator's natural conclusion detection
    if (this.promptGenerator.shouldConcludeConversation(conversationHistory)) {
      return true;
    }

    // Check using personality controller's conclusion logic
    return this.personalityController.shouldConcludeConversation(
      userPreferences.aiPersonality,
      conversationHistory.length,
      lastUserMessage.content
    );
  }

  /**
   * Conclude the conversation with an appropriate message
   */
  private concludeConversation(
    context: ConversationContext
  ): ConversationResponse {
    const conclusionMessage = this.personalityController.getConclusionMessage(
      context.userPreferences.aiPersonality
    );

    return {
      content: conclusionMessage,
      shouldContinue: false,
      shouldFollowUp: false,
      conversationState: 'concluded',
    };
  }

  /**
   * Handle errors gracefully
   */
  private handleError(context: ConversationContext): ConversationResponse {
    const errorMessages = [
      "I'm having trouble processing that right now. Can you try again?",
      "Sorry, I'm experiencing some technical difficulties. Let's try that again.",
      "I'm not able to respond properly at the moment. Please try again in a few minutes.",
    ];

    const randomMessage =
      errorMessages[Math.floor(Math.random() * errorMessages.length)];

    return {
      content: randomMessage,
      shouldContinue: true,
      shouldFollowUp: false,
      conversationState: 'active',
    };
  }

  /**
   * Create a conversation context for testing
   */
  createTestContext(
    userId: string,
    aiPersonality: AIPersonality,
    conversationHistory: Message[] = []
  ): ConversationContext {
    return {
      userId,
      conversationHistory,
      userPreferences: {
        timeZone: 'America/New_York',
        preferredTimeWindow: { start: '09:00', end: '21:00' },
        questionCategories: ['reflection', 'gratitude', 'goals'],
        followUpEnabled: true,
        emailSummaryEnabled: true,
        aiPersonality,
      },
      conversationState: 'active',
    };
  }
}
