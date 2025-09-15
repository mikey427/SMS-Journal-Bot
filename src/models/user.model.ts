import { BaseRepository } from "../database/base-repository";
import { User, UserPreferences, Subscription, AIPersonality } from "../types";

export class UserRepository extends BaseRepository<User> {
  constructor() {
    super("users");
  }

  protected mapRowToEntity(row: any): User {
    return {
      id: row.id,
      phoneNumber: row.phone_number,
      createdAt: new Date(row.created_at),
      preferences: row.preferences || this.getDefaultPreferences(),
      subscription: {} as Subscription, // Will be populated by join or separate query
      aiPersonality: row.ai_personality || this.getDefaultAIPersonality(),
    };
  }

  protected mapEntityToRow(entity: Partial<User>): any {
    const row: any = {};

    if (entity.phoneNumber !== undefined) row.phone_number = entity.phoneNumber;
    if (entity.preferences !== undefined)
      row.preferences = JSON.stringify(entity.preferences);
    if (entity.aiPersonality !== undefined)
      row.ai_personality = JSON.stringify(entity.aiPersonality);

    return row;
  }

  public async findByPhoneNumber(phoneNumber: string): Promise<User | null> {
    try {
      const result = await this.db.query(
        "SELECT * FROM users WHERE phone_number = $1",
        [phoneNumber],
      );

      if (result.rows.length === 0) {
        return null;
      }

      return this.mapRowToEntity(result.rows[0]);
    } catch (error) {
      console.error("Error finding user by phone number:", error);
      throw error;
    }
  }

  public async findWithSubscription(userId: string): Promise<User | null> {
    try {
      const result = await this.db.query(
        `
        SELECT 
          u.*,
          s.id as sub_id,
          s.status as sub_status,
          s.plan_type,
          s.amount,
          s.currency,
          s.current_period_start,
          s.current_period_end,
          s.trial_end,
          s.cancelled_at,
          s.created_at as sub_created_at,
          s.updated_at as sub_updated_at
        FROM users u
        LEFT JOIN subscriptions s ON u.id = s.user_id
        WHERE u.id = $1
      `,
        [userId],
      );

      if (result.rows.length === 0) {
        return null;
      }

      const row = result.rows[0];
      const user = this.mapRowToEntity(row);

      if (row.sub_id) {
        user.subscription = {
          id: row.sub_id,
          userId: userId,
          status: row.sub_status,
          planType: row.plan_type,
          amount: parseFloat(row.amount),
          currency: row.currency,
          currentPeriodStart: new Date(row.current_period_start),
          currentPeriodEnd: new Date(row.current_period_end),
          trialEnd: row.trial_end ? new Date(row.trial_end) : undefined,
          cancelledAt: row.cancelled_at
            ? new Date(row.cancelled_at)
            : undefined,
          createdAt: new Date(row.sub_created_at),
          updatedAt: new Date(row.sub_updated_at),
        };
      }

      return user;
    } catch (error) {
      console.error("Error finding user with subscription:", error);
      throw error;
    }
  }

  public async updatePreferences(
    userId: string,
    preferences: Partial<UserPreferences>,
  ): Promise<User | null> {
    try {
      const currentUser = await this.findById(userId);
      if (!currentUser) {
        return null;
      }

      const updatedPreferences = { ...currentUser.preferences, ...preferences };
      return await this.update(userId, { preferences: updatedPreferences });
    } catch (error) {
      console.error("Error updating user preferences:", error);
      throw error;
    }
  }

  public async updateAIPersonality(
    userId: string,
    aiPersonality: Partial<AIPersonality>,
  ): Promise<User | null> {
    try {
      const currentUser = await this.findById(userId);
      if (!currentUser) {
        return null;
      }

      const updatedPersonality = {
        ...currentUser.aiPersonality,
        ...aiPersonality,
      };
      return await this.update(userId, { aiPersonality: updatedPersonality });
    } catch (error) {
      console.error("Error updating user AI personality:", error);
      throw error;
    }
  }

  private getDefaultPreferences(): UserPreferences {
    return {
      timeZone: "America/New_York",
      preferredTimeWindow: { start: "09:00", end: "21:00" },
      questionCategories: ["Daily Reflection", "Gratitude", "Personal Growth"],
      followUpEnabled: true,
      emailSummaryEnabled: true,
    };
  }

  private getDefaultAIPersonality(): AIPersonality {
    return {
      conversationalDepth: 5,
      responseLength: "medium",
      followUpFrequency: 5,
      emotionalSensitivity: 5,
      conversationStyle: "conversational",
    };
  }
}
