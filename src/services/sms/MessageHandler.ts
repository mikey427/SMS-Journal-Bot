import { SMSMessage, TwilioService } from './TwilioService';
import {
  ConversationManager,
  ConversationResponse,
} from '../conversation/ConversationManager';
import {
  ConversationRepository,
  MessageRepository,
} from '../../models/conversation.model';
import { UserRepository } from '../../models/user.model';
import { ConversationMemory } from '../memory/ConversationMemory';
import { ConversationContext, Conversation, Message } from '../../types';

export interface MessageHandlerOptions {
  onMessageReceived?: (message: SMSMessage) => Promise<void>;
  onMessageSent?: (message: SMSMessage) => Promise<void>;
  onError?: (error: Error) => Promise<void>;
  onConversationStateChange?: (
    conversationId: string,
    newState: 'active' | 'concluded' | 'paused'
  ) => Promise<void>;
}

export interface ConversationFlowConfig {
  maxConversationLength: number;
  shortResponseThreshold: number;
  longConversationThreshold: number;
  mentalHealthKeywords: string[];
  conversationEndSignals: string[];
}

export class MessageHandler {
  private twilioService: TwilioService;
  private conversationManager: ConversationManager;
  private conversationRepo: ConversationRepository;
  private messageRepo: MessageRepository;
  private userRepo: UserRepository;
  private conversationMemory: ConversationMemory;
  private options: MessageHandlerOptions;
  private config: ConversationFlowConfig;

  constructor(
    twilioService: TwilioService,
    conversationManager: ConversationManager,
    options: MessageHandlerOptions = {},
    config?: Partial<ConversationFlowConfig>
  ) {
    this.twilioService = twilioService;
    this.conversationManager = conversationManager;
    this.conversationRepo = new ConversationRepository();
    this.messageRepo = new MessageRepository();
    this.userRepo = new UserRepository();
    this.conversationMemory = new ConversationMemory();
    this.options = options;

    // Default configuration
    this.config = {
      maxConversationLength: 20, // Maximum number of messages in a conversation
      shortResponseThreshold: 10, // Characters threshold for short responses
      longConversationThreshold: 15, // Message count threshold for long conversations
      mentalHealthKeywords: [
        'depressed',
        'depression',
        'anxious',
        'anxiety',
        'suicidal',
        'suicide',
        'self-harm',
        'hurt myself',
        'hopeless',
        'worthless',
        'panic attack',
        'mental health',
        'therapy',
        'therapist',
        'medication',
        'stressed',
        'overwhelmed',
        'crisis',
        'emergency',
      ],
      conversationEndSignals: [
        'thanks',
        'thank you',
        'bye',
        'goodbye',
        'good night',
        'goodnight',
        'talk later',
        'ttyl',
        'gotta go',
        'have to go',
        'done for now',
        "that's all",
        'nothing else',
        "i'm good",
        'all good',
        'stop',
      ],
      ...config,
    };
  }

  async handleIncomingMessage(webhookData: any): Promise<SMSMessage> {
    try {
      const message = await this.twilioService.receiveMessage(webhookData);

      if (this.options.onMessageReceived) {
        await this.options.onMessageReceived(message);
      }

      // Process the conversation flow
      await this.processConversationFlow(message);

      return message;
    } catch (error) {
      const err =
        error instanceof Error
          ? error
          : new Error('Unknown error handling incoming message');

      if (this.options.onError) {
        await this.options.onError(err);
      }

      throw err;
    }
  }

  /**
   * Process the conversation flow for an incoming SMS message
   * Requirement 4.1: Generate contextually appropriate follow-up questions
   * Requirement 4.2: Recognize conversation end signals and gracefully conclude
   * Requirement 4.3: Ask gentle probing questions for short responses
   * Requirement 4.4: Respond empathetically to mental health concerns
   * Requirement 4.5: Handle conversation length limits
   */
  async processConversationFlow(incomingMessage: SMSMessage): Promise<void> {
    try {
      // Find user by phone number
      const user = await this.userRepo.findByPhoneNumber(incomingMessage.from);
      if (!user) {
        await this.sendMessage(
          incomingMessage.from,
          "I don't recognize this number. Please make sure you're registered for the journaling service."
        );
        return;
      }

      // Handle special commands
      if (this.isSpecialCommand(incomingMessage.body)) {
        await this.handleSpecialCommand(incomingMessage, user.id);
        return;
      }

      // Find or create active conversation
      let conversation = await this.conversationRepo.findActiveConversation(
        user.id
      );
      if (!conversation) {
        conversation = await this.createNewConversation(user.id);
      }

      // Store the incoming message
      const userMessage = await this.storeMessage(
        conversation.id,
        incomingMessage.body,
        'user',
        'response'
      );

      // Build conversation context
      const context = await this.buildConversationContext(
        user.id,
        conversation.id
      );

      // Check for mental health concerns (Requirement 4.4)
      if (this.containsMentalHealthConcerns(incomingMessage.body)) {
        await this.handleMentalHealthConcern(incomingMessage.from, context);
        return;
      }

      // Check if conversation should be concluded (Requirement 4.2)
      if (
        await this.shouldConcludeConversation(context, incomingMessage.body)
      ) {
        await this.concludeConversation(
          conversation,
          incomingMessage.from,
          context
        );
        return;
      }

      // Check conversation length limits (Requirement 4.5)
      if (
        context.conversationHistory.length >= this.config.maxConversationLength
      ) {
        await this.handleLongConversation(
          conversation,
          incomingMessage.from,
          context
        );
        return;
      }

      // Generate AI response based on conversation flow
      const response = await this.generateConversationResponse(
        context,
        incomingMessage.body
      );

      // Send the response
      await this.sendMessage(incomingMessage.from, response.content);

      // Store the bot response
      await this.storeMessage(
        conversation.id,
        response.content,
        'bot',
        response.shouldFollowUp ? 'followup' : 'response'
      );

      // Update conversation state if needed
      if (response.conversationState !== context.conversationState) {
        await this.updateConversationState(
          conversation.id,
          response.conversationState
        );
      }
    } catch (error) {
      console.error('Error processing conversation flow:', error);
      await this.sendMessage(
        incomingMessage.from,
        "I'm having trouble processing your message right now. Please try again in a few minutes."
      );

      if (this.options.onError) {
        await this.options.onError(
          error instanceof Error
            ? error
            : new Error('Unknown conversation flow error')
        );
      }
    }
  }

  async sendMessage(to: string, body: string): Promise<SMSMessage> {
    try {
      const message = await this.twilioService.sendMessage(to, body);

      if (this.options.onMessageSent) {
        await this.options.onMessageSent(message);
      }

      return message;
    } catch (error) {
      const err =
        error instanceof Error
          ? error
          : new Error('Unknown error sending message');

      if (this.options.onError) {
        await this.options.onError(err);
      }

      throw err;
    }
  }

  validateWebhook(signature: string, body: any, url: string): boolean {
    return this.twilioService.validateWebhook(signature, body, url);
  }

  /**
   * Check if the message contains special commands like STOP, PAUSE, etc.
   */
  private isSpecialCommand(messageBody: string): boolean {
    const commands = ['STOP', 'PAUSE', 'RESUME', 'START', 'HELP'];
    return commands.includes(messageBody.trim().toUpperCase());
  }

  /**
   * Handle special commands from users
   */
  private async handleSpecialCommand(
    message: SMSMessage,
    userId: string
  ): Promise<void> {
    const command = message.body.trim().toUpperCase();

    switch (command) {
      case 'STOP':
        await this.handleStopCommand(message.from, userId);
        break;
      case 'PAUSE':
        await this.handlePauseCommand(message.from, userId);
        break;
      case 'RESUME':
      case 'START':
        await this.handleResumeCommand(message.from, userId);
        break;
      case 'HELP':
        await this.handleHelpCommand(message.from);
        break;
    }
  }

  /**
   * Handle STOP command - disable all messaging
   */
  private async handleStopCommand(
    phoneNumber: string,
    userId: string
  ): Promise<void> {
    // Update user preferences to disable messaging
    await this.userRepo.updatePreferences(userId, {
      followUpEnabled: false,
      emailSummaryEnabled: false,
    });

    // Conclude any active conversations
    const activeConversation =
      await this.conversationRepo.findActiveConversation(userId);
    if (activeConversation) {
      await this.conversationRepo.concludeConversation(activeConversation.id);
    }

    await this.sendMessage(
      phoneNumber,
      "You've been unsubscribed from SMS journaling. Text START to resume anytime. You can also manage your preferences at your admin panel."
    );
  }

  /**
   * Handle PAUSE command - temporarily disable messaging
   */
  private async handlePauseCommand(
    phoneNumber: string,
    userId: string
  ): Promise<void> {
    // Pause any active conversations
    const activeConversation =
      await this.conversationRepo.findActiveConversation(userId);
    if (activeConversation) {
      await this.updateConversationState(activeConversation.id, 'paused');
    }

    await this.sendMessage(
      phoneNumber,
      "Your journaling is paused. Text RESUME when you're ready to continue, or START for a fresh conversation."
    );
  }

  /**
   * Handle RESUME/START command - re-enable messaging
   */
  private async handleResumeCommand(
    phoneNumber: string,
    userId: string
  ): Promise<void> {
    // Update user preferences to enable messaging
    await this.userRepo.updatePreferences(userId, {
      followUpEnabled: true,
    });

    await this.sendMessage(
      phoneNumber,
      "Welcome back! I'm here to help with your journaling. How has your day been going?"
    );
  }

  /**
   * Handle HELP command - provide usage information
   */
  private async handleHelpCommand(phoneNumber: string): Promise<void> {
    const helpMessage = `SMS Journaling Bot Commands:
• STOP - Unsubscribe from all messages
• PAUSE - Temporarily pause conversations
• RESUME/START - Resume or start journaling
• HELP - Show this message

Just text me naturally to start journaling!`;

    await this.sendMessage(phoneNumber, helpMessage);
  }

  /**
   * Create a new conversation for the user
   */
  private async createNewConversation(userId: string): Promise<Conversation> {
    const conversation = await this.conversationRepo.create({
      userId,
      startTime: new Date(),
      status: 'active',
    });

    if (!conversation) {
      throw new Error('Failed to create new conversation');
    }

    return conversation;
  }

  /**
   * Store a message in the database
   */
  private async storeMessage(
    conversationId: string,
    content: string,
    sender: 'user' | 'bot',
    messageType: 'prompt' | 'response' | 'followup'
  ): Promise<Message> {
    const message = await this.messageRepo.create({
      conversationId,
      content,
      sender,
      timestamp: new Date(),
      messageType,
    });

    if (!message) {
      throw new Error('Failed to store message');
    }

    return message;
  }

  /**
   * Build conversation context for AI processing
   */
  private async buildConversationContext(
    userId: string,
    conversationId: string
  ): Promise<ConversationContext> {
    const user = await this.userRepo.findById(userId);
    if (!user) {
      throw new Error('User not found');
    }

    const messages =
      await this.messageRepo.findByConversationId(conversationId);
    const conversationMemory =
      await this.conversationMemory.getConversationMemory(userId);

    // Build MemoryContext from ConversationMemory
    const memoryContext = {
      recentConversations: conversationMemory.conversations.slice(0, 5),
      relevantTopics: conversationMemory.topics.slice(0, 10),
      emotionalHistory: conversationMemory.emotionalPatterns.slice(0, 20),
      conversationSummary: await this.conversationMemory.getConversationSummary(
        userId,
        7
      ),
    };

    return {
      userId,
      conversationHistory: messages,
      userPreferences: {
        ...user.preferences,
        aiPersonality: user.aiPersonality,
      },
      conversationState: 'active',
      memoryContext,
    };
  }

  /**
   * Check if message contains mental health concerns (Requirement 4.4)
   */
  private containsMentalHealthConcerns(messageBody: string): boolean {
    const lowerBody = messageBody.toLowerCase();
    return this.config.mentalHealthKeywords.some(keyword =>
      lowerBody.includes(keyword.toLowerCase())
    );
  }

  /**
   * Handle mental health concerns with empathy and resources (Requirement 4.4)
   */
  private async handleMentalHealthConcern(
    phoneNumber: string,
    context: ConversationContext
  ): Promise<void> {
    const empathicResponse = `I hear that you're going through a difficult time, and I want you to know that your feelings are valid. While I'm here to support your journaling, I'm not a replacement for professional help.

If you're in crisis, please reach out:
• National Suicide Prevention Lifeline: 988
• Crisis Text Line: Text HOME to 741741
• Emergency: 911

Would you like to continue our conversation, or would you prefer to take some time for yourself?`;

    await this.sendMessage(phoneNumber, empathicResponse);

    // Mark conversation as requiring special attention
    if (context.conversationHistory.length > 0) {
      const conversationId = context.conversationHistory[0].conversationId;
      await this.storeMessage(
        conversationId,
        empathicResponse,
        'bot',
        'response'
      );
    }
  }

  /**
   * Check if conversation should be concluded (Requirement 4.2)
   */
  private async shouldConcludeConversation(
    context: ConversationContext,
    lastMessage: string
  ): Promise<boolean> {
    const lowerMessage = lastMessage.toLowerCase().trim();

    // Check for explicit end signals
    const hasEndSignal = this.config.conversationEndSignals.some(signal =>
      lowerMessage.includes(signal.toLowerCase())
    );

    if (hasEndSignal) {
      return true;
    }

    // Check if conversation has reached natural conclusion using AI
    try {
      const response = await this.conversationManager.processUserMessage(
        context,
        lastMessage
      );
      return response.conversationState === 'concluded';
    } catch (error) {
      console.error('Error checking conversation conclusion:', error);
      return false;
    }
  }

  /**
   * Conclude conversation gracefully (Requirement 4.2)
   */
  private async concludeConversation(
    conversation: Conversation,
    phoneNumber: string,
    context: ConversationContext
  ): Promise<void> {
    const conclusionMessage = this.generateConclusionMessage(context);

    await this.sendMessage(phoneNumber, conclusionMessage);
    await this.storeMessage(
      conversation.id,
      conclusionMessage,
      'bot',
      'response'
    );
    await this.conversationRepo.concludeConversation(conversation.id);

    if (this.options.onConversationStateChange) {
      await this.options.onConversationStateChange(
        conversation.id,
        'concluded'
      );
    }
  }

  /**
   * Handle long conversations (Requirement 4.5)
   */
  private async handleLongConversation(
    conversation: Conversation,
    phoneNumber: string,
    context: ConversationContext
  ): Promise<void> {
    // Generate summary of key points
    const keyPoints = this.extractKeyPoints(context.conversationHistory);

    const summaryMessage = `We've covered a lot of ground today! Here are some key things you shared:

${keyPoints.join('\n• ')}

This has been a rich conversation. Would you like to continue tomorrow? I'll remember what we discussed and can follow up on these topics.`;

    await this.sendMessage(phoneNumber, summaryMessage);
    await this.storeMessage(conversation.id, summaryMessage, 'bot', 'response');
    await this.conversationRepo.concludeConversation(conversation.id);

    if (this.options.onConversationStateChange) {
      await this.options.onConversationStateChange(
        conversation.id,
        'concluded'
      );
    }
  }

  /**
   * Generate AI response based on conversation context
   */
  private async generateConversationResponse(
    context: ConversationContext,
    userMessage: string
  ): Promise<ConversationResponse> {
    // Check if response is short and needs probing (Requirement 4.3)
    if (userMessage.length <= this.config.shortResponseThreshold) {
      return await this.generateProbingResponse(context, userMessage);
    }

    // Generate normal conversational response (Requirement 4.1)
    return await this.conversationManager.processUserMessage(
      context,
      userMessage
    );
  }

  /**
   * Generate probing questions for short responses (Requirement 4.3)
   */
  private async generateProbingResponse(
    context: ConversationContext,
    shortMessage: string
  ): Promise<ConversationResponse> {
    const probingQuestions = [
      'Can you tell me a bit more about that?',
      'What made you feel that way?',
      "I'd love to hear more details about your experience.",
      'That sounds interesting - what else happened?',
      'How did that make you feel?',
      'What was going through your mind when that happened?',
    ];

    // Use AI to generate contextual probing question, fallback to random
    try {
      const aiResponse = await this.conversationManager.processUserMessage(
        context,
        shortMessage
      );

      // If AI suggests a follow-up, use it; otherwise use a gentle probing question
      if (aiResponse.shouldFollowUp) {
        return aiResponse;
      }
    } catch (error) {
      console.error('Error generating AI probing response:', error);
    }

    // Fallback to predefined probing questions
    const randomQuestion =
      probingQuestions[Math.floor(Math.random() * probingQuestions.length)];

    return {
      content: randomQuestion,
      shouldContinue: true,
      shouldFollowUp: true,
      conversationState: 'active',
    };
  }

  /**
   * Update conversation state in database
   */
  private async updateConversationState(
    conversationId: string,
    newState: 'active' | 'concluded' | 'paused'
  ): Promise<void> {
    await this.conversationRepo.update(conversationId, { status: newState });

    if (this.options.onConversationStateChange) {
      await this.options.onConversationStateChange(conversationId, newState);
    }
  }

  /**
   * Generate appropriate conclusion message
   */
  private generateConclusionMessage(context: ConversationContext): string {
    const conclusionMessages = [
      "Thank you for sharing with me today. I'll remember our conversation and check in with you tomorrow. Take care!",
      "It's been wonderful talking with you. Rest well, and I'll be here tomorrow for more journaling.",
      "Thanks for taking time to reflect today. I'll be thinking about what you shared and will follow up tomorrow.",
      "I appreciate you opening up today. Have a great rest of your day, and I'll talk to you tomorrow!",
      "What a thoughtful conversation we had. I'll remember these details for tomorrow. Take care of yourself!",
    ];

    return conclusionMessages[
      Math.floor(Math.random() * conclusionMessages.length)
    ];
  }

  /**
   * Extract key points from conversation history for summaries
   */
  private extractKeyPoints(messages: Message[]): string[] {
    const userMessages = messages
      .filter(m => m.sender === 'user' && m.content.length > 20)
      .slice(-5); // Get last 5 substantial user messages

    return userMessages.map(m => {
      // Truncate long messages and extract key themes
      const content =
        m.content.length > 100
          ? m.content.substring(0, 100) + '...'
          : m.content;

      return content.charAt(0).toUpperCase() + content.slice(1);
    });
  }
}
