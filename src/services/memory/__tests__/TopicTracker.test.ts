import { TopicTracker } from '../TopicTracker';
import {
  TopicRepository,
  TopicMentionRepository,
} from '../../../models/memory.model';
import { Topic, TopicMention } from '../../../types';

// Mock the repositories
jest.mock('../../../models/memory.model');

describe('TopicTracker', () => {
  let topicTracker: TopicTracker;
  let mockTopicRepository: jest.Mocked<TopicRepository>;
  let mockTopicMentionRepository: jest.Mocked<TopicMentionRepository>;

  beforeEach(() => {
    jest.clearAllMocks();

    mockTopicRepository = new TopicRepository() as jest.Mocked<TopicRepository>;
    mockTopicMentionRepository =
      new TopicMentionRepository() as jest.Mocked<TopicMentionRepository>;

    topicTracker = new TopicTracker();
    (topicTracker as any).topicRepository = mockTopicRepository;
    (topicTracker as any).topicMentionRepository = mockTopicMentionRepository;
  });

  describe('analyzeMessage', () => {
    it('should extract work-related topics', () => {
      const message =
        'I had a terrible meeting with my boss today about the project deadline.';
      const analysis = topicTracker.analyzeMessage(message);

      expect(analysis.extractedTopics).toContain('work');
      expect(analysis.sentiment).toBe('negative');
      expect(analysis.category).toBe('Work & Career');
      expect(analysis.importance).toBeGreaterThanOrEqual(1);
    });

    it('should extract family-related topics', () => {
      const message =
        'I spent time with my family today and we had a great dinner together.';
      const analysis = topicTracker.analyzeMessage(message);

      expect(analysis.extractedTopics).toContain('family');
      expect(analysis.sentiment).toBe('positive');
      expect(analysis.category).toBe('Relationships');
    });

    it('should extract multiple topics', () => {
      const message =
        "I'm worried about work but excited about my family vacation next week.";
      const analysis = topicTracker.analyzeMessage(message);

      expect(analysis.extractedTopics).toContain('work');
      expect(analysis.extractedTopics).toContain('family');
      expect(analysis.extractedTopics).toContain('emotions');
    });

    it('should handle neutral sentiment', () => {
      const message = 'I went to work today and completed my tasks.';
      const analysis = topicTracker.analyzeMessage(message);

      expect(analysis.sentiment).toBe('neutral');
    });

    it('should return empty topics for generic messages', () => {
      const message = 'Hello, how are you?';
      const analysis = topicTracker.analyzeMessage(message);

      expect(analysis.extractedTopics).toHaveLength(0);
      expect(analysis.category).toBe('general');
    });
  });

  describe('trackTopicsInMessage', () => {
    const userId = 'user-123';
    const conversationId = 'conv-123';
    const messageId = 'msg-123';

    it('should create new topic and mention for first occurrence', async () => {
      const message = 'I went to work today.';

      mockTopicRepository.findByName.mockResolvedValue(null);
      mockTopicRepository.create.mockResolvedValue({
        id: 'topic-123',
        userId,
        name: 'work',
        category: 'Work & Career',
        importance: 2,
        mentions: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      mockTopicMentionRepository.create.mockResolvedValue({
        id: 'mention-123',
        topicId: 'topic-123',
        conversationId,
        messageId,
        context: 'I went to work today.',
        sentiment: 'neutral',
        timestamp: new Date(),
      });

      const mentions = await topicTracker.trackTopicsInMessage(
        userId,
        conversationId,
        messageId,
        message
      );

      expect(mockTopicRepository.findByName).toHaveBeenCalledWith(
        userId,
        'work'
      );
      expect(mockTopicRepository.create).toHaveBeenCalled();
      expect(mockTopicMentionRepository.create).toHaveBeenCalled();
      expect(mentions).toHaveLength(1);
      expect(mentions[0].sentiment).toBe('neutral');
    });

    it('should update existing topic importance', async () => {
      const message = 'Work is going well today.';
      const existingTopic: Topic = {
        id: 'topic-123',
        userId,
        name: 'work',
        category: 'Work & Career',
        importance: 3,
        mentions: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockTopicRepository.findByName.mockResolvedValue(existingTopic);
      mockTopicRepository.updateImportance.mockResolvedValue(existingTopic);
      mockTopicMentionRepository.create.mockResolvedValue({
        id: 'mention-123',
        topicId: 'topic-123',
        conversationId,
        messageId,
        context: 'Work is going well today.',
        sentiment: 'positive',
        timestamp: new Date(),
      });

      await topicTracker.trackTopicsInMessage(
        userId,
        conversationId,
        messageId,
        message
      );

      expect(mockTopicRepository.updateImportance).toHaveBeenCalledWith(
        'topic-123',
        4
      );
    });

    it('should handle multiple topics in one message', async () => {
      const message = "I'm happy about my family but worried about work.";

      mockTopicRepository.findByName.mockResolvedValue(null);
      mockTopicRepository.create
        .mockResolvedValueOnce({
          id: 'topic-family',
          userId,
          name: 'family',
          category: 'Relationships',
          importance: 2,
          mentions: [],
          createdAt: new Date(),
          updatedAt: new Date(),
        })
        .mockResolvedValueOnce({
          id: 'topic-work',
          userId,
          name: 'work',
          category: 'Work & Career',
          importance: 2,
          mentions: [],
          createdAt: new Date(),
          updatedAt: new Date(),
        })
        .mockResolvedValueOnce({
          id: 'topic-emotions',
          userId,
          name: 'emotions',
          category: 'Personal Growth',
          importance: 2,
          mentions: [],
          createdAt: new Date(),
          updatedAt: new Date(),
        });

      mockTopicMentionRepository.create.mockResolvedValue({
        id: 'mention-123',
        topicId: 'topic-123',
        conversationId,
        messageId,
        context: message,
        sentiment: 'neutral',
        timestamp: new Date(),
      });

      const mentions = await topicTracker.trackTopicsInMessage(
        userId,
        conversationId,
        messageId,
        message
      );

      expect(mentions.length).toBeGreaterThan(1);
      expect(mockTopicRepository.create).toHaveBeenCalledTimes(3);
    });
  });

  describe('getRelevantTopics', () => {
    it('should return top topics with recent mentions', async () => {
      const mockTopics: Topic[] = [
        {
          id: 'topic-1',
          userId: 'user-123',
          name: 'work',
          category: 'Work & Career',
          importance: 8,
          mentions: [],
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          id: 'topic-2',
          userId: 'user-123',
          name: 'family',
          category: 'Relationships',
          importance: 6,
          mentions: [],
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];

      const mockMentions: TopicMention[] = [
        {
          id: 'mention-1',
          topicId: 'topic-1',
          conversationId: 'conv-1',
          messageId: 'msg-1',
          context: 'Work context',
          sentiment: 'neutral',
          timestamp: new Date(),
        },
      ];

      mockTopicRepository.getTopTopics.mockResolvedValue(mockTopics);
      mockTopicMentionRepository.getRecentMentions.mockResolvedValue(
        mockMentions
      );

      const relevantTopics = await topicTracker.getRelevantTopics(
        'user-123',
        5
      );

      expect(mockTopicRepository.getTopTopics).toHaveBeenCalledWith(
        'user-123',
        5
      );
      expect(relevantTopics).toHaveLength(2);
      expect(relevantTopics[0].mentions).toHaveLength(1);
    });
  });

  describe('getTopicsForFollowUp', () => {
    it('should return topics not mentioned recently', async () => {
      const mockTopics: Topic[] = [
        {
          id: 'topic-1',
          userId: 'user-123',
          name: 'work',
          category: 'Work & Career',
          importance: 8,
          mentions: [],
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];

      const oldDate = new Date();
      oldDate.setDate(oldDate.getDate() - 10);

      const oldMentions: TopicMention[] = [
        {
          id: 'mention-1',
          topicId: 'topic-1',
          conversationId: 'conv-1',
          messageId: 'msg-1',
          context: 'Old work context',
          sentiment: 'neutral',
          timestamp: oldDate,
        },
      ];

      mockTopicRepository.findByUserId.mockResolvedValue(mockTopics);
      mockTopicMentionRepository.getRecentMentions.mockResolvedValue(
        oldMentions
      );

      const followUpTopics = await topicTracker.getTopicsForFollowUp(
        'user-123',
        7
      );

      expect(followUpTopics).toHaveLength(1);
      expect(followUpTopics[0].name).toBe('work');
    });

    it('should exclude recently mentioned topics', async () => {
      const mockTopics: Topic[] = [
        {
          id: 'topic-1',
          userId: 'user-123',
          name: 'work',
          category: 'Work & Career',
          importance: 8,
          mentions: [],
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];

      const recentMentions: TopicMention[] = [
        {
          id: 'mention-1',
          topicId: 'topic-1',
          conversationId: 'conv-1',
          messageId: 'msg-1',
          context: 'Recent work context',
          sentiment: 'neutral',
          timestamp: new Date(), // Recent timestamp
        },
      ];

      mockTopicRepository.findByUserId.mockResolvedValue(mockTopics);
      mockTopicMentionRepository.getRecentMentions.mockResolvedValue(
        recentMentions
      );

      const followUpTopics = await topicTracker.getTopicsForFollowUp(
        'user-123',
        7
      );

      expect(followUpTopics).toHaveLength(0);
    });
  });

  describe('updateTopicImportance', () => {
    it('should increase importance for high engagement', async () => {
      const mockTopic: Topic = {
        id: 'topic-1',
        userId: 'user-123',
        name: 'work',
        category: 'Work & Career',
        importance: 5,
        mentions: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockTopicRepository.findById.mockResolvedValue(mockTopic);
      mockTopicRepository.updateImportance.mockResolvedValue(mockTopic);

      await topicTracker.updateTopicImportance('topic-1', 'high');

      expect(mockTopicRepository.updateImportance).toHaveBeenCalledWith(
        'topic-1',
        7
      );
    });

    it('should decrease importance for low engagement', async () => {
      const mockTopic: Topic = {
        id: 'topic-1',
        userId: 'user-123',
        name: 'work',
        category: 'Work & Career',
        importance: 5,
        mentions: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockTopicRepository.findById.mockResolvedValue(mockTopic);
      mockTopicRepository.updateImportance.mockResolvedValue(mockTopic);

      await topicTracker.updateTopicImportance('topic-1', 'low');

      expect(mockTopicRepository.updateImportance).toHaveBeenCalledWith(
        'topic-1',
        4
      );
    });

    it('should not go below minimum importance of 1', async () => {
      const mockTopic: Topic = {
        id: 'topic-1',
        userId: 'user-123',
        name: 'work',
        category: 'Work & Career',
        importance: 1,
        mentions: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockTopicRepository.findById.mockResolvedValue(mockTopic);
      mockTopicRepository.updateImportance.mockResolvedValue(mockTopic);

      await topicTracker.updateTopicImportance('topic-1', 'low');

      expect(mockTopicRepository.updateImportance).toHaveBeenCalledWith(
        'topic-1',
        1
      );
    });

    it('should not go above maximum importance of 10', async () => {
      const mockTopic: Topic = {
        id: 'topic-1',
        userId: 'user-123',
        name: 'work',
        category: 'Work & Career',
        importance: 10,
        mentions: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockTopicRepository.findById.mockResolvedValue(mockTopic);
      mockTopicRepository.updateImportance.mockResolvedValue(mockTopic);

      await topicTracker.updateTopicImportance('topic-1', 'high');

      expect(mockTopicRepository.updateImportance).toHaveBeenCalledWith(
        'topic-1',
        10
      );
    });
  });
});
