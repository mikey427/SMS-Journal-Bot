import { BaseRepository } from '../database/base-repository';
import { JournalEntry, WeeklySummary } from '../types';

export class JournalEntryRepository extends BaseRepository<JournalEntry> {
  constructor() {
    super('journal_entries');
  }

  protected mapRowToEntity(row: any): JournalEntry {
    return {
      id: row.id,
      userId: row.user_id,
      conversationId: row.conversation_id,
      date: new Date(row.date),
      content: row.content,
      topics: row.topics || [],
      emotionalTone: row.emotional_tone,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
    };
  }

  protected mapEntityToRow(entity: Partial<JournalEntry>): any {
    const row: any = {};

    if (entity.userId !== undefined) row.user_id = entity.userId;
    if (entity.conversationId !== undefined)
      row.conversation_id = entity.conversationId;
    if (entity.date !== undefined) row.date = entity.date;
    if (entity.content !== undefined) row.content = entity.content;
    if (entity.topics !== undefined) row.topics = entity.topics;
    if (entity.emotionalTone !== undefined)
      row.emotional_tone = entity.emotionalTone;

    return row;
  }

  public async findByUserId(
    userId: string,
    limit?: number,
    offset?: number
  ): Promise<JournalEntry[]> {
    try {
      let query =
        'SELECT * FROM journal_entries WHERE user_id = $1 ORDER BY date DESC';
      const params: any[] = [userId];

      if (limit) {
        query += ` LIMIT $${params.length + 1}`;
        params.push(limit);
      }

      if (offset) {
        query += ` OFFSET $${params.length + 1}`;
        params.push(offset);
      }

      const result = await this.db.query(query, params);
      return result.rows.map((row: any) => this.mapRowToEntity(row));
    } catch (error) {
      console.error('Error finding journal entries by user ID:', error);
      throw error;
    }
  }

  public async findByDateRange(
    userId: string,
    startDate: Date,
    endDate: Date
  ): Promise<JournalEntry[]> {
    try {
      const result = await this.db.query(
        `
        SELECT * FROM journal_entries 
        WHERE user_id = $1 
        AND date >= $2 
        AND date <= $3 
        ORDER BY date DESC
      `,
        [userId, startDate, endDate]
      );

      return result.rows.map((row: any) => this.mapRowToEntity(row));
    } catch (error) {
      console.error('Error finding journal entries by date range:', error);
      throw error;
    }
  }

  public async findByTopic(
    userId: string,
    topic: string
  ): Promise<JournalEntry[]> {
    try {
      const result = await this.db.query(
        `
        SELECT * FROM journal_entries 
        WHERE user_id = $1 
        AND $2 = ANY(topics)
        ORDER BY date DESC
      `,
        [userId, topic]
      );

      return result.rows.map((row: any) => this.mapRowToEntity(row));
    } catch (error) {
      console.error('Error finding journal entries by topic:', error);
      throw error;
    }
  }

  public async findByConversationId(
    conversationId: string
  ): Promise<JournalEntry | null> {
    try {
      const result = await this.db.query(
        'SELECT * FROM journal_entries WHERE conversation_id = $1',
        [conversationId]
      );

      if (result.rows.length === 0) {
        return null;
      }

      return this.mapRowToEntity(result.rows[0]);
    } catch (error) {
      console.error('Error finding journal entry by conversation ID:', error);
      throw error;
    }
  }

  public async getTopicFrequency(
    userId: string,
    limit: number = 10
  ): Promise<{ topic: string; count: number }[]> {
    try {
      const result = await this.db.query(
        `
        SELECT topic, COUNT(*) as count
        FROM (
          SELECT unnest(topics) as topic
          FROM journal_entries
          WHERE user_id = $1
        ) t
        GROUP BY topic
        ORDER BY count DESC
        LIMIT $2
      `,
        [userId, limit]
      );

      return result.rows.map((row: any) => ({
        topic: row.topic,
        count: parseInt(row.count),
      }));
    } catch (error) {
      console.error('Error getting topic frequency:', error);
      throw error;
    }
  }
}

export class WeeklySummaryRepository extends BaseRepository<WeeklySummary> {
  constructor() {
    super('weekly_summaries');
  }

  protected mapRowToEntity(row: any): WeeklySummary {
    return {
      id: row.id,
      userId: row.user_id,
      weekStart: new Date(row.week_start),
      weekEnd: new Date(row.week_end),
      themes: row.themes || [],
      insights: row.insights || [],
      reflectionQuestions: row.reflection_questions || [],
      entryCount: row.entry_count,
      createdAt: new Date(row.created_at),
    };
  }

  protected mapEntityToRow(entity: Partial<WeeklySummary>): any {
    const row: any = {};

    if (entity.userId !== undefined) row.user_id = entity.userId;
    if (entity.weekStart !== undefined) row.week_start = entity.weekStart;
    if (entity.weekEnd !== undefined) row.week_end = entity.weekEnd;
    if (entity.themes !== undefined) row.themes = entity.themes;
    if (entity.insights !== undefined) row.insights = entity.insights;
    if (entity.reflectionQuestions !== undefined)
      row.reflection_questions = entity.reflectionQuestions;
    if (entity.entryCount !== undefined) row.entry_count = entity.entryCount;

    return row;
  }

  public async findByUserId(
    userId: string,
    limit?: number
  ): Promise<WeeklySummary[]> {
    try {
      let query =
        'SELECT * FROM weekly_summaries WHERE user_id = $1 ORDER BY week_start DESC';
      const params: any[] = [userId];

      if (limit) {
        query += ` LIMIT $${params.length + 1}`;
        params.push(limit);
      }

      const result = await this.db.query(query, params);
      return result.rows.map((row: any) => this.mapRowToEntity(row));
    } catch (error) {
      console.error('Error finding weekly summaries by user ID:', error);
      throw error;
    }
  }

  public async findByWeek(
    userId: string,
    weekStart: Date
  ): Promise<WeeklySummary | null> {
    try {
      const result = await this.db.query(
        'SELECT * FROM weekly_summaries WHERE user_id = $1 AND week_start = $2',
        [userId, weekStart]
      );

      if (result.rows.length === 0) {
        return null;
      }

      return this.mapRowToEntity(result.rows[0]);
    } catch (error) {
      console.error('Error finding weekly summary by week:', error);
      throw error;
    }
  }

  public async findRecentSummaries(
    userId: string,
    weeks: number = 4
  ): Promise<WeeklySummary[]> {
    try {
      const result = await this.db.query(
        `
        SELECT * FROM weekly_summaries 
        WHERE user_id = $1 
        ORDER BY week_start DESC 
        LIMIT $2
      `,
        [userId, weeks]
      );

      return result.rows.map((row: any) => this.mapRowToEntity(row));
    } catch (error) {
      console.error('Error finding recent weekly summaries:', error);
      throw error;
    }
  }
}
