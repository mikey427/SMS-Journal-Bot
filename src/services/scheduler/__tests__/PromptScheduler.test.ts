import { PromptScheduler } from '../PromptScheduler';
import { CronScheduler } from '../CronScheduler';
import { TimeZoneManager } from '../TimeZoneManager';
import { UserPreferences } from '../../../types/user';

// Mock the dependencies
jest.mock('../CronScheduler');
jest.mock('../TimeZoneManager');

describe('PromptScheduler', () => {
  let promptScheduler: PromptScheduler;
  let mockCronScheduler: jest.Mocked<CronScheduler>;
  let mockTimeZoneManager: jest.Mocked<TimeZoneManager>;

  const mockUserPreferences: UserPreferences = {
    timeZone: 'America/New_York',
    preferredTimeWindow: { start: '09:00', end: '17:00' },
    questionCategories: ['general'],
    followUpEnabled: true,
    emailSummaryEnabled: true,
  };

  beforeEach(() => {
    // Create mocked instances
    mockCronScheduler = {
      scheduleJob: jest.fn().mockReturnValue(true),
      startJob: jest.fn().mockReturnValue(true),
      stopJob: jest.fn().mockReturnValue(true),
      removeJob: jest.fn().mockReturnValue(true),
      getJobStatus: jest.fn(),
      getAllJobs: jest.fn().mockReturnValue([]),
      hasJob: jest.fn().mockReturnValue(false),
      shutdown: jest.fn(),
    } as any;

    mockTimeZoneManager = {
      convertToUTC: jest.fn(),
      convertFromUTC: jest.fn(),
      isWithinTimeWindow: jest.fn().mockReturnValue(true),
      getNextScheduledTime: jest
        .fn()
        .mockReturnValue(new Date('2024-01-16T09:00:00Z')),
      calculateFollowUpTime: jest
        .fn()
        .mockReturnValue(new Date('2024-01-15T14:00:00Z')),
      isValidTimeZone: jest.fn().mockReturnValue(true),
      getCurrentTimeInTimeZone: jest.fn().mockReturnValue('12:00'),
    } as any;

    // Mock constructors
    (CronScheduler as jest.Mock).mockImplementation(() => mockCronScheduler);
    (TimeZoneManager as jest.Mock).mockImplementation(
      () => mockTimeZoneManager
    );

    promptScheduler = new PromptScheduler();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('constructor', () => {
    it('should initialize with default dependencies', () => {
      expect(CronScheduler).toHaveBeenCalled();
      expect(TimeZoneManager).toHaveBeenCalled();
    });

    it('should initialize main scheduler job', () => {
      expect(mockCronScheduler.scheduleJob).toHaveBeenCalledWith(
        'main-prompt-checker',
        'Main Prompt Checker',
        '*/15 * * * *',
        expect.any(Function)
      );
    });

    it('should accept custom dependencies', () => {
      const customCron = new CronScheduler();
      const customTimeZone = new TimeZoneManager();

      const customScheduler = new PromptScheduler(customCron, customTimeZone);
      expect(customScheduler).toBeInstanceOf(PromptScheduler);
    });
  });

  describe('scheduleDailyPrompts', () => {
    it('should schedule daily prompts for a user', async () => {
      const result = await promptScheduler.scheduleDailyPrompts(
        'user123',
        mockUserPreferences
      );

      expect(result).toBe(true);
      expect(mockTimeZoneManager.getNextScheduledTime).toHaveBeenCalledWith(
        mockUserPreferences.preferredTimeWindow,
        mockUserPreferences.timeZone
      );
    });

    it('should handle scheduling errors', async () => {
      mockTimeZoneManager.getNextScheduledTime.mockImplementation(() => {
        throw new Error('Scheduling error');
      });

      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
      const result = await promptScheduler.scheduleDailyPrompts(
        'user123',
        mockUserPreferences
      );

      expect(result).toBe(false);
      expect(consoleSpy).toHaveBeenCalled();
      consoleSpy.mockRestore();
    });
  });

  describe('scheduleFollowUp', () => {
    it('should schedule follow-up when enabled', async () => {
      // First schedule daily prompts to set up user schedule
      await promptScheduler.scheduleDailyPrompts(
        'user123',
        mockUserPreferences
      );

      const result = await promptScheduler.scheduleFollowUp('user123', 120);

      expect(result).toBeTruthy();
      expect(mockTimeZoneManager.calculateFollowUpTime).toHaveBeenCalledWith(
        expect.any(Date),
        120
      );
    });

    it('should return null when follow-up is disabled', async () => {
      const preferencesWithoutFollowUp = {
        ...mockUserPreferences,
        followUpEnabled: false,
      };

      await promptScheduler.scheduleDailyPrompts(
        'user123',
        preferencesWithoutFollowUp
      );
      const result = await promptScheduler.scheduleFollowUp('user123', 120);

      expect(result).toBeNull();
    });

    it('should return null when user schedule not found', async () => {
      const result = await promptScheduler.scheduleFollowUp(
        'unknown-user',
        120
      );
      expect(result).toBeNull();
    });

    it('should use default delay when not specified', async () => {
      await promptScheduler.scheduleDailyPrompts(
        'user123',
        mockUserPreferences
      );
      await promptScheduler.scheduleFollowUp('user123');

      expect(mockTimeZoneManager.calculateFollowUpTime).toHaveBeenCalledWith(
        expect.any(Date),
        120
      );
    });
  });

  describe('scheduleCustomPrompt', () => {
    it('should schedule custom prompt successfully', async () => {
      await promptScheduler.scheduleDailyPrompts(
        'user123',
        mockUserPreferences
      );

      const options = {
        userId: 'user123',
        promptType: 'custom' as const,
        scheduledTime: new Date('2024-01-15T15:00:00Z'),
      };

      const result = await promptScheduler.scheduleCustomPrompt(options);
      expect(result).toBeTruthy();
    });

    it('should handle missing user schedule', async () => {
      const options = {
        userId: 'unknown-user',
        promptType: 'custom' as const,
      };

      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
      const result = await promptScheduler.scheduleCustomPrompt(options);

      expect(result).toBeNull();
      expect(consoleSpy).toHaveBeenCalled();
      consoleSpy.mockRestore();
    });
  });

  describe('updateUserSchedule', () => {
    it('should update existing user schedule', async () => {
      // First create a schedule
      await promptScheduler.scheduleDailyPrompts(
        'user123',
        mockUserPreferences
      );

      const updatedPreferences = {
        ...mockUserPreferences,
        preferredTimeWindow: { start: '10:00', end: '18:00' },
      };

      const result = await promptScheduler.updateUserSchedule(
        'user123',
        updatedPreferences
      );
      expect(result).toBe(true);
    });

    it('should handle update errors', async () => {
      mockTimeZoneManager.getNextScheduledTime.mockImplementation(() => {
        throw new Error('Update error');
      });

      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
      const result = await promptScheduler.updateUserSchedule(
        'user123',
        mockUserPreferences
      );

      expect(result).toBe(false);
      expect(consoleSpy).toHaveBeenCalled();
      consoleSpy.mockRestore();
    });
  });

  describe('cancelPrompt', () => {
    it('should cancel pending prompt', async () => {
      await promptScheduler.scheduleDailyPrompts(
        'user123',
        mockUserPreferences
      );
      const prompts = promptScheduler.getUserScheduledPrompts('user123');
      const promptId = prompts[0]?.id;

      if (promptId) {
        const result = await promptScheduler.cancelPrompt(promptId);
        expect(result).toBe(true);
      }
    });

    it('should return false for non-existent prompt', async () => {
      const result = await promptScheduler.cancelPrompt('non-existent');
      expect(result).toBe(false);
    });
  });

  describe('getUserScheduledPrompts', () => {
    it('should return user scheduled prompts', async () => {
      await promptScheduler.scheduleDailyPrompts(
        'user123',
        mockUserPreferences
      );
      const prompts = promptScheduler.getUserScheduledPrompts('user123');

      expect(prompts).toHaveLength(1);
      expect(prompts[0].userId).toBe('user123');
      expect(prompts[0].promptType).toBe('daily');
    });

    it('should return empty array for user with no prompts', () => {
      const prompts = promptScheduler.getUserScheduledPrompts('unknown-user');
      expect(prompts).toHaveLength(0);
    });
  });

  describe('getUserSchedule', () => {
    it('should return user schedule', async () => {
      await promptScheduler.scheduleDailyPrompts(
        'user123',
        mockUserPreferences
      );
      const schedule = promptScheduler.getUserSchedule('user123');

      expect(schedule).toBeDefined();
      expect(schedule?.userId).toBe('user123');
      expect(schedule?.timeZone).toBe(mockUserPreferences.timeZone);
    });

    it('should return undefined for non-existent user', () => {
      const schedule = promptScheduler.getUserSchedule('unknown-user');
      expect(schedule).toBeUndefined();
    });
  });

  describe('pauseUserScheduling', () => {
    it('should pause scheduling for user', async () => {
      await promptScheduler.scheduleDailyPrompts(
        'user123',
        mockUserPreferences
      );
      const result = await promptScheduler.pauseUserScheduling('user123');

      expect(result).toBe(true);
      expect(promptScheduler.getUserSchedule('user123')).toBeUndefined();
    });

    it('should handle pause errors', async () => {
      // Mock an error scenario
      const originalDelete = Map.prototype.delete;
      Map.prototype.delete = jest.fn().mockImplementation(() => {
        throw new Error('Delete error');
      });

      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
      const result = await promptScheduler.pauseUserScheduling('user123');

      expect(result).toBe(false);
      expect(consoleSpy).toHaveBeenCalled();

      // Restore
      Map.prototype.delete = originalDelete;
      consoleSpy.mockRestore();
    });
  });

  describe('resumeUserScheduling', () => {
    it('should resume scheduling for user', async () => {
      const result = await promptScheduler.resumeUserScheduling(
        'user123',
        mockUserPreferences
      );
      expect(result).toBe(true);
    });
  });

  describe('shutdown', () => {
    it('should shutdown scheduler and clear data', () => {
      promptScheduler.shutdown();

      expect(mockCronScheduler.shutdown).toHaveBeenCalled();
      expect(promptScheduler.getUserScheduledPrompts('user123')).toHaveLength(
        0
      );
    });
  });

  describe('checkAndSendPendingPrompts', () => {
    it('should process pending prompts within time window', async () => {
      // Schedule a prompt
      await promptScheduler.scheduleDailyPrompts(
        'user123',
        mockUserPreferences
      );

      // Mock that we're within time window
      mockTimeZoneManager.isWithinTimeWindow.mockReturnValue(true);

      // Get the main scheduler function and execute it
      const mainSchedulerCall = mockCronScheduler.scheduleJob.mock.calls.find(
        call => call[0] === 'main-prompt-checker'
      );

      if (mainSchedulerCall) {
        const schedulerFunction = mainSchedulerCall[3];

        // Mock console.log to capture prompt sending
        const consoleSpy = jest.spyOn(console, 'log').mockImplementation();

        await schedulerFunction();

        // Should attempt to send prompt
        expect(consoleSpy).toHaveBeenCalledWith(
          expect.stringContaining('Sending daily prompt to user user123')
        );

        consoleSpy.mockRestore();
      }
    });

    it('should reschedule daily prompts outside time window', async () => {
      await promptScheduler.scheduleDailyPrompts(
        'user123',
        mockUserPreferences
      );

      // Mock that we're outside time window
      mockTimeZoneManager.isWithinTimeWindow.mockReturnValue(false);

      const mainSchedulerCall = mockCronScheduler.scheduleJob.mock.calls.find(
        call => call[0] === 'main-prompt-checker'
      );

      if (mainSchedulerCall) {
        const schedulerFunction = mainSchedulerCall[3];
        await schedulerFunction();

        // Should reschedule for next day
        expect(mockTimeZoneManager.getNextScheduledTime).toHaveBeenCalled();
      }
    });
  });
});
