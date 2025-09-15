import {
  ConversationRepository,
  MessageRepository,
} from '../../models/conversation.model';
import { EmotionalPatternRepository } from '../../models/memory.model';
import { TopicTracker } from './TopicTracker';
import {
  Conversation,
  Message,
  ConversationMemory as IConversationMemory,
  EmotionalPattern,
  Topic,
} from '../../types';

export class ConversationMemory {
  private conversationRepository: ConversationRepository;
  private messageRepository: MessageRepository;
  private emotionalPatternRepository: EmotionalPatternRepository;
  private topicTracker: TopicTracker;

  constructor() {
    this.conversationRepository = new ConversationRepository();
    this.messageRepository = new MessageRepository();
    this.emotionalPatternRepository = new EmotionalPatternRepository();
    this.topicTracker = new TopicTracker();
  }

  /**
   * Stores a conversation message and analyzes it for topics and emotions
   */
  public async storeMessage(
    conversationId: string,
    content: string,
    sender: 'user' | 'bot',
    messageType: 'prompt' | 'response' | 'followup' = 'response'
  ): Promise<Message> {
    // Store the message
    const message = await this.messageRepository.create({
      conversationId,
      content,
      sender,
      messageType,
      timestamp: new Date(),
      createdAt: new Date(),
    });

    // Only analyze user messages for topics and emotions
    if (sender === 'user') {
      const conversation =
        await this.conversationRepository.findById(conversationId);
      if (conversation) {
        // Track topics mentioned in the message
        await this.topicTracker.trackTopicsInMessage(
          conversation.userId,
          conversationId,
          message.id,
          content
        );

        // Analyze and store emotional patterns
        await this.analyzeAndStoreEmotions(
          conversation.userId,
          conversationId,
          content
        );
      }
    }

    return message;
  }

  /**
   * Retrieves conversation memory for a user
   */
  public async getConversationMemory(
    userId: string,
    limit: number = 10
  ): Promise<IConversationMemory> {
    const conversations = await this.conversationRepository.findByUserId(
      userId,
      limit
    );
    const topics = await this.topicTracker.getRelevantTopics(userId, 10);
    const emotionalPatterns =
      await this.emotionalPatternRepository.findByUserId(userId, 20);

    return {
      userId,
      conversations,
      topics,
      emotionalPatterns,
      lastUpdated: new Date(),
    };
  }

  /**
   * Gets recent conversation history with messages
   */
  public async getRecentConversationsWithMessages(
    userId: string,
    limit: number = 5
  ): Promise<(Conversation & { messages: Message[] })[]> {
    const conversations = await this.conversationRepository.findByUserId(
      userId,
      limit
    );

    const conversationsWithMessages = await Promise.all(
      conversations.map(async conversation => {
        const messages = await this.messageRepository.findByConversationId(
          conversation.id
        );
        return { ...conversation, messages };
      })
    );

    return conversationsWithMessages;
  }

  /**
   * Gets conversation history for a specific date range
   */
  public async getConversationHistory(
    userId: string,
    startDate: Date,
    endDate: Date
  ): Promise<Conversation[]> {
    return await this.conversationRepository.findConversationsInDateRange(
      userId,
      startDate,
      endDate
    );
  }

  /**
   * Gets topics that should be followed up on
   */
  public async getTopicsForFollowUp(
    userId: string,
    daysSince: number = 7
  ): Promise<Topic[]> {
    return await this.topicTracker.getTopicsForFollowUp(userId, daysSince);
  }

  /**
   * Gets emotional trends for a user over time
   */
  public async getEmotionalTrends(
    userId: string,
    days: number = 30
  ): Promise<EmotionalPattern[]> {
    return await this.emotionalPatternRepository.getEmotionalTrends(
      userId,
      days
    );
  }

  /**
   * Searches for conversations containing specific keywords
   */
  public async searchConversations(
    userId: string,
    keywords: string[],
    limit: number = 10
  ): Promise<(Conversation & { messages: Message[] })[]> {
    const conversations = await this.conversationRepository.findByUserId(
      userId,
      50
    );
    const matchingConversations: (Conversation & { messages: Message[] })[] =
      [];

    for (const conversation of conversations) {
      const messages = await this.messageRepository.findByConversationId(
        conversation.id
      );

      const hasKeywords = messages.some(message =>
        keywords.some(keyword =>
          message.content.toLowerCase().includes(keyword.toLowerCase())
        )
      );

      if (hasKeywords) {
        matchingConversations.push({ ...conversation, messages });
      }

      if (matchingConversations.length >= limit) break;
    }

    return matchingConversations;
  }

  /**
   * Gets conversation summary for context building
   */
  public async getConversationSummary(
    userId: string,
    days: number = 7
  ): Promise<string> {
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const conversations = await this.getConversationHistory(
      userId,
      startDate,
      endDate
    );
    const topics = await this.topicTracker.getRelevantTopics(userId, 5);
    const emotionalPatterns =
      await this.emotionalPatternRepository.getEmotionalTrends(userId, days);

    // Build summary
    let summary = `Recent activity summary for the past ${days} days:\n\n`;

    // Conversation count
    summary += `Conversations: ${conversations.length}\n`;

    // Top topics
    if (topics.length > 0) {
      summary += `Main topics discussed: ${topics.map(t => t.name).join(', ')}\n`;
    }

    // Emotional patterns
    if (emotionalPatterns.length > 0) {
      const emotionCounts: { [key: string]: number } = {};
      emotionalPatterns.forEach(pattern => {
        emotionCounts[pattern.emotion] =
          (emotionCounts[pattern.emotion] || 0) + 1;
      });

      const topEmotions = Object.entries(emotionCounts)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 3)
        .map(([emotion]) => emotion);

      summary += `Common emotions: ${topEmotions.join(', ')}\n`;
    }

    return summary;
  }

  /**
   * Cleans up old conversation data (for privacy/storage management)
   */
  public async cleanupOldData(
    userId: string,
    daysToKeep: number = 365
  ): Promise<void> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);

    // This would typically be implemented with database-level cleanup
    // For now, we'll just mark it as a placeholder for future implementation
    console.log(
      `Cleanup requested for user ${userId}, keeping data newer than ${cutoffDate}`
    );
  }

  /**
   * Analyzes message content for emotional patterns and stores them
   */
  private async analyzeAndStoreEmotions(
    userId: string,
    conversationId: string,
    content: string
  ): Promise<void> {
    const emotions = this.extractEmotions(content);

    for (const { emotion, intensity } of emotions) {
      await this.emotionalPatternRepository.create({
        userId,
        conversationId,
        emotion,
        intensity,
        context: this.extractEmotionalContext(content, emotion),
        timestamp: new Date(),
      });
    }
  }

  /**
   * Simple emotion extraction (would be replaced with NLP in production)
   */
  private extractEmotions(
    text: string
  ): Array<{ emotion: string; intensity: number }> {
    const emotions: Array<{ emotion: string; intensity: number }> = [];
    const lowercaseText = text.toLowerCase();

    const emotionPatterns = [
      {
        pattern: /\b(happy|joy|excited|thrilled|delighted)\b/g,
        emotion: 'happiness',
        intensity: 7,
      },
      {
        pattern: /\b(sad|depressed|down|blue|melancholy)\b/g,
        emotion: 'sadness',
        intensity: 6,
      },
      {
        pattern: /\b(angry|mad|furious|irritated|annoyed)\b/g,
        emotion: 'anger',
        intensity: 7,
      },
      {
        pattern: /\b(worried|anxious|nervous|concerned|stressed)\b/g,
        emotion: 'anxiety',
        intensity: 6,
      },
      {
        pattern: /\b(calm|peaceful|relaxed|serene|content)\b/g,
        emotion: 'calmness',
        intensity: 5,
      },
      {
        pattern: /\b(frustrated|annoyed|bothered|upset)\b/g,
        emotion: 'frustration',
        intensity: 6,
      },
      {
        pattern: /\b(grateful|thankful|appreciative|blessed)\b/g,
        emotion: 'gratitude',
        intensity: 6,
      },
      {
        pattern: /\b(confused|puzzled|uncertain|lost)\b/g,
        emotion: 'confusion',
        intensity: 5,
      },
      {
        pattern: /\b(proud|accomplished|successful|achieved)\b/g,
        emotion: 'pride',
        intensity: 7,
      },
      {
        pattern: /\b(lonely|isolated|alone|disconnected)\b/g,
        emotion: 'loneliness',
        intensity: 6,
      },
    ];

    for (const { pattern, emotion, intensity } of emotionPatterns) {
      if (pattern.test(lowercaseText)) {
        emotions.push({ emotion, intensity });
      }
    }

    return emotions;
  }

  /**
   * Extract context around emotional expressions
   */
  private extractEmotionalContext(text: string, emotion: string): string {
    const sentences = text.split(/[.!?]+/);

    for (const sentence of sentences) {
      if (sentence.toLowerCase().includes(emotion.toLowerCase())) {
        return sentence.trim();
      }
    }

    // If no specific sentence found, return first 100 characters
    return text.substring(0, 100) + (text.length > 100 ? '...' : '');
  }
}
