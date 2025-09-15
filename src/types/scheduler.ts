export interface ScheduledPrompt {
  id: string;
  userId: string;
  scheduledTime: Date;
  timeZone: string;
  promptType: 'daily' | 'followup' | 'custom';
  status: 'pending' | 'sent' | 'cancelled';
  createdAt: Date;
  updatedAt: Date;
}

export interface UserSchedule {
  userId: string;
  preferredTimeWindow: { start: string; end: string };
  timeZone: string;
  followUpEnabled: boolean;
  followUpDelay: number; // minutes
  lastPromptSent?: Date;
  nextPromptScheduled?: Date;
}

export interface CronJob {
  id: string;
  name: string;
  schedule: string;
  isActive: boolean;
  lastRun?: Date;
  nextRun?: Date;
}

export interface TimeWindow {
  start: string; // HH:MM format
  end: string; // HH:MM format
}

export interface PromptScheduleOptions {
  userId: string;
  promptType: 'daily' | 'followup' | 'custom';
  scheduledTime?: Date;
  followUpDelay?: number;
}
