import { BaseRepository } from '../database/base-repository';
import { Conversation, Message } from '../types';

export class ConversationRepository extends BaseRepository<Conversation> {
  constructor() {
    super('conversations');
  }

  protected mapRowToEntity(row: any): Conversation {
    return {
      id: row.id,
      userId: row.user_id,
      startTime: new Date(row.start_time),
      endTime: row.end_time ? new Date(row.end_time) : undefined,
      status: row.status,
      generatedEntry: row.generated_entry,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
    };
  }

  protected mapEntityToRow(entity: Partial<Conversation>): any {
    const row: any = {};

    if (entity.userId !== undefined) row.user_id = entity.userId;
    if (entity.startTime !== undefined) row.start_time = entity.startTime;
    if (entity.endTime !== undefined) row.end_time = entity.endTime;
    if (entity.status !== undefined) row.status = entity.status;
    if (entity.generatedEntry !== undefined)
      row.generated_entry = entity.generatedEntry;

    return row;
  }

  public async findByUserId(
    userId: string,
    limit?: number
  ): Promise<Conversation[]> {
    try {
      let query =
        'SELECT * FROM conversations WHERE user_id = $1 ORDER BY start_time DESC';
      const params: any[] = [userId];

      if (limit) {
        query += ` LIMIT $${params.length + 1}`;
        params.push(limit);
      }

      const result = await this.db.query(query, params);
      return result.rows.map((row: any) => this.mapRowToEntity(row));
    } catch (error) {
      console.error('Error finding conversations by user ID:', error);
      throw error;
    }
  }

  public async findActiveConversation(
    userId: string
  ): Promise<Conversation | null> {
    try {
      const result = await this.db.query(
        "SELECT * FROM conversations WHERE user_id = $1 AND status = 'active' ORDER BY start_time DESC LIMIT 1",
        [userId]
      );

      if (result.rows.length === 0) {
        return null;
      }

      return this.mapRowToEntity(result.rows[0]);
    } catch (error) {
      console.error('Error finding active conversation:', error);
      throw error;
    }
  }

  public async concludeConversation(
    conversationId: string,
    generatedEntry?: string
  ): Promise<Conversation | null> {
    try {
      const updateData: any = {
        status: 'concluded',
        endTime: new Date(),
      };

      if (generatedEntry) {
        updateData.generatedEntry = generatedEntry;
      }

      return await this.update(conversationId, updateData);
    } catch (error) {
      console.error('Error concluding conversation:', error);
      throw error;
    }
  }

  public async findConversationsInDateRange(
    userId: string,
    startDate: Date,
    endDate: Date
  ): Promise<Conversation[]> {
    try {
      const result = await this.db.query(
        `
        SELECT * FROM conversations 
        WHERE user_id = $1 
        AND start_time >= $2 
        AND start_time <= $3 
        ORDER BY start_time DESC
      `,
        [userId, startDate, endDate]
      );

      return result.rows.map((row: any) => this.mapRowToEntity(row));
    } catch (error) {
      console.error('Error finding conversations in date range:', error);
      throw error;
    }
  }
}

export class MessageRepository extends BaseRepository<Message> {
  constructor() {
    super('messages');
  }

  protected mapRowToEntity(row: any): Message {
    return {
      id: row.id,
      conversationId: row.conversation_id,
      content: row.content,
      sender: row.sender,
      timestamp: new Date(row.timestamp),
      messageType: row.message_type,
      createdAt: new Date(row.created_at),
    };
  }

  protected mapEntityToRow(entity: Partial<Message>): any {
    const row: any = {};

    if (entity.conversationId !== undefined)
      row.conversation_id = entity.conversationId;
    if (entity.content !== undefined) row.content = entity.content;
    if (entity.sender !== undefined) row.sender = entity.sender;
    if (entity.timestamp !== undefined) row.timestamp = entity.timestamp;
    if (entity.messageType !== undefined) row.message_type = entity.messageType;

    return row;
  }

  public async findByConversationId(
    conversationId: string
  ): Promise<Message[]> {
    try {
      const result = await this.db.query(
        'SELECT * FROM messages WHERE conversation_id = $1 ORDER BY timestamp ASC',
        [conversationId]
      );

      return result.rows.map((row: any) => this.mapRowToEntity(row));
    } catch (error) {
      console.error('Error finding messages by conversation ID:', error);
      throw error;
    }
  }

  public async findRecentMessages(
    conversationId: string,
    limit: number = 10
  ): Promise<Message[]> {
    try {
      const result = await this.db.query(
        'SELECT * FROM messages WHERE conversation_id = $1 ORDER BY timestamp DESC LIMIT $2',
        [conversationId, limit]
      );

      return result.rows.map((row: any) => this.mapRowToEntity(row)).reverse();
    } catch (error) {
      console.error('Error finding recent messages:', error);
      throw error;
    }
  }

  public async getMessageCount(conversationId: string): Promise<number> {
    try {
      const result = await this.db.query(
        'SELECT COUNT(*) FROM messages WHERE conversation_id = $1',
        [conversationId]
      );

      return parseInt(result.rows[0].count);
    } catch (error) {
      console.error('Error getting message count:', error);
      throw error;
    }
  }
}
