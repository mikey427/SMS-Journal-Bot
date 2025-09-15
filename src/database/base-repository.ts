import { PoolClient } from 'pg';
import DatabaseConnection from './connection';

export abstract class BaseRepository<T> {
  protected db: DatabaseConnection;
  protected tableName: string;

  constructor(tableName: string) {
    this.db = DatabaseConnection.getInstance();
    this.tableName = tableName;
  }

  protected abstract mapRowToEntity(row: any): T;
  protected abstract mapEntityToRow(entity: Partial<T>): any;

  public async findById(id: string): Promise<T | null> {
    try {
      const result = await this.db.query(
        `SELECT * FROM ${this.tableName} WHERE id = $1`,
        [id]
      );

      if (result.rows.length === 0) {
        return null;
      }

      return this.mapRowToEntity(result.rows[0]);
    } catch (error) {
      console.error(`Error finding ${this.tableName} by id:`, error);
      throw error;
    }
  }

  public async findAll(limit?: number, offset?: number): Promise<T[]> {
    try {
      let query = `SELECT * FROM ${this.tableName} ORDER BY created_at DESC`;
      const params: any[] = [];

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
      console.error(`Error finding all ${this.tableName}:`, error);
      throw error;
    }
  }

  public async create(entity: Partial<T>): Promise<T> {
    try {
      const row = this.mapEntityToRow(entity);
      const columns = Object.keys(row);
      const values = Object.values(row);
      const placeholders = values.map((_, index) => `$${index + 1}`);

      const query = `
        INSERT INTO ${this.tableName} (${columns.join(', ')})
        VALUES (${placeholders.join(', ')})
        RETURNING *
      `;

      const result = await this.db.query(query, values);
      return this.mapRowToEntity(result.rows[0]);
    } catch (error) {
      console.error(`Error creating ${this.tableName}:`, error);
      throw error;
    }
  }

  public async update(id: string, entity: Partial<T>): Promise<T | null> {
    try {
      const row = this.mapEntityToRow(entity);
      const columns = Object.keys(row);
      const values = Object.values(row);

      if (columns.length === 0) {
        throw new Error('No fields to update');
      }

      const setClause = columns
        .map((col, index) => `${col} = $${index + 2}`)
        .join(', ');
      const query = `
        UPDATE ${this.tableName}
        SET ${setClause}
        WHERE id = $1
        RETURNING *
      `;

      const result = await this.db.query(query, [id, ...values]);

      if (result.rows.length === 0) {
        return null;
      }

      return this.mapRowToEntity(result.rows[0]);
    } catch (error) {
      console.error(`Error updating ${this.tableName}:`, error);
      throw error;
    }
  }

  public async delete(id: string): Promise<boolean> {
    try {
      const result = await this.db.query(
        `DELETE FROM ${this.tableName} WHERE id = $1`,
        [id]
      );

      return result.rowCount > 0;
    } catch (error) {
      console.error(`Error deleting ${this.tableName}:`, error);
      throw error;
    }
  }

  public async count(): Promise<number> {
    try {
      const result = await this.db.query(
        `SELECT COUNT(*) FROM ${this.tableName}`
      );
      return parseInt(result.rows[0].count);
    } catch (error) {
      console.error(`Error counting ${this.tableName}:`, error);
      throw error;
    }
  }

  protected async executeInTransaction<R>(
    callback: (client: PoolClient) => Promise<R>
  ): Promise<R> {
    return await this.db.transaction(callback);
  }
}
