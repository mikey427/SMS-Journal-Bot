import {
  TopicRepository,
  TopicMentionRepository,
} from '../../models/memory.model';
import { Topic, TopicMention, TopicAnalysis } from '../../types';

export class TopicTracker {
  private topicRepository: TopicRepository;
  private topicMentionRepository: TopicMentionRepository;

  constructor() {
    this.topicRepository = new TopicRepository();
    this.topicMentionRepository = new TopicMentionRepository();
  }

  /**
   * Analyzes message content to extract topics and sentiment
   */
  public analyzeMessage(content: string): TopicAnalysis {
    // Simple topic extraction - in a real implementation, this would use NLP
    const extractedTopics = this.extractTopicsFromText(content);
    const sentiment = this.analyzeSentiment(content);
    const importance = this.calculateImportance(content, extractedTopics);
    const category = this.categorizeTopics(extractedTopics);

    return {
      extractedTopics,
      sentiment,
      importance,
      category,
    };
  }

  /**
   * Tracks topics mentioned in a conversation message
   */
  public async trackTopicsInMessage(
    userId: string,
    conversationId: string,
    messageId: string,
    content: string
  ): Promise<TopicMention[]> {
    const analysis = this.analyzeMessage(content);
    const mentions: TopicMention[] = [];

    for (const topicName of analysis.extractedTopics) {
      // Find or create topic
      let topic = await this.topicRepository.findByName(userId, topicName);

      if (!topic) {
        topic = await this.topicRepository.create({
          userId,
          name: topicName,
          category: analysis.category,
          importance: analysis.importance,
          mentions: [],
          createdAt: new Date(),
          updatedAt: new Date(),
        });
      } else {
        // Update topic importance based on new mention
        const newImportance = Math.min(10, topic.importance + 1);
        await this.topicRepository.updateImportance(topic.id, newImportance);
      }

      // Create topic mention
      const mention = await this.topicMentionRepository.create({
        topicId: topic.id,
        conversationId,
        messageId,
        context: this.extractContext(content, topicName),
        sentiment: analysis.sentiment,
        timestamp: new Date(),
      });

      mentions.push(mention);
    }

    return mentions;
  }

  /**
   * Gets relevant topics for a user to reference in new conversations
   */
  public async getRelevantTopics(
    userId: string,
    limit: number = 5
  ): Promise<Topic[]> {
    const topics = await this.topicRepository.getTopTopics(userId, limit);

    // Load recent mentions for each topic
    for (const topic of topics) {
      topic.mentions = await this.topicMentionRepository.getRecentMentions(
        topic.id,
        3
      );
    }

    return topics;
  }

  /**
   * Gets topics that haven't been mentioned recently for follow-up
   */
  public async getTopicsForFollowUp(
    userId: string,
    daysSince: number = 7
  ): Promise<Topic[]> {
    const allTopics = await this.topicRepository.findByUserId(userId);
    const followUpTopics: Topic[] = [];

    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysSince);

    for (const topic of allTopics) {
      const recentMentions =
        await this.topicMentionRepository.getRecentMentions(topic.id, 1);

      if (
        recentMentions.length === 0 ||
        recentMentions[0].timestamp < cutoffDate
      ) {
        topic.mentions = await this.topicMentionRepository.getRecentMentions(
          topic.id,
          3
        );
        followUpTopics.push(topic);
      }
    }

    // Sort by importance and return top candidates
    return followUpTopics
      .sort((a, b) => b.importance - a.importance)
      .slice(0, 5);
  }

  /**
   * Gets conversation history for a specific topic
   */
  public async getTopicHistory(topicId: string): Promise<TopicMention[]> {
    return await this.topicMentionRepository.findByTopicId(topicId);
  }

  /**
   * Updates topic importance based on user engagement
   */
  public async updateTopicImportance(
    topicId: string,
    engagement: 'high' | 'medium' | 'low'
  ): Promise<void> {
    const topic = await this.topicRepository.findById(topicId);
    if (!topic) return;

    let importanceChange = 0;
    switch (engagement) {
      case 'high':
        importanceChange = 2;
        break;
      case 'medium':
        importanceChange = 1;
        break;
      case 'low':
        importanceChange = -1;
        break;
    }

    const newImportance = Math.max(
      1,
      Math.min(10, topic.importance + importanceChange)
    );
    await this.topicRepository.updateImportance(topicId, newImportance);
  }

  /**
   * Simple topic extraction from text (would be replaced with NLP in production)
   */
  private extractTopicsFromText(text: string): string[] {
    const topics: string[] = [];
    const lowercaseText = text.toLowerCase();

    // Common topic patterns
    const topicPatterns = [
      // Work-related
      {
        pattern:
          /\b(work|job|career|boss|colleague|meeting|project|deadline)\b/g,
        topic: 'work',
      },
      // Family-related
      {
        pattern:
          /\b(family|mom|dad|mother|father|parent|child|kid|sibling|brother|sister)\b/g,
        topic: 'family',
      },
      // Health-related
      {
        pattern:
          /\b(health|doctor|hospital|medicine|exercise|gym|diet|sleep|tired|sick)\b/g,
        topic: 'health',
      },
      // Relationship-related
      {
        pattern:
          /\b(friend|relationship|partner|boyfriend|girlfriend|date|love|marriage)\b/g,
        topic: 'relationships',
      },
      // Emotional states
      {
        pattern:
          /\b(happy|sad|angry|frustrated|excited|worried|anxious|stressed|calm|peaceful)\b/g,
        topic: 'emotions',
      },
      // Goals and aspirations
      {
        pattern: /\b(goal|dream|plan|future|hope|want|wish|aspire|achieve)\b/g,
        topic: 'goals',
      },
      // Hobbies and interests
      {
        pattern:
          /\b(hobby|music|book|movie|travel|sport|game|art|cooking|reading)\b/g,
        topic: 'hobbies',
      },
    ];

    for (const { pattern, topic } of topicPatterns) {
      if (pattern.test(lowercaseText)) {
        topics.push(topic);
      }
    }

    return [...new Set(topics)]; // Remove duplicates
  }

  /**
   * Simple sentiment analysis (would be replaced with NLP in production)
   */
  private analyzeSentiment(text: string): 'positive' | 'negative' | 'neutral' {
    const lowercaseText = text.toLowerCase();

    const positiveWords = [
      'happy',
      'good',
      'great',
      'amazing',
      'wonderful',
      'excited',
      'love',
      'enjoy',
      'fantastic',
      'awesome',
    ];
    const negativeWords = [
      'sad',
      'bad',
      'terrible',
      'awful',
      'hate',
      'angry',
      'frustrated',
      'worried',
      'stressed',
      'upset',
    ];

    let positiveCount = 0;
    let negativeCount = 0;

    for (const word of positiveWords) {
      if (lowercaseText.includes(word)) positiveCount++;
    }

    for (const word of negativeWords) {
      if (lowercaseText.includes(word)) negativeCount++;
    }

    if (positiveCount > negativeCount) return 'positive';
    if (negativeCount > positiveCount) return 'negative';
    return 'neutral';
  }

  /**
   * Calculate topic importance based on content analysis
   */
  private calculateImportance(text: string, topics: string[]): number {
    let importance = 1;

    // Longer messages might indicate more important topics
    if (text.length > 100) importance += 1;
    if (text.length > 200) importance += 1;

    // Multiple topics might indicate complexity/importance
    if (topics.length > 1) importance += 1;

    // Emotional content might be more important
    const emotionalWords = [
      'feel',
      'emotion',
      'important',
      'significant',
      'matter',
      'care',
    ];
    for (const word of emotionalWords) {
      if (text.toLowerCase().includes(word)) {
        importance += 1;
        break;
      }
    }

    return Math.min(10, importance);
  }

  /**
   * Categorize topics based on their content
   */
  private categorizeTopics(topics: string[]): string {
    const categoryMap: { [key: string]: string } = {
      work: 'Work & Career',
      family: 'Relationships',
      health: 'Health & Wellness',
      relationships: 'Relationships',
      emotions: 'Personal Growth',
      goals: 'Goals & Dreams',
      hobbies: 'Hobbies & Interests',
    };

    for (const topic of topics) {
      if (categoryMap[topic]) {
        return categoryMap[topic];
      }
    }

    return 'general';
  }

  /**
   * Extract context around a topic mention
   */
  private extractContext(text: string, topic: string): string {
    const sentences = text.split(/[.!?]+/);

    for (const sentence of sentences) {
      if (sentence.toLowerCase().includes(topic.toLowerCase())) {
        return sentence.trim();
      }
    }

    // If no specific sentence found, return first 100 characters
    return text.substring(0, 100) + (text.length > 100 ? '...' : '');
  }
}
