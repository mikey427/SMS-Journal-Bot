import { ContextBuilder } from '../ContextBuilder';
import { ConversationMemory } from '../ConversationMemory';
import { TopicTracker } from '../TopicTracker';
import { UserRepository } from '../../../models/user.model';
import { MessageRepository } from '../../../models/conversation.model';
import { User, Message, ConversationContext } from '../../../types';

// Mock the dependencies
jest.mock('../ConversationMemory');
jest.mock('../TopicTracker');
jest.mock('../../../models/user.model');
jest.mock('../../../models/conversation.model');

describe('ContextBuilder', () => {
  let contextBuilder: ContextBuilder;
  let mockConversationMemory: jest.Mocked<ConversationMemory>;
  let mockTopicTracker: jest.Mocked<TopicTracker>;
  let mockUserRepository: jest.Mocked<UserRepository>;

  const mockUser: User = {
    id: 'user-123',
    phoneNumber: '+1234567890',
    createdAt: new Date(),
    preferences: {
      timeZone: 'America/New_York',
      preferredTimeWindow: { start: '09:00', end: '18:00' },
      questionCategories: ['Personal Growth', 'Work & Career'],
      followUpEnabled: true,
      emailSummaryEnabled: true,
    },
    subscription: {
      id: 'sub-123',
      userId: 'user-123',
      status: 'active',
      planType: 'monthly',
      amount: 14.99,
      currency: 'USD',
      currentPeriodStart: new Date(),
      currentPeriodEnd: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    aiPersonality: {
      conversationalDepth: 7,
      responseLength: 'medium',
      followUpFrequency: 6,
      emotionalSensitivity: 8,
      conversationStyle: 'conversational',
    },
  };

  beforeEach(() => {
    jest.clearAllMocks();

    mockConversationMemory =
      new ConversationMemory() as jest.Mocked<ConversationMemory>;
    mockTopicTracker = new TopicTracker() as jest.Mocked<TopicTracker>;
    mockUserRepository = new UserRepository() as jest.Mocked<UserRepository>;

    contextBuilder = new ContextBuilder();
    (contextBuilder as any).conversationMemory = mockConversationMemory;
    (contextBuilder as any).topicTracker = mockTopicTracker;
    (contextBuilder as any).userRepository = mockUserRepository;
  });

  describe('buildConversationContext', () => {
    it('should build complete conversation context with history', async () => {
      const userId = 'user-123';
      const conversationId = 'conv-123';

      const mockMessages: Message[] = [
        {
          id: 'msg-1',
          conversationId,
          content: 'How are you today?',
          sender: 'bot',
          messageType: 'prompt',
          timestamp: new Date(),
          createdAt: new Date(),
        },
        {
          id: 'msg-2',
          conversationId,
          content: 'I am feeling stressed about work',
          sender: 'user',
          messageType: 'response',
          timestamp: new Date(),
          createdAt: new Date(),
        },
      ];

      const mockMemoryContext = {
        recentConversations: [],
        relevantTopics: [],
        emotionalHistory: [],
        conversationSummary: 'Recent activity summary',
      };

      mockUserRepository.findById.mockResolvedValue(mockUser);

      // Mock the dynamic import
      const mockMessageRepository = {
        findByConversationId: jest.fn().mockResolvedValue(mockMessages),
      };
      jest.doMock('../../../models/conversation.model', () => ({
        MessageRepository: jest.fn(() => mockMessageRepository),
      }));

      // Mock the buildMemoryContext method directly on the contextBuilder instance
      jest
        .spyOn(contextBuilder, 'buildMemoryContext')
        .mockResolvedValue(mockMemoryContext);
      mockTopicTracker.analyzeMessage.mockReturnValue({
        extractedTopics: ['work'],
        sentiment: 'negative',
        importance: 6,
        category: 'Work & Career',
      });

      const context = await contextBuilder.buildConversationContext(
        userId,
        conversationId,
        true
      );

      expect(context.userId).toBe(userId);
      expect(context.conversationHistory).toEqual(mockMessages);
      expect(context.userPreferences.aiPersonality).toEqual(
        mockUser.aiPersonality
      );
      expect(context.currentTopic).toBe('work');
      expect(context.conversationState).toBe('active');
      expect(context.memoryContext).toEqual(mockMemoryContext);
    });

    it('should build context without history when requested', async () => {
      const userId = 'user-123';

      mockUserRepository.findById.mockResolvedValue(mockUser);

      const context = await contextBuilder.buildConversationContext(
        userId,
        undefined,
        false
      );

      expect(context.userId).toBe(userId);
      expect(context.conversationHistory).toEqual([]);
      expect(context.memoryContext).toBeUndefined();
      expect(
        jest.spyOn(contextBuilder, 'buildMemoryContext')
      ).not.toHaveBeenCalled();
    });

    it('should throw error for non-existent user', async () => {
      const userId = 'non-existent';

      mockUserRepository.findById.mockResolvedValue(null);

      await expect(
        contextBuilder.buildConversationContext(userId)
      ).rejects.toThrow('User not found: non-existent');
    });

    it('should determine conversation state as paused for old messages', async () => {
      const userId = 'user-123';
      const conversationId = 'conv-123';

      const oldDate = new Date();
      oldDate.setTime(oldDate.getTime() - 6 * 60 * 60 * 1000); // 6 hours ago

      const mockMessages: Message[] = [
        {
          id: 'msg-1',
          conversationId,
          content: 'Hello',
          sender: 'user',
          messageType: 'response',
          timestamp: oldDate,
          createdAt: oldDate,
        },
      ];

      mockUserRepository.findById.mockResolvedValue(mockUser);

      // Mock the dynamic import
      const mockMessageRepository = {
        findByConversationId: jest.fn().mockResolvedValue(mockMessages),
      };
      jest.doMock('../../../models/conversation.model', () => ({
        MessageRepository: jest.fn(() => mockMessageRepository),
      }));

      mockTopicTracker.analyzeMessage.mockReturnValue({
        extractedTopics: [],
        sentiment: 'neutral',
        importance: 1,
        category: 'general',
      });

      // Test the method directly
      const state = (contextBuilder as any).determineConversationState(
        mockMessages
      );
      expect(state).toBe('paused');
    });

    it('should determine conversation state as concluded for ending signals', async () => {
      const userId = 'user-123';
      const conversationId = 'conv-123';

      const mockMessages: Message[] = [
        {
          id: 'msg-1',
          conversationId,
          content: 'good night, talk to you tomorrow!',
          sender: 'user',
          messageType: 'response',
          timestamp: new Date(),
          createdAt: new Date(),
        },
      ];

      mockUserRepository.findById.mockResolvedValue(mockUser);

      // Mock the dynamic import
      const mockMessageRepository = {
        findByConversationId: jest.fn().mockResolvedValue(mockMessages),
      };
      jest.doMock('../../../models/conversation.model', () => ({
        MessageRepository: jest.fn(() => mockMessageRepository),
      }));

      mockTopicTracker.analyzeMessage.mockReturnValue({
        extractedTopics: [],
        sentiment: 'neutral',
        importance: 1,
        category: 'general',
      });

      // Test the method directly
      const state = (contextBuilder as any).determineConversationState(
        mockMessages
      );
      expect(state).toBe('concluded');
    });
  });

  describe('buildMemoryContext', () => {
    it('should build comprehensive memory context', async () => {
      const userId = 'user-123';

      const mockRecentConversations = [
        {
          id: 'conv-1',
          userId,
          startTime: new Date(),
          status: 'concluded' as const,
          createdAt: new Date(),
          updatedAt: new Date(),
          messages: [],
        },
      ];

      const mockRelevantTopics = [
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

      const mockEmotionalHistory = [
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

      const mockSummary = 'Recent activity summary';

      mockConversationMemory.getRecentConversationsWithMessages.mockResolvedValue(
        mockRecentConversations
      );
      mockTopicTracker.getRelevantTopics.mockResolvedValue(mockRelevantTopics);
      mockConversationMemory.getEmotionalTrends.mockResolvedValue(
        mockEmotionalHistory
      );
      mockConversationMemory.getConversationSummary.mockResolvedValue(
        mockSummary
      );

      const memoryContext = await contextBuilder.buildMemoryContext(userId);

      expect(memoryContext.recentConversations).toEqual(
        mockRecentConversations
      );
      expect(memoryContext.relevantTopics).toEqual(mockRelevantTopics);
      expect(memoryContext.emotionalHistory).toEqual(mockEmotionalHistory);
      expect(memoryContext.conversationSummary).toBe(mockSummary);
    });
  });

  describe('buildFollowUpContext', () => {
    it('should build follow-up context with topics and prompts', async () => {
      const userId = 'user-123';

      const mockTopicsForFollowUp = [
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

      const mockRecentConversations = [
        {
          id: 'conv-1',
          userId,
          startTime: new Date(),
          status: 'concluded' as const,
          createdAt: new Date(),
          updatedAt: new Date(),
          messages: [
            {
              id: 'msg-1',
              conversationId: 'conv-1',
              content: 'I had a great day at work today, finished my project',
              sender: 'user' as const,
              messageType: 'response' as const,
              timestamp: new Date(),
              createdAt: new Date(),
            },
          ],
        },
      ];

      mockConversationMemory.getTopicsForFollowUp.mockResolvedValue(
        mockTopicsForFollowUp
      );
      mockConversationMemory.getRecentConversationsWithMessages.mockResolvedValue(
        mockRecentConversations
      );

      const followUpContext = await contextBuilder.buildFollowUpContext(userId);

      expect(followUpContext.topicsToFollowUp).toEqual(['work']);
      expect(followUpContext.contextualReferences).toContain(
        'You mentioned work recently'
      );
      expect(followUpContext.suggestedPrompts).toContain(
        'How has work been going since we last talked?'
      );
    });
  });

  describe('buildPromptContext', () => {
    it('should build comprehensive prompt context', async () => {
      const userId = 'user-123';

      const mockMemoryContext = {
        recentConversations: [],
        relevantTopics: [
          {
            id: 'topic-1',
            userId,
            name: 'work',
            category: 'Work & Career',
            importance: 8,
            mentions: [
              {
                id: 'mention-1',
                topicId: 'topic-1',
                conversationId: 'conv-1',
                messageId: 'msg-1',
                context: 'Stressed about work deadline',
                sentiment: 'negative' as const,
                timestamp: new Date(),
              },
            ],
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        ],
        emotionalHistory: [
          {
            id: 'emotion-1',
            userId,
            conversationId: 'conv-1',
            emotion: 'stress',
            intensity: 7,
            context: 'Work stress',
            timestamp: new Date(),
          },
        ],
        conversationSummary: 'User has been discussing work stress recently',
      };

      mockUserRepository.findById.mockResolvedValue(mockUser);
      jest
        .spyOn(contextBuilder, 'buildMemoryContext')
        .mockResolvedValue(mockMemoryContext);

      const promptContext = await contextBuilder.buildPromptContext(
        userId,
        'daily'
      );

      expect(promptContext).toContain('User Context:');
      expect(promptContext).toContain('Conversation style: conversational');
      expect(promptContext).toContain('Response length preference: medium');
      expect(promptContext).toContain('Recent Activity:');
      expect(promptContext).toContain('Important Topics:');
      expect(promptContext).toContain('work (importance: 8/10)');
      expect(promptContext).toContain(
        'Recent Emotional Patterns: stress (7/10)'
      );
    });

    it('should include follow-up specific context for follow-up prompts', async () => {
      const userId = 'user-123';

      const mockMemoryContext = {
        recentConversations: [],
        relevantTopics: [],
        emotionalHistory: [],
        conversationSummary: '',
      };

      const mockFollowUpContext = {
        topicsToFollowUp: ['work', 'family'],
        contextualReferences: [],
        suggestedPrompts: [],
      };

      mockUserRepository.findById.mockResolvedValue(mockUser);
      jest
        .spyOn(contextBuilder, 'buildMemoryContext')
        .mockResolvedValue(mockMemoryContext);
      mockConversationMemory.getTopicsForFollowUp.mockResolvedValue([]);
      mockConversationMemory.getRecentConversationsWithMessages.mockResolvedValue(
        []
      );

      const promptContext = await contextBuilder.buildPromptContext(
        userId,
        'followup'
      );

      expect(promptContext).toContain('User Context:');
    });
  });

  describe('buildMessageHistory', () => {
    it('should convert messages to OpenAI format', () => {
      const messages: Message[] = [
        {
          id: 'msg-1',
          conversationId: 'conv-1',
          content: 'How are you today?',
          sender: 'bot',
          messageType: 'prompt',
          timestamp: new Date(),
          createdAt: new Date(),
        },
        {
          id: 'msg-2',
          conversationId: 'conv-1',
          content: 'I am doing well, thanks!',
          sender: 'user',
          messageType: 'response',
          timestamp: new Date(),
          createdAt: new Date(),
        },
      ];

      const messageHistory = contextBuilder.buildMessageHistory(messages, 10);

      expect(messageHistory).toEqual([
        { role: 'assistant', content: 'How are you today?' },
        { role: 'user', content: 'I am doing well, thanks!' },
      ]);
    });

    it('should limit messages to maxMessages', () => {
      const messages: Message[] = Array.from({ length: 15 }, (_, i) => ({
        id: `msg-${i}`,
        conversationId: 'conv-1',
        content: `Message ${i}`,
        sender: i % 2 === 0 ? 'bot' : 'user',
        messageType: 'response',
        timestamp: new Date(),
        createdAt: new Date(),
      })) as Message[];

      const messageHistory = contextBuilder.buildMessageHistory(messages, 5);

      expect(messageHistory).toHaveLength(5);
      expect(messageHistory[0].content).toBe('Message 10');
      expect(messageHistory[4].content).toBe('Message 14');
    });
  });
});
