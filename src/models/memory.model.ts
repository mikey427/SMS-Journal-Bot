import { BaseRepository } from '../database/base-repository';
import { Topic, TopicMention, EmotionalPattern } from '../types';

export class TopicRepository extends BaseRepository<Topic> {
  constructor() {
    super('topics');
  }

  protected mapRowToEntity(row: any): Topic {
    return {
      id: row.id,
      name: row.name,
      mentions: [], // Will be loaded separately
      category: row.category,
      importance: row.importance,
      userId: row.user_id,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
    };
  }

  protected mapEntityToRow(entity: Partial<Topic>): any {
    const row: any = {};

    if (entity.name !== undefined) row.name = entity.name;
    if (entity.category !== undefined) row.category = entity.category;
    if (entity.importance !== undefined) row.importance = entity.importance;
    if (entity.userId !== undefined) row.user_id = entity.userId;

    return row;
  }

  public async findByUserId(userId: string): Promise<Topic[]> {
    try {
      const result = await this.db.query(
        'SELECT * FROM topics WHERE user_id = $1 ORDER BY importance DESC, updated_at DESC',
        [userId]
      );

      return result.rows.map((row: any) => this.mapRowToEntity(row));
    } catch (error) {
      console.error('Error finding topics by user ID:', error);
      throw error;
    }
  }

  public async findByName(userId: string, name: string): Promise<Topic | null> {
    try {
      const result = await this.db.query(
        'SELECT * FROM topics WHERE user_id = $1 AND LOWER(name) = LOWER($2)',
        [userId, name]
      );

      if (result.rows.length === 0) {
        return null;
      }

      return this.mapRowToEntity(result.rows[0]);
    } catch (error) {
      console.error('Error finding topic by name:', error);
      throw error;
    }
  }

  public async updateImportance(
    topicId: string,
    importance: number
  ): Promise<Topic | null> {
    try {
      return await this.update(topicId, { importance });
    } catch (error) {
      console.error('Error updating topic importance:', error);
      throw error;
    }
  }

  public async getTopTopics(
    userId: string,
    limit: number = 10
  ): Promise<Topic[]> {
    try {
      const result = await this.db.query(
        'SELECT * FROM topics WHERE user_id = $1 ORDER BY importance DESC LIMIT $2',
        [userId, limit]
      );

      return result.rows.map((row: any) => this.mapRowToEntity(row));
    } catch (error) {
      console.error('Error getting top topics:', error);
      throw error;
    }
  }
}

export class TopicMentionRepository extends BaseRepository<TopicMention> {
  constructor() {
    super('topic_mentions');
  }

  protected mapRowToEntity(row: any): TopicMention {
    return {
      id: row.id,
      topicId: row.topic_id,
      conversationId: row.conversation_id,
      messageId: row.message_id,
      context: row.context,
      sentiment: row.sentiment,
      timestamp: new Date(row.timestamp),
    };
  }

  protected mapEntityToRow(entity: Partial<TopicMention>): any {
    const row: any = {};

    if (entity.topicId !== undefined) row.topic_id = entity.topicId;
    if (entity.conversationId !== undefined)
      row.conversation_id = entity.conversationId;
    if (entity.messageId !== undefined) row.message_id = entity.messageId;
    if (entity.context !== undefined) row.context = entity.context;
    if (entity.sentiment !== undefined) row.sentiment = entity.sentiment;
    if (entity.timestamp !== undefined) row.timestamp = entity.timestamp;

    return row;
  }

  public async findByTopicId(topicId: string): Promise<TopicMention[]> {
    try {
      const result = await this.db.query(
        'SELECT * FROM topic_mentions WHERE topic_id = $1 ORDER BY timestamp DESC',
        [topicId]
      );

      return result.rows.map((row: any) => this.mapRowToEntity(row));
    } catch (error) {
      console.error('Error finding topic mentions by topic ID:', error);
      throw error;
    }
  }

  public async findByConversationId(
    conversationId: string
  ): Promise<TopicMention[]> {
    try {
      const result = await this.db.query(
        'SELECT * FROM topic_mentions WHERE conversation_id = $1 ORDER BY timestamp ASC',
        [conversationId]
      );

      return result.rows.map((row: any) => this.mapRowToEntity(row));
    } catch (error) {
      console.error('Error finding topic mentions by conversation ID:', error);
      throw error;
    }
  }

  public async getRecentMentions(
    topicId: string,
    limit: number = 5
  ): Promise<TopicMention[]> {
    try {
      const result = await this.db.query(
        'SELECT * FROM topic_mentions WHERE topic_id = $1 ORDER BY timestamp DESC LIMIT $2',
        [topicId, limit]
      );

      return result.rows.map((row: any) => this.mapRowToEntity(row));
    } catch (error) {
      console.error('Error getting recent topic mentions:', error);
      throw error;
    }
  }
}

export class EmotionalPatternRepository extends BaseRepository<EmotionalPattern> {
  constructor() {
    super('emotional_patterns');
  }

  protected mapRowToEntity(row: any): EmotionalPattern {
    return {
      id: row.id,
      userId: row.user_id,
      emotion: row.emotion,
      intensity: row.intensity,
      context: row.context,
      conversationId: row.conversation_id,
      timestamp: new Date(row.timestamp),
    };
  }

  protected mapEntityToRow(entity: Partial<EmotionalPattern>): any {
    const row: any = {};

    if (entity.userId !== undefined) row.user_id = entity.userId;
    if (entity.emotion !== undefined) row.emotion = entity.emotion;
    if (entity.intensity !== undefined) row.intensity = entity.intensity;
    if (entity.context !== undefined) row.context = entity.context;
    if (entity.conversationId !== undefined)
      row.conversation_id = entity.conversationId;
    if (entity.timestamp !== undefined) row.timestamp = entity.timestamp;

    return row;
  }

  public async findByUserId(
    userId: string,
    limit?: number
  ): Promise<EmotionalPattern[]> {
    try {
      let query =
        'SELECT * FROM emotional_patterns WHERE user_id = $1 ORDER BY timestamp DESC';
      const params: any[] = [userId];

      if (limit) {
        query += ` LIMIT $2`;
        params.push(limit);
      }

      const result = await this.db.query(query, params);
      return result.rows.map((row: any) => this.mapRowToEntity(row));
    } catch (error) {
      console.error('Error finding emotional patterns by user ID:', error);
      throw error;
    }
  }

  public async findByConversationId(
    conversationId: string
  ): Promise<EmotionalPattern[]> {
    try {
      const result = await this.db.query(
        'SELECT * FROM emotional_patterns WHERE conversation_id = $1 ORDER BY timestamp ASC',
        [conversationId]
      );

      return result.rows.map((row: any) => this.mapRowToEntity(row));
    } catch (error) {
      console.error(
        'Error finding emotional patterns by conversation ID:',
        error
      );
      throw error;
    }
  }

  public async getEmotionalTrends(
    userId: string,
    days: number = 30
  ): Promise<EmotionalPattern[]> {
    try {
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);

      const result = await this.db.query(
        'SELECT * FROM emotional_patterns WHERE user_id = $1 AND timestamp >= $2 ORDER BY timestamp ASC',
        [userId, startDate]
      );

      return result.rows.map((row: any) => this.mapRowToEntity(row));
    } catch (error) {
      console.error('Error getting emotional trends:', error);
      throw error;
    }
  }
}
