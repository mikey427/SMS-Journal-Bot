import { BaseRepository } from '../database/base-repository';
import { Subscription } from '../types';

export class SubscriptionRepository extends BaseRepository<Subscription> {
  constructor() {
    super('subscriptions');
  }

  protected mapRowToEntity(row: any): Subscription {
    return {
      id: row.id,
      userId: row.user_id,
      status: row.status,
      planType: row.plan_type,
      amount: parseFloat(row.amount),
      currency: row.currency,
      currentPeriodStart: new Date(row.current_period_start),
      currentPeriodEnd: new Date(row.current_period_end),
      trialEnd: row.trial_end ? new Date(row.trial_end) : undefined,
      cancelledAt: row.cancelled_at ? new Date(row.cancelled_at) : undefined,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
    };
  }

  protected mapEntityToRow(entity: Partial<Subscription>): any {
    const row: any = {};

    if (entity.userId !== undefined) row.user_id = entity.userId;
    if (entity.status !== undefined) row.status = entity.status;
    if (entity.planType !== undefined) row.plan_type = entity.planType;
    if (entity.amount !== undefined) row.amount = entity.amount;
    if (entity.currency !== undefined) row.currency = entity.currency;
    if (entity.currentPeriodStart !== undefined)
      row.current_period_start = entity.currentPeriodStart;
    if (entity.currentPeriodEnd !== undefined)
      row.current_period_end = entity.currentPeriodEnd;
    if (entity.trialEnd !== undefined) row.trial_end = entity.trialEnd;
    if (entity.cancelledAt !== undefined) row.cancelled_at = entity.cancelledAt;

    return row;
  }

  public async findByUserId(userId: string): Promise<Subscription | null> {
    try {
      const result = await this.db.query(
        'SELECT * FROM subscriptions WHERE user_id = $1',
        [userId]
      );

      if (result.rows.length === 0) {
        return null;
      }

      return this.mapRowToEntity(result.rows[0]);
    } catch (error) {
      console.error('Error finding subscription by user ID:', error);
      throw error;
    }
  }

  public async findActiveSubscriptions(): Promise<Subscription[]> {
    try {
      const result = await this.db.query(
        "SELECT * FROM subscriptions WHERE status IN ('trial', 'active') ORDER BY created_at DESC"
      );

      return result.rows.map((row: any) => this.mapRowToEntity(row));
    } catch (error) {
      console.error('Error finding active subscriptions:', error);
      throw error;
    }
  }

  public async findExpiredTrials(): Promise<Subscription[]> {
    try {
      const result = await this.db.query(
        "SELECT * FROM subscriptions WHERE status = 'trial' AND trial_end < NOW()"
      );

      return result.rows.map((row: any) => this.mapRowToEntity(row));
    } catch (error) {
      console.error('Error finding expired trials:', error);
      throw error;
    }
  }

  public async cancelSubscription(
    subscriptionId: string
  ): Promise<Subscription | null> {
    try {
      const result = await this.db.query(
        `
        UPDATE subscriptions 
        SET status = 'cancelled', cancelled_at = NOW()
        WHERE id = $1
        RETURNING *
      `,
        [subscriptionId]
      );

      if (result.rows.length === 0) {
        return null;
      }

      return this.mapRowToEntity(result.rows[0]);
    } catch (error) {
      console.error('Error cancelling subscription:', error);
      throw error;
    }
  }

  public async reactivateSubscription(
    subscriptionId: string
  ): Promise<Subscription | null> {
    try {
      const result = await this.db.query(
        `
        UPDATE subscriptions 
        SET status = 'active', cancelled_at = NULL
        WHERE id = $1
        RETURNING *
      `,
        [subscriptionId]
      );

      if (result.rows.length === 0) {
        return null;
      }

      return this.mapRowToEntity(result.rows[0]);
    } catch (error) {
      console.error('Error reactivating subscription:', error);
      throw error;
    }
  }
}
