import { TimeZoneManager } from '../TimeZoneManager';
import { TimeWindow } from '../../../types/scheduler';

describe('TimeZoneManager', () => {
  let timeZoneManager: TimeZoneManager;

  beforeEach(() => {
    timeZoneManager = new TimeZoneManager();
  });

  describe('isValidTimeZone', () => {
    it('should validate correct timezone strings', () => {
      expect(timeZoneManager.isValidTimeZone('America/New_York')).toBe(true);
      expect(timeZoneManager.isValidTimeZone('Europe/London')).toBe(true);
      expect(timeZoneManager.isValidTimeZone('UTC')).toBe(true);
    });

    it('should reject invalid timezone strings', () => {
      expect(timeZoneManager.isValidTimeZone('Invalid/Timezone')).toBe(false);
      expect(timeZoneManager.isValidTimeZone('Not_A_Timezone')).toBe(false);
    });
  });

  describe('isWithinTimeWindow', () => {
    const timeWindow: TimeWindow = { start: '09:00', end: '17:00' };

    it('should return true when current time is within window', () => {
      const testTime = new Date('2024-01-15T12:00:00Z'); // 12:00 UTC
      const result = timeZoneManager.isWithinTimeWindow(
        timeWindow,
        'UTC',
        testTime
      );
      expect(result).toBe(true);
    });

    it('should return false when current time is before window', () => {
      const testTime = new Date('2024-01-15T08:00:00Z'); // 08:00 UTC
      const result = timeZoneManager.isWithinTimeWindow(
        timeWindow,
        'UTC',
        testTime
      );
      expect(result).toBe(false);
    });

    it('should return false when current time is after window', () => {
      const testTime = new Date('2024-01-15T18:00:00Z'); // 18:00 UTC
      const result = timeZoneManager.isWithinTimeWindow(
        timeWindow,
        'UTC',
        testTime
      );
      expect(result).toBe(false);
    });

    it('should handle time windows that cross midnight', () => {
      const nightWindow: TimeWindow = { start: '22:00', end: '06:00' };

      // 23:00 should be within window
      const lateNight = new Date('2024-01-15T23:00:00Z');
      expect(
        timeZoneManager.isWithinTimeWindow(nightWindow, 'UTC', lateNight)
      ).toBe(true);

      // 03:00 should be within window
      const earlyMorning = new Date('2024-01-15T03:00:00Z');
      expect(
        timeZoneManager.isWithinTimeWindow(nightWindow, 'UTC', earlyMorning)
      ).toBe(true);

      // 12:00 should not be within window
      const midday = new Date('2024-01-15T12:00:00Z');
      expect(
        timeZoneManager.isWithinTimeWindow(nightWindow, 'UTC', midday)
      ).toBe(false);
    });
  });

  describe('getNextScheduledTime', () => {
    const timeWindow: TimeWindow = { start: '09:00', end: '17:00' };

    it('should schedule for today if current time is before window', () => {
      const baseTime = new Date('2024-01-15T08:00:00Z'); // 08:00 UTC
      const nextTime = timeZoneManager.getNextScheduledTime(
        timeWindow,
        'UTC',
        baseTime
      );

      expect(nextTime.getUTCHours()).toBe(9);
      expect(nextTime.getUTCMinutes()).toBe(0);
      expect(nextTime.getUTCDate()).toBe(15); // Same day
    });

    it('should schedule for tomorrow if current time is after window', () => {
      const baseTime = new Date('2024-01-15T18:00:00Z'); // 18:00 UTC
      const nextTime = timeZoneManager.getNextScheduledTime(
        timeWindow,
        'UTC',
        baseTime
      );

      expect(nextTime.getUTCHours()).toBe(9);
      expect(nextTime.getUTCMinutes()).toBe(0);
      expect(nextTime.getUTCDate()).toBe(16); // Next day
    });

    it('should schedule for tomorrow if current time is within window', () => {
      const baseTime = new Date('2024-01-15T12:00:00Z'); // 12:00 UTC (within window)
      const nextTime = timeZoneManager.getNextScheduledTime(
        timeWindow,
        'UTC',
        baseTime
      );

      expect(nextTime.getUTCHours()).toBe(9);
      expect(nextTime.getUTCMinutes()).toBe(0);
      expect(nextTime.getUTCDate()).toBe(16); // Next day
    });
  });

  describe('calculateFollowUpTime', () => {
    it('should add specified minutes to base time', () => {
      const baseTime = new Date('2024-01-15T12:00:00Z');
      const followUpTime = timeZoneManager.calculateFollowUpTime(baseTime, 120);

      expect(followUpTime.getTime()).toBe(baseTime.getTime() + 120 * 60 * 1000);
      expect(followUpTime.getUTCHours()).toBe(14); // 2 hours later
    });

    it('should handle zero delay', () => {
      const baseTime = new Date('2024-01-15T12:00:00Z');
      const followUpTime = timeZoneManager.calculateFollowUpTime(baseTime, 0);

      expect(followUpTime.getTime()).toBe(baseTime.getTime());
    });
  });

  describe('getCurrentTimeInTimeZone', () => {
    it('should return formatted time string', () => {
      // Mock the current time
      const mockDate = new Date('2024-01-15T12:30:45Z');
      jest.spyOn(global, 'Date').mockImplementation(() => mockDate as any);

      const timeString = timeZoneManager.getCurrentTimeInTimeZone('UTC');
      expect(timeString).toMatch(/^\d{2}:\d{2}$/); // HH:MM format

      // Restore Date
      jest.restoreAllMocks();
    });
  });

  describe('convertToUTC and convertFromUTC', () => {
    it('should convert time correctly for UTC timezone', () => {
      const timeString = '12:00';
      const testDate = new Date('2024-01-15T00:00:00Z');

      // Convert to UTC
      const utcTime = timeZoneManager.convertToUTC(timeString, 'UTC', testDate);
      expect(utcTime.getUTCHours()).toBe(12);
      expect(utcTime.getUTCMinutes()).toBe(0);

      // Convert back from UTC
      const localTime = timeZoneManager.convertFromUTC(utcTime, 'UTC');
      expect(localTime.getUTCHours()).toBe(12);
      expect(localTime.getUTCMinutes()).toBe(0);
    });
  });
});
