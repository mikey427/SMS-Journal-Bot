import { CronScheduler } from './CronScheduler';
import { TimeZoneManager } from './TimeZoneManager';
import {
  ScheduledPrompt,
  UserSchedule,
  PromptScheduleOptions,
} from '../../types/scheduler';
import { UserPreferences } from '../../types/user';

export class PromptScheduler {
  private cronScheduler: CronScheduler;
  private timeZoneManager: TimeZoneManager;
  private scheduledPrompts: Map<string, ScheduledPrompt> = new Map();
  private userSchedules: Map<string, UserSchedule> = new Map();

  constructor(
    cronScheduler?: CronScheduler,
    timeZoneManager?: TimeZoneManager
  ) {
    this.cronScheduler = cronScheduler || new CronScheduler();
    this.timeZoneManager = timeZoneManager || new TimeZoneManager();

    // Initialize the main prompt checking job - runs every 15 minutes
    this.initializeMainScheduler();
  }

  /**
   * Initialize the main scheduler that checks for pending prompts
   */
  private initializeMainScheduler(): void {
    this.cronScheduler.scheduleJob(
      'main-prompt-checker',
      'Main Prompt Checker',
      '*/15 * * * *', // Every 15 minutes
      async () => {
        await this.checkAndSendPendingPrompts();
      }
    );
  }

  /**
   * Schedule daily prompts for a user
   */
  public async scheduleDailyPrompts(
    userId: string,
    preferences: UserPreferences
  ): Promise<boolean> {
    try {
      const userSchedule: UserSchedule = {
        userId,
        preferredTimeWindow: preferences.preferredTimeWindow,
        timeZone: preferences.timeZone,
        followUpEnabled: preferences.followUpEnabled,
        followUpDelay: 120, // 2 hours default
        nextPromptScheduled: this.timeZoneManager.getNextScheduledTime(
          preferences.preferredTimeWindow,
          preferences.timeZone
        ),
      };

      this.userSchedules.set(userId, userSchedule);

      // Create a scheduled prompt entry
      const promptId = `daily-${userId}-${Date.now()}`;
      const scheduledPrompt: ScheduledPrompt = {
        id: promptId,
        userId,
        scheduledTime: userSchedule.nextPromptScheduled!,
        timeZone: preferences.timeZone,
        promptType: 'daily',
        status: 'pending',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      this.scheduledPrompts.set(promptId, scheduledPrompt);
      return true;
    } catch (error) {
      console.error(
        `Failed to schedule daily prompts for user ${userId}:`,
        error
      );
      return false;
    }
  }

  /**
   * Schedule a follow-up prompt
   */
  public async scheduleFollowUp(
    userId: string,
    delayMinutes: number = 120
  ): Promise<string | null> {
    try {
      const userSchedule = this.userSchedules.get(userId);
      if (!userSchedule || !userSchedule.followUpEnabled) {
        return null;
      }

      const followUpTime = this.timeZoneManager.calculateFollowUpTime(
        new Date(),
        delayMinutes
      );
      const promptId = `followup-${userId}-${Date.now()}`;

      const scheduledPrompt: ScheduledPrompt = {
        id: promptId,
        userId,
        scheduledTime: followUpTime,
        timeZone: userSchedule.timeZone,
        promptType: 'followup',
        status: 'pending',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      this.scheduledPrompts.set(promptId, scheduledPrompt);
      return promptId;
    } catch (error) {
      console.error(`Failed to schedule follow-up for user ${userId}:`, error);
      return null;
    }
  }

  /**
   * Schedule a custom prompt
   */
  public async scheduleCustomPrompt(
    options: PromptScheduleOptions
  ): Promise<string | null> {
    try {
      const { userId, promptType, scheduledTime, followUpDelay } = options;
      const userSchedule = this.userSchedules.get(userId);

      if (!userSchedule) {
        throw new Error(`No schedule found for user ${userId}`);
      }

      const promptId = `${promptType}-${userId}-${Date.now()}`;
      const scheduleTime = scheduledTime || new Date();

      const scheduledPrompt: ScheduledPrompt = {
        id: promptId,
        userId,
        scheduledTime: scheduleTime,
        timeZone: userSchedule.timeZone,
        promptType,
        status: 'pending',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      this.scheduledPrompts.set(promptId, scheduledPrompt);
      return promptId;
    } catch (error) {
      console.error(`Failed to schedule custom prompt:`, error);
      return null;
    }
  }

  /**
   * Check and send pending prompts
   */
  private async checkAndSendPendingPrompts(): Promise<void> {
    const now = new Date();
    const pendingPrompts = Array.from(this.scheduledPrompts.values()).filter(
      prompt => prompt.status === 'pending' && prompt.scheduledTime <= now
    );

    for (const prompt of pendingPrompts) {
      try {
        const userSchedule = this.userSchedules.get(prompt.userId);
        if (!userSchedule) {
          continue;
        }

        // Check if we're within the user's time window for daily prompts
        if (prompt.promptType === 'daily') {
          const isWithinWindow = this.timeZoneManager.isWithinTimeWindow(
            userSchedule.preferredTimeWindow,
            userSchedule.timeZone,
            now
          );

          if (!isWithinWindow) {
            // Reschedule for next day
            await this.rescheduleDailyPrompt(prompt);
            continue;
          }
        }

        // Send the prompt (this would integrate with SMS service)
        await this.sendPrompt(prompt);

        // Mark as sent
        prompt.status = 'sent';
        prompt.updatedAt = new Date();

        // Update user schedule
        userSchedule.lastPromptSent = new Date();

        // Schedule next daily prompt if this was a daily prompt
        if (prompt.promptType === 'daily') {
          await this.scheduleNextDailyPrompt(prompt.userId, userSchedule);
        }
      } catch (error) {
        console.error(`Failed to send prompt ${prompt.id}:`, error);
      }
    }
  }

  /**
   * Send a prompt (placeholder - would integrate with SMS service)
   */
  private async sendPrompt(prompt: ScheduledPrompt): Promise<void> {
    // This would integrate with the SMS service to actually send the message
    console.log(
      `Sending ${prompt.promptType} prompt to user ${prompt.userId} at ${prompt.scheduledTime}`
    );

    // TODO: Integrate with SMS service
    // await smsService.sendPrompt(prompt.userId, prompt.promptType);
  }

  /**
   * Reschedule a daily prompt for the next day
   */
  private async rescheduleDailyPrompt(prompt: ScheduledPrompt): Promise<void> {
    const userSchedule = this.userSchedules.get(prompt.userId);
    if (!userSchedule) return;

    const nextScheduledTime = this.timeZoneManager.getNextScheduledTime(
      userSchedule.preferredTimeWindow,
      userSchedule.timeZone,
      prompt.scheduledTime
    );

    prompt.scheduledTime = nextScheduledTime;
    prompt.updatedAt = new Date();
    userSchedule.nextPromptScheduled = nextScheduledTime;
  }

  /**
   * Schedule the next daily prompt
   */
  private async scheduleNextDailyPrompt(
    userId: string,
    userSchedule: UserSchedule
  ): Promise<void> {
    const nextScheduledTime = this.timeZoneManager.getNextScheduledTime(
      userSchedule.preferredTimeWindow,
      userSchedule.timeZone
    );

    const promptId = `daily-${userId}-${Date.now()}`;
    const scheduledPrompt: ScheduledPrompt = {
      id: promptId,
      userId,
      scheduledTime: nextScheduledTime,
      timeZone: userSchedule.timeZone,
      promptType: 'daily',
      status: 'pending',
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.scheduledPrompts.set(promptId, scheduledPrompt);
    userSchedule.nextPromptScheduled = nextScheduledTime;
  }

  /**
   * Update user schedule preferences
   */
  public async updateUserSchedule(
    userId: string,
    preferences: UserPreferences
  ): Promise<boolean> {
    try {
      const existingSchedule = this.userSchedules.get(userId);

      const userSchedule: UserSchedule = {
        userId,
        preferredTimeWindow: preferences.preferredTimeWindow,
        timeZone: preferences.timeZone,
        followUpEnabled: preferences.followUpEnabled,
        followUpDelay: existingSchedule?.followUpDelay || 120,
        lastPromptSent: existingSchedule?.lastPromptSent,
        nextPromptScheduled: this.timeZoneManager.getNextScheduledTime(
          preferences.preferredTimeWindow,
          preferences.timeZone
        ),
      };

      this.userSchedules.set(userId, userSchedule);

      // Cancel existing pending daily prompts and reschedule
      await this.cancelPendingDailyPrompts(userId);
      await this.scheduleDailyPrompts(userId, preferences);

      return true;
    } catch (error) {
      console.error(`Failed to update user schedule for ${userId}:`, error);
      return false;
    }
  }

  /**
   * Cancel pending daily prompts for a user
   */
  private async cancelPendingDailyPrompts(userId: string): Promise<void> {
    for (const [promptId, prompt] of this.scheduledPrompts) {
      if (
        prompt.userId === userId &&
        prompt.promptType === 'daily' &&
        prompt.status === 'pending'
      ) {
        prompt.status = 'cancelled';
        prompt.updatedAt = new Date();
      }
    }
  }

  /**
   * Cancel a specific scheduled prompt
   */
  public async cancelPrompt(promptId: string): Promise<boolean> {
    const prompt = this.scheduledPrompts.get(promptId);
    if (prompt && prompt.status === 'pending') {
      prompt.status = 'cancelled';
      prompt.updatedAt = new Date();
      return true;
    }
    return false;
  }

  /**
   * Get user's scheduled prompts
   */
  public getUserScheduledPrompts(userId: string): ScheduledPrompt[] {
    return Array.from(this.scheduledPrompts.values()).filter(
      prompt => prompt.userId === userId
    );
  }

  /**
   * Get user's schedule
   */
  public getUserSchedule(userId: string): UserSchedule | undefined {
    return this.userSchedules.get(userId);
  }

  /**
   * Pause scheduling for a user
   */
  public async pauseUserScheduling(userId: string): Promise<boolean> {
    try {
      // Cancel all pending prompts for the user
      for (const [promptId, prompt] of this.scheduledPrompts) {
        if (prompt.userId === userId && prompt.status === 'pending') {
          prompt.status = 'cancelled';
          prompt.updatedAt = new Date();
        }
      }

      // Remove user schedule
      this.userSchedules.delete(userId);
      return true;
    } catch (error) {
      console.error(`Failed to pause scheduling for user ${userId}:`, error);
      return false;
    }
  }

  /**
   * Resume scheduling for a user
   */
  public async resumeUserScheduling(
    userId: string,
    preferences: UserPreferences
  ): Promise<boolean> {
    return await this.scheduleDailyPrompts(userId, preferences);
  }

  /**
   * Shutdown the scheduler
   */
  public shutdown(): void {
    this.cronScheduler.shutdown();
    this.scheduledPrompts.clear();
    this.userSchedules.clear();
  }
}
