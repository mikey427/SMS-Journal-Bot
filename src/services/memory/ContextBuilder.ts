import { ConversationMemory } from './ConversationMemory';
import { TopicTracker } from './TopicTracker';
import { UserRepository } from '../../models/user.model';
import {
  ConversationContext,
  MemoryContext,
  Message,
  UserPreferences,
  AIPersonality,
} from '../../types';

export class ContextBuilder {
  private conversationMemory: ConversationMemory;
  private topicTracker: TopicTracker;
  private userRepository: UserRepository;

  constructor() {
    this.conversationMemory = new ConversationMemory();
    this.topicTracker = new TopicTracker();
    this.userRepository = new UserRepository();
  }

  /**
   * Builds comprehensive conversation context for OpenAI API
   */
  public async buildConversationContext(
    userId: string,
    currentConversationId?: string,
    includeHistory: boolean = true
  ): Promise<ConversationContext> {
    // Get user preferences and AI personality
    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new Error(`User not found: ${userId}`);
    }

    // Get current conversation messages
    let conversationHistory: Message[] = [];
    if (currentConversationId) {
      // We'll need to create a MessageRepository instance directly
      const { MessageRepository } = await import(
        '../../models/conversation.model'
      );
      const messageRepository = new MessageRepository();
      conversationHistory = await messageRepository.findByConversationId(
        currentConversationId
      );
    }

    // Build memory context if history is requested
    let memoryContext: MemoryContext | undefined;
    if (includeHistory) {
      memoryContext = await this.buildMemoryContext(userId);
    }

    return {
      userId,
      conversationHistory,
      userPreferences: {
        ...user.preferences,
        aiPersonality: user.aiPersonality,
      },
      currentTopic: await this.identifyCurrentTopic(conversationHistory),
      conversationState: this.determineConversationState(conversationHistory),
      memoryContext,
    };
  }

  /**
   * Builds memory context from user's conversation history
   */
  public async buildMemoryContext(userId: string): Promise<MemoryContext> {
    const recentConversations =
      await this.conversationMemory.getRecentConversationsWithMessages(
        userId,
        3
      );
    const relevantTopics = await this.topicTracker.getRelevantTopics(userId, 5);
    const emotionalHistory = await this.conversationMemory.getEmotionalTrends(
      userId,
      14
    );
    const conversationSummary =
      await this.conversationMemory.getConversationSummary(userId, 7);

    return {
      recentConversations,
      relevantTopics,
      emotionalHistory,
      conversationSummary,
    };
  }

  /**
   * Builds context for follow-up prompts based on previous conversations
   */
  public async buildFollowUpContext(userId: string): Promise<{
    topicsToFollowUp: string[];
    contextualReferences: string[];
    suggestedPrompts: string[];
  }> {
    const topicsForFollowUp =
      await this.conversationMemory.getTopicsForFollowUp(userId, 7);
    const recentConversations =
      await this.conversationMemory.getRecentConversationsWithMessages(
        userId,
        2
      );

    const topicsToFollowUp = topicsForFollowUp.map(topic => topic.name);
    const contextualReferences = this.buildContextualReferences(
      topicsToFollowUp,
      recentConversations
    );
    const suggestedPrompts = this.generateFollowUpPrompts(
      topicsToFollowUp,
      recentConversations
    );

    return {
      topicsToFollowUp,
      contextualReferences,
      suggestedPrompts,
    };
  }

  /**
   * Builds context for OpenAI prompt generation
   */
  public async buildPromptContext(
    userId: string,
    promptType: 'daily' | 'followup' | 'custom' = 'daily'
  ): Promise<string> {
    const memoryContext = await this.buildMemoryContext(userId);
    const user = await this.userRepository.findById(userId);

    if (!user) {
      throw new Error(`User not found: ${userId}`);
    }

    let context = `User Context:\n`;
    context += `- Conversation style: ${user.aiPersonality.conversationStyle}\n`;
    context += `- Response length preference: ${user.aiPersonality.responseLength}\n`;
    context += `- Emotional sensitivity: ${user.aiPersonality.emotionalSensitivity}/10\n`;
    context += `- Conversational depth: ${user.aiPersonality.conversationalDepth}/10\n\n`;

    // Add recent conversation summary
    if (memoryContext.conversationSummary) {
      context += `Recent Activity:\n${memoryContext.conversationSummary}\n\n`;
    }

    // Add relevant topics
    if (memoryContext.relevantTopics.length > 0) {
      context += `Important Topics:\n`;
      memoryContext.relevantTopics.forEach(topic => {
        context += `- ${topic.name} (importance: ${topic.importance}/10)\n`;
        if (topic.mentions.length > 0) {
          const latestMention = topic.mentions[0];
          context += `  Last mentioned: ${latestMention.context}\n`;
        }
      });
      context += '\n';
    }

    // Add emotional context
    if (memoryContext.emotionalHistory.length > 0) {
      const recentEmotions = memoryContext.emotionalHistory
        .slice(0, 5)
        .map(pattern => `${pattern.emotion} (${pattern.intensity}/10)`)
        .join(', ');
      context += `Recent Emotional Patterns: ${recentEmotions}\n\n`;
    }

    // Add prompt type specific context
    if (promptType === 'followup') {
      const followUpContext = await this.buildFollowUpContext(userId);
      if (followUpContext.topicsToFollowUp.length > 0) {
        context += `Topics to Follow Up On: ${followUpContext.topicsToFollowUp.join(', ')}\n\n`;
      }
    }

    return context;
  }

  /**
   * Builds message history for OpenAI API format
   */
  public buildMessageHistory(
    conversationHistory: Message[],
    maxMessages: number = 10
  ): Array<{ role: 'user' | 'assistant'; content: string }> {
    const recentMessages = conversationHistory.slice(-maxMessages);

    return recentMessages.map(message => ({
      role: message.sender === 'user' ? 'user' : 'assistant',
      content: message.content,
    }));
  }

  /**
   * Identifies the current topic being discussed
   */
  private async identifyCurrentTopic(
    conversationHistory: Message[]
  ): Promise<string | undefined> {
    if (conversationHistory.length === 0) return undefined;

    // Get the most recent user message
    const recentUserMessages = conversationHistory
      .filter(msg => msg.sender === 'user')
      .slice(-3);

    if (recentUserMessages.length === 0) return undefined;

    // Analyze the most recent message for topics
    const latestMessage = recentUserMessages[recentUserMessages.length - 1];
    const analysis = this.topicTracker.analyzeMessage(latestMessage.content);

    return analysis.extractedTopics.length > 0
      ? analysis.extractedTopics[0]
      : undefined;
  }

  /**
   * Determines the current state of the conversation
   */
  private determineConversationState(
    conversationHistory: Message[]
  ): 'active' | 'concluded' | 'paused' {
    if (conversationHistory.length === 0) return 'paused';

    const lastMessage = conversationHistory[conversationHistory.length - 1];
    const timeSinceLastMessage = Date.now() - lastMessage.timestamp.getTime();
    const hoursAgo = timeSinceLastMessage / (1000 * 60 * 60);

    // If last message was more than 4 hours ago, consider paused
    if (hoursAgo > 4) return 'paused';

    // Check for conversation ending signals
    const endingSignals = [
      'bye',
      'goodbye',
      'talk later',
      'ttyl',
      'good night',
      'goodnight',
    ];
    const lastUserMessage = conversationHistory
      .filter(msg => msg.sender === 'user')
      .pop();

    if (lastUserMessage) {
      const content = lastUserMessage.content.toLowerCase();
      if (endingSignals.some(signal => content.includes(signal))) {
        return 'concluded';
      }
    }

    return 'active';
  }

  /**
   * Builds contextual references from topics and conversations
   */
  private buildContextualReferences(
    topics: string[],
    recentConversations: Array<{ messages: Message[] }>
  ): string[] {
    const references: string[] = [];

    // Add topic-based references
    topics.forEach(topic => {
      references.push(`You mentioned ${topic} recently`);
    });

    // Add conversation-based references
    recentConversations.forEach(conversation => {
      const userMessages = conversation.messages.filter(
        msg => msg.sender === 'user'
      );
      if (userMessages.length > 0) {
        const lastUserMessage = userMessages[userMessages.length - 1];
        if (lastUserMessage.content.length > 20) {
          references.push(
            `In our last conversation, you talked about: "${lastUserMessage.content.substring(0, 50)}..."`
          );
        }
      }
    });

    return references.slice(0, 3); // Limit to 3 references
  }

  /**
   * Generates follow-up prompts based on context
   */
  private generateFollowUpPrompts(
    topics: string[],
    recentConversations: Array<{ messages: Message[] }>
  ): string[] {
    const prompts: string[] = [];

    // Topic-based follow-ups
    topics.forEach(topic => {
      switch (topic.toLowerCase()) {
        case 'work':
          prompts.push(`How has work been going since we last talked?`);
          break;
        case 'family':
          prompts.push(`How are things with your family?`);
          break;
        case 'health':
          prompts.push(`How have you been taking care of your health lately?`);
          break;
        case 'goals':
          prompts.push(`Any progress on the goals you mentioned?`);
          break;
        default:
          prompts.push(`How are things going with ${topic}?`);
      }
    });

    return prompts.slice(0, 2); // Limit to 2 prompts
  }
}
