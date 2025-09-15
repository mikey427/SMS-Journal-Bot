import { ConversationMemory } from '../ConversationMemory';
import {
  ConversationRepository,
  MessageRepository,
} from '../../../models/conversation.model';
import { EmotionalPatternRepository } from '../../../models/memory.model';
import { TopicTracker } from '../TopicTracker';
import { Message, Conversation, EmotionalPattern } from '../../../types';

// Mock the dependencies
jest.mock('../../../models/conversation.model');
jest.mock('../../../models/memory.model');
jest.mock('../TopicTracker');

describe('ConversationMemory', () => {
  let conversationMemory: ConversationMemory;
  let mockConversationRepository: jest.Mocked<ConversationRepository>;
  let mockMessageRepository: jest.Mocked<MessageRepository>;
  let mockEmotionalPatternRepository: jest.Mocked<EmotionalPatternRepository>;
  let mockTopicTracker: jest.Mocked<TopicTracker>;

  beforeEach(() => {
    jest.clearAllMocks();

    mockConversationRepository =
      new ConversationRepository() as jest.Mocked<ConversationRepository>;
    mockMessageRepository =
      new MessageRepository() as jest.Mocked<MessageRepository>;
    mockEmotionalPatternRepository =
      new EmotionalPatternRepository() as jest.Mocked<EmotionalPatternRepository>;
    mockTopicTracker = new TopicTracker() as jest.Mocked<TopicTracker>;

    conversationMemory = new ConversationMemory();
    (conversationMemory as any).conversationRepository =
      mockConversationRepository;
    (conversationMemory as any).messageRepository = mockMessageRepository;
    (conversationMemory as any).emotionalPatternRepository =
      mockEmotionalPatternRepository;
    (conversationMemory as any).topicTracker = mockTopicTracker;
  });

  describe('storeMessage', () => {
    const conversationId = 'conv-123';
    const userId = 'user-123';

    it('should store a user message and analyze topics and emotions', async () => {
      const content = "I'm feeling really stressed about work today.";
      const mockMessage: Message = {
        id: 'msg-123',
        conversationId,
        content,
        sender: 'user',
        messageType: 'response',
        timestamp: new Date(),
        createdAt: new Date(),
      };

      const mockConversation: Conversation = {
        id: conversationId,
        userId,
        startTime: new Date(),
        status: 'active',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockMessageRepository.create.mockResolvedValue(mockMessage);
      mockConversationRepository.findById.mockResolvedValue(mockConversation);
      mockTopicTracker.trackTopicsInMessage.mockResolvedValue([]);
      mockEmotionalPatternRepository.create.mockResolvedValue(
        {} as EmotionalPattern
      );

      const result = await conversationMemory.storeMessage(
        conversationId,
        content,
        'user',
        'response'
      );

      expect(mockMessageRepository.create).toHaveBeenCalledWith({
        conversationId,
        content,
        sender: 'user',
        messageType: 'response',
        timestamp: expect.any(Date),
        createdAt: expect.any(Date),
      });

      expect(mockTopicTracker.trackTopicsInMessage).toHaveBeenCalledWith(
        userId,
        conversationId,
        'msg-123',
        content
      );

      expect(result).toEqual(mockMessage);
    });

    it('should store a bot message without analyzing topics and emotions', async () => {
      const content = 'How are you feeling today?';
      const mockMessage: Message = {
        id: 'msg-123',
        conversationId,
        content,
        sender: 'bot',
        messageType: 'prompt',
        timestamp: new Date(),
        createdAt: new Date(),
      };

      mockMessageRepository.create.mockResolvedValue(mockMessage);

      const result = await conversationMemory.storeMessage(
        conversationId,
        content,
        'bot',
        'prompt'
      );

      expect(mockMessageRepository.create).toHaveBeenCalled();
      expect(mockTopicTracker.trackTopicsInMessage).not.toHaveBeenCalled();
      expect(result).toEqual(mockMessage);
    });

    it('should handle emotional pattern analysis for user messages', async () => {
      const content = "I'm really happy about my promotion at work!";
      const mockMessage: Message = {
        id: 'msg-123',
        conversationId,
        content,
        sender: 'user',
        messageType: 'response',
        timestamp: new Date(),
        createdAt: new Date(),
      };

      const mockConversation: Conversation = {
        id: conversationId,
        userId,
        startTime: new Date(),
        status: 'active',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockMessageRepository.create.mockResolvedValue(mockMessage);
      mockConversationRepository.findById.mockResolvedValue(mockConversation);
      mockTopicTracker.trackTopicsInMessage.mockResolvedValue([]);
      mockEmotionalPatternRepository.create.mockResolvedValue({
        id: 'emotion-123',
        userId,
        conversationId,
        emotion: 'happiness',
        intensity: 7,
        context: content,
        timestamp: new Date(),
      });

      await conversationMemory.storeMessage(conversationId, content, 'user');

      expect(mockEmotionalPatternRepository.create).toHaveBeenCalledWith({
        userId,
        conversationId,
        emotion: 'happiness',
        intensity: 7,
        context: content,
        timestamp: expect.any(Date),
      });
    });
  });

  describe('getConversationMemory', () => {
    it('should return comprehensive conversation memory', async () => {
      const userId = 'user-123';
      const mockConversations: Conversation[] = [
        {
          id: 'conv-1',
          userId,
          startTime: new Date(),
          status: 'concluded',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];

      const mockTopics = [
        {
          id: 'topic-1',
          userId,
          name: 'work',
          category: 'Work & Career',
          importance: 8,
          mentions: [],
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];

      const mockEmotionalPatterns: EmotionalPattern[] = [
        {
          id: 'emotion-1',
          userId,
          conversationId: 'conv-1',
          emotion: 'happiness',
          intensity: 7,
          context: 'Happy about work',
          timestamp: new Date(),
        },
      ];

      mockConversationRepository.findByUserId.mockResolvedValue(
        mockConversations
      );
      mockTopicTracker.getRelevantTopics.mockResolvedValue(mockTopics);
      mockEmotionalPatternRepository.findByUserId.mockResolvedValue(
        mockEmotionalPatterns
      );

      const memory = await conversationMemory.getConversationMemory(userId, 10);

      expect(memory.userId).toBe(userId);
      expect(memory.conversations).toEqual(mockConversations);
      expect(memory.topics).toEqual(mockTopics);
      expect(memory.emotionalPatterns).toEqual(mockEmotionalPatterns);
      expect(memory.lastUpdated).toBeInstanceOf(Date);
    });
  });

  describe('getRecentConversationsWithMessages', () => {
    it('should return conversations with their messages', async () => {
      const userId = 'user-123';
      const mockConversations: Conversation[] = [
        {
          id: 'conv-1',
          userId,
          startTime: new Date(),
          status: 'concluded',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];

      const mockMessages: Message[] = [
        {
          id: 'msg-1',
          conversationId: 'conv-1',
          content: 'Hello',
          sender: 'user',
          messageType: 'response',
          timestamp: new Date(),
          createdAt: new Date(),
        },
      ];

      mockConversationRepository.findByUserId.mockResolvedValue(
        mockConversations
      );
      mockMessageRepository.findByConversationId.mockResolvedValue(
        mockMessages
      );

      const result =
        await conversationMemory.getRecentConversationsWithMessages(userId, 5);

      expect(result).toHaveLength(1);
      expect(result[0].messages).toEqual(mockMessages);
      expect(mockMessageRepository.findByConversationId).toHaveBeenCalledWith(
        'conv-1'
      );
    });
  });

  describe('searchConversations', () => {
    it('should find conversations containing keywords', async () => {
      const userId = 'user-123';
      const keywords = ['work', 'stress'];

      const mockConversations: Conversation[] = [
        {
          id: 'conv-1',
          userId,
          startTime: new Date(),
          status: 'concluded',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          id: 'conv-2',
          userId,
          startTime: new Date(),
          status: 'concluded',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];

      const mockMessages1: Message[] = [
        {
          id: 'msg-1',
          conversationId: 'conv-1',
          content: 'I am stressed about work today',
          sender: 'user',
          messageType: 'response',
          timestamp: new Date(),
          createdAt: new Date(),
        },
      ];

      const mockMessages2: Message[] = [
        {
          id: 'msg-2',
          conversationId: 'conv-2',
          content: 'I went to the store',
          sender: 'user',
          messageType: 'response',
          timestamp: new Date(),
          createdAt: new Date(),
        },
      ];

      mockConversationRepository.findByUserId.mockResolvedValue(
        mockConversations
      );
      mockMessageRepository.findByConversationId
        .mockResolvedValueOnce(mockMessages1)
        .mockResolvedValueOnce(mockMessages2);

      const result = await conversationMemory.searchConversations(
        userId,
        keywords,
        10
      );

      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('conv-1');
      expect(result[0].messages).toEqual(mockMessages1);
    });

    it('should return empty array when no conversations match keywords', async () => {
      const userId = 'user-123';
      const keywords = ['vacation'];

      const mockConversations: Conversation[] = [
        {
          id: 'conv-1',
          userId,
          startTime: new Date(),
          status: 'concluded',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];

      const mockMessages: Message[] = [
        {
          id: 'msg-1',
          conversationId: 'conv-1',
          content: 'I went to work today',
          sender: 'user',
          messageType: 'response',
          timestamp: new Date(),
          createdAt: new Date(),
        },
      ];

      mockConversationRepository.findByUserId.mockResolvedValue(
        mockConversations
      );
      mockMessageRepository.findByConversationId.mockResolvedValue(
        mockMessages
      );

      const result = await conversationMemory.searchConversations(
        userId,
        keywords,
        10
      );

      expect(result).toHaveLength(0);
    });
  });

  describe('getConversationSummary', () => {
    it('should generate a summary of recent activity', async () => {
      const userId = 'user-123';
      const mockConversations: Conversation[] = [
        {
          id: 'conv-1',
          userId,
          startTime: new Date(),
          status: 'concluded',
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];

      const mockTopics = [
        {
          id: 'topic-1',
          userId,
          name: 'work',
          category: 'Work & Career',
          importance: 8,
          mentions: [],
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];

      const mockEmotionalPatterns: EmotionalPattern[] = [
        {
          id: 'emotion-1',
          userId,
          conversationId: 'conv-1',
          emotion: 'happiness',
          intensity: 7,
          context: 'Happy about work',
          timestamp: new Date(),
        },
        {
          id: 'emotion-2',
          userId,
          conversationId: 'conv-1',
          emotion: 'happiness',
          intensity: 6,
          context: 'Happy about family',
          timestamp: new Date(),
        },
      ];

      mockConversationRepository.findConversationsInDateRange.mockResolvedValue(
        mockConversations
      );
      mockTopicTracker.getRelevantTopics.mockResolvedValue(mockTopics);
      mockEmotionalPatternRepository.getEmotionalTrends.mockResolvedValue(
        mockEmotionalPatterns
      );

      const summary = await conversationMemory.getConversationSummary(
        userId,
        7
      );

      expect(summary).toContain('Recent activity summary for the past 7 days');
      expect(summary).toContain('Conversations: 1');
      expect(summary).toContain('Main topics discussed: work');
      expect(summary).toContain('Common emotions: happiness');
    });

    it('should handle empty data gracefully', async () => {
      const userId = 'user-123';

      mockConversationRepository.findConversationsInDateRange.mockResolvedValue(
        []
      );
      mockTopicTracker.getRelevantTopics.mockResolvedValue([]);
      mockEmotionalPatternRepository.getEmotionalTrends.mockResolvedValue([]);

      const summary = await conversationMemory.getConversationSummary(
        userId,
        7
      );

      expect(summary).toContain('Conversations: 0');
      expect(summary).not.toContain('Main topics discussed:');
      expect(summary).not.toContain('Common emotions:');
    });
  });
});
