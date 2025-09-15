import * as cron from 'node-cron';
import { CronJob } from '../../types/scheduler';

interface ScheduleOptions {
  scheduled?: boolean;
  timezone?: string;
}

export class CronScheduler {
  private jobs: Map<string, cron.ScheduledTask> = new Map();
  private jobMetadata: Map<string, CronJob> = new Map();

  /**
   * Schedule a new cron job
   */
  public scheduleJob(
    id: string,
    name: string,
    schedule: string,
    task: () => void | Promise<void>,
    options?: ScheduleOptions
  ): boolean {
    try {
      // Validate cron expression
      if (!cron.validate(schedule)) {
        throw new Error(`Invalid cron expression: ${schedule}`);
      }

      // Stop existing job if it exists
      this.stopJob(id);

      // Create new scheduled task
      const scheduledTask = cron.schedule(
        schedule,
        async () => {
          try {
            await task();
            this.updateJobLastRun(id);
          } catch (error) {
            console.error(`Error executing cron job ${id}:`, error);
          }
        },
        {
          scheduled: options?.scheduled ?? true,
          timezone: options?.timezone,
        } as any
      );

      // Store job and metadata
      this.jobs.set(id, scheduledTask);
      this.jobMetadata.set(id, {
        id,
        name,
        schedule,
        isActive: options?.scheduled ?? true,
        nextRun: this.calculateNextRun(schedule, options?.timezone),
      });

      return true;
    } catch (error) {
      console.error(`Failed to schedule job ${id}:`, error);
      return false;
    }
  }

  /**
   * Start a scheduled job
   */
  public startJob(id: string): boolean {
    const job = this.jobs.get(id);
    const metadata = this.jobMetadata.get(id);

    if (job && metadata) {
      job.start();
      metadata.isActive = true;
      metadata.nextRun = this.calculateNextRun(metadata.schedule);
      return true;
    }

    return false;
  }

  /**
   * Stop a scheduled job
   */
  public stopJob(id: string): boolean {
    const job = this.jobs.get(id);
    const metadata = this.jobMetadata.get(id);

    if (job) {
      job.stop();
      if (metadata) {
        metadata.isActive = false;
        metadata.nextRun = undefined;
      }
      return true;
    }

    return false;
  }

  /**
   * Remove a scheduled job completely
   */
  public removeJob(id: string): boolean {
    const job = this.jobs.get(id);

    if (job) {
      job.destroy();
      this.jobs.delete(id);
      this.jobMetadata.delete(id);
      return true;
    }

    return false;
  }

  /**
   * Get job status
   */
  public getJobStatus(id: string): CronJob | undefined {
    return this.jobMetadata.get(id);
  }

  /**
   * Get all jobs
   */
  public getAllJobs(): CronJob[] {
    return Array.from(this.jobMetadata.values());
  }

  /**
   * Check if job exists
   */
  public hasJob(id: string): boolean {
    return this.jobs.has(id);
  }

  /**
   * Update job's last run time
   */
  private updateJobLastRun(id: string): void {
    const metadata = this.jobMetadata.get(id);
    if (metadata) {
      metadata.lastRun = new Date();
      metadata.nextRun = this.calculateNextRun(metadata.schedule);
    }
  }

  /**
   * Calculate next run time for a cron expression
   */
  private calculateNextRun(schedule: string, timezone?: string): Date {
    try {
      // This is a simplified calculation - in production you might want to use a library like 'cron-parser'
      // For now, we'll estimate based on common patterns
      const now = new Date();

      // Handle common patterns
      if (schedule === '* * * * *') {
        // Every minute
        return new Date(now.getTime() + 60 * 1000);
      } else if (schedule.startsWith('*/')) {
        // Every N minutes/hours
        const parts = schedule.split(' ');
        const interval = parseInt(parts[0].substring(2));
        return new Date(now.getTime() + interval * 60 * 1000);
      } else {
        // Default to next hour for complex expressions
        const nextHour = new Date(now);
        nextHour.setHours(nextHour.getHours() + 1, 0, 0, 0);
        return nextHour;
      }
    } catch {
      // Fallback to next hour
      const nextHour = new Date();
      nextHour.setHours(nextHour.getHours() + 1, 0, 0, 0);
      return nextHour;
    }
  }

  /**
   * Shutdown all jobs
   */
  public shutdown(): void {
    for (const [id, job] of this.jobs) {
      job.destroy();
    }
    this.jobs.clear();
    this.jobMetadata.clear();
  }
}
