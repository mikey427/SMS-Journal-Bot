import { CronScheduler } from '../CronScheduler';

// Mock node-cron
jest.mock('node-cron', () => ({
  schedule: jest.fn(),
  validate: jest.fn(),
}));

import * as cron from 'node-cron';

describe('CronScheduler', () => {
  let cronScheduler: CronScheduler;
  let mockScheduledTask: any;

  beforeEach(() => {
    cronScheduler = new CronScheduler();

    // Create mock scheduled task
    mockScheduledTask = {
      start: jest.fn(),
      stop: jest.fn(),
      destroy: jest.fn(),
    };

    // Reset mocks
    jest.clearAllMocks();
    (cron.schedule as jest.Mock).mockReturnValue(mockScheduledTask);
    (cron.validate as jest.Mock).mockReturnValue(true);
  });

  afterEach(() => {
    cronScheduler.shutdown();
  });

  describe('scheduleJob', () => {
    it('should schedule a new job successfully', () => {
      const taskFn = jest.fn();
      const result = cronScheduler.scheduleJob(
        'test-job',
        'Test Job',
        '* * * * *',
        taskFn
      );

      expect(result).toBe(true);
      expect(cron.validate).toHaveBeenCalledWith('* * * * *');
      expect(cron.schedule).toHaveBeenCalledWith(
        '* * * * *',
        expect.any(Function),
        { scheduled: true, timezone: undefined }
      );
    });

    it('should schedule job with custom options', () => {
      const taskFn = jest.fn();
      const options = { scheduled: false, timezone: 'America/New_York' };

      cronScheduler.scheduleJob(
        'test-job',
        'Test Job',
        '0 9 * * *',
        taskFn,
        options
      );

      expect(cron.schedule).toHaveBeenCalledWith(
        '0 9 * * *',
        expect.any(Function),
        { scheduled: false, timezone: 'America/New_York' }
      );
    });

    it('should return false for invalid cron expression', () => {
      (cron.validate as jest.Mock).mockReturnValue(false);

      const taskFn = jest.fn();
      const result = cronScheduler.scheduleJob(
        'test-job',
        'Test Job',
        'invalid',
        taskFn
      );

      expect(result).toBe(false);
      expect(cron.schedule).not.toHaveBeenCalled();
    });

    it('should stop existing job before creating new one with same id', () => {
      const taskFn = jest.fn();

      // Schedule first job
      cronScheduler.scheduleJob('test-job', 'Test Job 1', '* * * * *', taskFn);

      // Schedule second job with same id
      cronScheduler.scheduleJob('test-job', 'Test Job 2', '0 * * * *', taskFn);

      expect(mockScheduledTask.stop).toHaveBeenCalled();
      expect(cron.schedule).toHaveBeenCalledTimes(2);
    });
  });

  describe('startJob', () => {
    it('should start an existing job', () => {
      const taskFn = jest.fn();
      cronScheduler.scheduleJob('test-job', 'Test Job', '* * * * *', taskFn);

      const result = cronScheduler.startJob('test-job');

      expect(result).toBe(true);
      expect(mockScheduledTask.start).toHaveBeenCalled();
    });

    it('should return false for non-existent job', () => {
      const result = cronScheduler.startJob('non-existent');
      expect(result).toBe(false);
    });
  });

  describe('stopJob', () => {
    it('should stop an existing job', () => {
      const taskFn = jest.fn();
      cronScheduler.scheduleJob('test-job', 'Test Job', '* * * * *', taskFn);

      const result = cronScheduler.stopJob('test-job');

      expect(result).toBe(true);
      expect(mockScheduledTask.stop).toHaveBeenCalled();
    });

    it('should return false for non-existent job', () => {
      const result = cronScheduler.stopJob('non-existent');
      expect(result).toBe(false);
    });
  });

  describe('removeJob', () => {
    it('should remove an existing job', () => {
      const taskFn = jest.fn();
      cronScheduler.scheduleJob('test-job', 'Test Job', '* * * * *', taskFn);

      const result = cronScheduler.removeJob('test-job');

      expect(result).toBe(true);
      expect(mockScheduledTask.destroy).toHaveBeenCalled();
    });

    it('should return false for non-existent job', () => {
      const result = cronScheduler.removeJob('non-existent');
      expect(result).toBe(false);
    });
  });

  describe('getJobStatus', () => {
    it('should return job metadata', () => {
      const taskFn = jest.fn();
      cronScheduler.scheduleJob('test-job', 'Test Job', '* * * * *', taskFn);

      const status = cronScheduler.getJobStatus('test-job');

      expect(status).toEqual({
        id: 'test-job',
        name: 'Test Job',
        schedule: '* * * * *',
        isActive: true,
        nextRun: expect.any(Date),
      });
    });

    it('should return undefined for non-existent job', () => {
      const status = cronScheduler.getJobStatus('non-existent');
      expect(status).toBeUndefined();
    });
  });

  describe('getAllJobs', () => {
    it('should return all scheduled jobs', () => {
      const taskFn = jest.fn();
      cronScheduler.scheduleJob('job1', 'Job 1', '* * * * *', taskFn);
      cronScheduler.scheduleJob('job2', 'Job 2', '0 * * * *', taskFn);

      const jobs = cronScheduler.getAllJobs();

      expect(jobs).toHaveLength(2);
      expect(jobs[0].id).toBe('job1');
      expect(jobs[1].id).toBe('job2');
    });

    it('should return empty array when no jobs scheduled', () => {
      const jobs = cronScheduler.getAllJobs();
      expect(jobs).toHaveLength(0);
    });
  });

  describe('hasJob', () => {
    it('should return true for existing job', () => {
      const taskFn = jest.fn();
      cronScheduler.scheduleJob('test-job', 'Test Job', '* * * * *', taskFn);

      expect(cronScheduler.hasJob('test-job')).toBe(true);
    });

    it('should return false for non-existent job', () => {
      expect(cronScheduler.hasJob('non-existent')).toBe(false);
    });
  });

  describe('task execution', () => {
    it('should execute scheduled task', async () => {
      const taskFn = jest.fn().mockResolvedValue(undefined);
      cronScheduler.scheduleJob('test-job', 'Test Job', '* * * * *', taskFn);

      // Get the scheduled function and execute it
      const scheduledFunction = (cron.schedule as jest.Mock).mock.calls[0][1];
      await scheduledFunction();

      expect(taskFn).toHaveBeenCalled();
    });

    it('should handle task execution errors', async () => {
      const taskFn = jest.fn().mockRejectedValue(new Error('Task failed'));
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();

      cronScheduler.scheduleJob('test-job', 'Test Job', '* * * * *', taskFn);

      // Get the scheduled function and execute it
      const scheduledFunction = (cron.schedule as jest.Mock).mock.calls[0][1];
      await scheduledFunction();

      expect(taskFn).toHaveBeenCalled();
      expect(consoleSpy).toHaveBeenCalledWith(
        'Error executing cron job test-job:',
        expect.any(Error)
      );

      consoleSpy.mockRestore();
    });
  });

  describe('shutdown', () => {
    it('should destroy all jobs and clear collections', () => {
      const taskFn = jest.fn();
      cronScheduler.scheduleJob('job1', 'Job 1', '* * * * *', taskFn);
      cronScheduler.scheduleJob('job2', 'Job 2', '0 * * * *', taskFn);

      cronScheduler.shutdown();

      expect(mockScheduledTask.destroy).toHaveBeenCalledTimes(2);
      expect(cronScheduler.getAllJobs()).toHaveLength(0);
      expect(cronScheduler.hasJob('job1')).toBe(false);
      expect(cronScheduler.hasJob('job2')).toBe(false);
    });
  });
});
