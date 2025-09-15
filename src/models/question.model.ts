import { BaseRepository } from '../database/base-repository';
import { Question } from '../types';

export class QuestionRepository extends BaseRepository<Question> {
  constructor() {
    super('questions');
  }

  protected mapRowToEntity(row: any): Question {
    return {
      id: row.id,
      userId: row.user_id,
      text: row.text,
      category: row.category,
      frequency: row.frequency,
      isActive: row.is_active,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
    };
  }

  protected mapEntityToRow(entity: Partial<Question>): any {
    const row: any = {};

    if (entity.userId !== undefined) row.user_id = entity.userId;
    if (entity.text !== undefined) row.text = entity.text;
    if (entity.category !== undefined) row.category = entity.category;
    if (entity.frequency !== undefined) row.frequency = entity.frequency;
    if (entity.isActive !== undefined) row.is_active = entity.isActive;

    return row;
  }

  public async findByUserId(
    userId: string,
    isActive?: boolean
  ): Promise<Question[]> {
    try {
      let query = 'SELECT * FROM questions WHERE user_id = $1';
      const params: any[] = [userId];

      if (isActive !== undefined) {
        query += ` AND is_active = $${params.length + 1}`;
        params.push(isActive);
      }

      query += ' ORDER BY created_at DESC';

      const result = await this.db.query(query, params);
      return result.rows.map((row: any) => this.mapRowToEntity(row));
    } catch (error) {
      console.error('Error finding questions by user ID:', error);
      throw error;
    }
  }

  public async findCuratedQuestions(isActive?: boolean): Promise<Question[]> {
    try {
      let query = 'SELECT * FROM questions WHERE user_id IS NULL';
      const params: any[] = [];

      if (isActive !== undefined) {
        query += ` AND is_active = $${params.length + 1}`;
        params.push(isActive);
      }

      query += ' ORDER BY created_at DESC';

      const result = await this.db.query(query, params);
      return result.rows.map((row: any) => this.mapRowToEntity(row));
    } catch (error) {
      console.error('Error finding curated questions:', error);
      throw error;
    }
  }

  public async findByCategory(
    category: string,
    userId?: string,
    isActive?: boolean
  ): Promise<Question[]> {
    try {
      let query = 'SELECT * FROM questions WHERE category = $1';
      const params: any[] = [category];

      if (userId !== undefined) {
        query += ` AND (user_id = $${params.length + 1} OR user_id IS NULL)`;
        params.push(userId);
      }

      if (isActive !== undefined) {
        query += ` AND is_active = $${params.length + 1}`;
        params.push(isActive);
      }

      query += ' ORDER BY created_at DESC';

      const result = await this.db.query(query, params);
      return result.rows.map((row: any) => this.mapRowToEntity(row));
    } catch (error) {
      console.error('Error finding questions by category:', error);
      throw error;
    }
  }

  public async findByFrequency(
    frequency: string,
    userId?: string,
    isActive?: boolean
  ): Promise<Question[]> {
    try {
      let query = 'SELECT * FROM questions WHERE frequency = $1';
      const params: any[] = [frequency];

      if (userId !== undefined) {
        query += ` AND (user_id = $${params.length + 1} OR user_id IS NULL)`;
        params.push(userId);
      }

      if (isActive !== undefined) {
        query += ` AND is_active = $${params.length + 1}`;
        params.push(isActive);
      }

      query += ' ORDER BY created_at DESC';

      const result = await this.db.query(query, params);
      return result.rows.map((row: any) => this.mapRowToEntity(row));
    } catch (error) {
      console.error('Error finding questions by frequency:', error);
      throw error;
    }
  }

  public async getRandomQuestion(
    userId: string,
    categories: string[],
    frequency: string = 'daily'
  ): Promise<Question | null> {
    try {
      const categoryPlaceholders = categories
        .map((_, index) => `$${index + 3}`)
        .join(', ');

      const result = await this.db.query(
        `
        SELECT * FROM questions 
        WHERE (user_id = $1 OR user_id IS NULL)
        AND frequency = $2
        AND category IN (${categoryPlaceholders})
        AND is_active = true
        ORDER BY RANDOM()
        LIMIT 1
      `,
        [userId, frequency, ...categories]
      );

      if (result.rows.length === 0) {
        return null;
      }

      return this.mapRowToEntity(result.rows[0]);
    } catch (error) {
      console.error('Error getting random question:', error);
      throw error;
    }
  }

  public async toggleActive(questionId: string): Promise<Question | null> {
    try {
      const result = await this.db.query(
        `
        UPDATE questions 
        SET is_active = NOT is_active
        WHERE id = $1
        RETURNING *
      `,
        [questionId]
      );

      if (result.rows.length === 0) {
        return null;
      }

      return this.mapRowToEntity(result.rows[0]);
    } catch (error) {
      console.error('Error toggling question active status:', error);
      throw error;
    }
  }
}
