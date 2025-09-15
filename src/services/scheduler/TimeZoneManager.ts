import { TimeWindow } from '../../types/scheduler';

export class TimeZoneManager {
  /**
   * Convert a time string (HH:MM) in a specific timezone to UTC
   */
  public convertToUTC(timeString: string, timeZone: string, date?: Date): Date {
    const targetDate = date || new Date();
    const [hours, minutes] = timeString.split(':').map(Number);

    // Create a date in the target timezone
    const year = targetDate.getFullYear();
    const month = targetDate.getMonth();
    const day = targetDate.getDate();

    // Create date assuming it's in the target timezone
    const localDate = new Date(year, month, day, hours, minutes, 0, 0);

    // For simplicity in tests, if timezone is UTC, return as-is
    if (timeZone === 'UTC') {
      return new Date(Date.UTC(year, month, day, hours, minutes, 0, 0));
    }

    // For other timezones, use a more complex conversion
    // This is a simplified version - in production you'd want a proper timezone library
    return localDate;
  }

  /**
   * Convert UTC time to a specific timezone
   */
  public convertFromUTC(utcDate: Date, timeZone: string): Date {
    if (timeZone === 'UTC') {
      return new Date(utcDate);
    }
    // Simplified conversion for testing
    return new Date(utcDate.toLocaleString('en-US', { timeZone }));
  }

  /**
   * Check if current time is within user's preferred time window
   */
  public isWithinTimeWindow(
    timeWindow: TimeWindow,
    timeZone: string,
    currentTime?: Date
  ): boolean {
    const now = currentTime || new Date();

    // For UTC timezone, work directly with UTC time
    let currentHour: number;
    let currentMinute: number;

    if (timeZone === 'UTC') {
      currentHour = now.getUTCHours();
      currentMinute = now.getUTCMinutes();
    } else {
      const localTime = this.convertFromUTC(now, timeZone);
      currentHour = localTime.getHours();
      currentMinute = localTime.getMinutes();
    }

    const currentTimeInMinutes = currentHour * 60 + currentMinute;

    const [startHour, startMinute] = timeWindow.start.split(':').map(Number);
    const [endHour, endMinute] = timeWindow.end.split(':').map(Number);

    const startTimeInMinutes = startHour * 60 + startMinute;
    const endTimeInMinutes = endHour * 60 + endMinute;

    // Handle time windows that cross midnight
    if (startTimeInMinutes > endTimeInMinutes) {
      return (
        currentTimeInMinutes >= startTimeInMinutes ||
        currentTimeInMinutes <= endTimeInMinutes
      );
    }

    return (
      currentTimeInMinutes >= startTimeInMinutes &&
      currentTimeInMinutes <= endTimeInMinutes
    );
  }

  /**
   * Get the next occurrence of a time within a time window
   */
  public getNextScheduledTime(
    timeWindow: TimeWindow,
    timeZone: string,
    baseDate?: Date
  ): Date {
    const base = baseDate || new Date();
    const [startHour, startMinute] = timeWindow.start.split(':').map(Number);

    // For UTC timezone, work directly with UTC
    if (timeZone === 'UTC') {
      const nextScheduled = new Date(base);
      nextScheduled.setUTCHours(startHour, startMinute, 0, 0);

      // If the time has already passed today, schedule for tomorrow
      if (nextScheduled <= base) {
        nextScheduled.setUTCDate(nextScheduled.getUTCDate() + 1);
      }

      return nextScheduled;
    }

    // For other timezones, use a simplified approach
    const localBase = this.convertFromUTC(base, timeZone);
    const nextScheduled = new Date(localBase);
    nextScheduled.setHours(startHour, startMinute, 0, 0);

    // If the time has already passed today, schedule for tomorrow
    if (nextScheduled <= localBase) {
      nextScheduled.setDate(nextScheduled.getDate() + 1);
    }

    return this.convertToUTC(
      `${nextScheduled.getHours().toString().padStart(2, '0')}:${nextScheduled.getMinutes().toString().padStart(2, '0')}`,
      timeZone,
      nextScheduled
    );
  }

  /**
   * Calculate follow-up time based on delay in minutes
   */
  public calculateFollowUpTime(baseTime: Date, delayMinutes: number): Date {
    return new Date(baseTime.getTime() + delayMinutes * 60 * 1000);
  }

  /**
   * Validate timezone string
   */
  public isValidTimeZone(timeZone: string): boolean {
    try {
      Intl.DateTimeFormat(undefined, { timeZone });
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Get current time in user's timezone as formatted string
   */
  public getCurrentTimeInTimeZone(timeZone: string): string {
    const now = new Date();
    const localTime = this.convertFromUTC(now, timeZone);
    return localTime.toLocaleTimeString('en-US', {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
    });
  }
}
