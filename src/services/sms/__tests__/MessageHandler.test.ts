import { MessageHandler } from '../MessageHandler';
import { TwilioService, SMSMessage } from '../TwilioService';
import { ConversationManager } from '../../conversation/ConversationManager';
import {
  ConversationRepository,
  MessageRepository,
} from '../../../models/conversation.model';
import { UserRepository } from '../../../models/user.model';
import { ConversationMemory } from '../../memory/ConversationMemory';

// Mock dependencies
jest.mock('../TwilioService');
jest.mock('../../conversation/ConversationManager');
jest.mock('../../../models/conversation.model');
jest.mock('../../../models/user.model');
jest.mock('../../memory/ConversationMemory');

const MockTwilioService = TwilioService as jest.MockedClass<
  typeof TwilioService
>;
const MockConversationManager = ConversationManager as jest.MockedClass<
  typeof ConversationManager
>;
const MockConversationRepository = ConversationRepository as jest.MockedClass<
  typeof ConversationRepository
>;
const MockMessageRepository = MessageRepository as jest.MockedClass<
  typeof MessageRepository
>;
const MockUserRepository = UserRepository as jest.MockedClass<
  typeof UserRepository
>;
const MockConversationMemory = ConversationMemory as jest.MockedClass<
  typeof ConversationMemory
>;

describe('MessageHandler', () => {
  let messageHandler: MessageHandler;
  let mockTwilioService: jest.Mocked<TwilioService>;
  let mockConversationManager: jest.Mocked<ConversationManager>;
  let mockConversationRepo: jest.Mocked<ConversationRepository>;
  let mockMessageRepo: jest.Mocked<MessageRepository>;
  let mockUserRepo: jest.Mocked<UserRepository>;
  let mockConversationMemory: jest.Mocked<ConversationMemory>;
  let mockOnMessageReceived: jest.Mock;
  let mockOnMessageSent: jest.Mock;
  let mockOnError: jest.Mock;
  let mockOnConversationStateChange: jest.Mock;

  beforeEach(() => {
    mockTwilioService = {
      sendMessage: jest.fn(),
      receiveMessage: jest.fn(),
      validateWebhook: jest.fn(),
    } as any;

    mockConversationManager = {
      processUserMessage: jest.fn(),
      generateDailyPrompt: jest.fn(),
      generateFollowUpQuestion: jest.fn(),
      testSystem: jest.fn(),
      createTestContext: jest.fn(),
    } as any;

    mockConversationRepo = {
      findActiveConversation: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      concludeConversation: jest.fn(),
    } as any;

    mockMessageRepo = {
      create: jest.fn(),
      findByConversationId: jest.fn(),
    } as any;

    mockUserRepo = {
      findByPhoneNumber: jest.fn(),
      findById: jest.fn(),
      update: jest.fn(),
      updatePreferences: jest.fn(),
      updateAIPersonality: jest.fn(),
    } as any;

    mockConversationMemory = {
      getConversationMemory: jest.fn(),
      storeMessage: jest.fn(),
      getRecentConversationsWithMessages: jest.fn(),
      getConversationHistory: jest.fn(),
      getTopicsForFollowUp: jest.fn(),
      getEmotionalTrends: jest.fn(),
      searchConversations: jest.fn(),
      getConversationSummary: jest.fn(),
      cleanupOldData: jest.fn(),
    } as any;

    MockTwilioService.mockImplementation(() => mockTwilioService);
    MockConversationManager.mockImplementation(() => mockConversationManager);
    MockConversationRepository.mockImplementation(() => mockConversationRepo);
    MockMessageRepository.mockImplementation(() => mockMessageRepo);
    MockUserRepository.mockImplementation(() => mockUserRepo);
    MockConversationMemory.mockImplementation(() => mockConversationMemory);

    mockOnMessageReceived = jest.fn();
    mockOnMessageSent = jest.fn();
    mockOnError = jest.fn();
    mockOnConversationStateChange = jest.fn();

    messageHandler = new MessageHandler(
      mockTwilioService,
      mockConversationManager,
      {
        onMessageReceived: mockOnMessageReceived,
        onMessageSent: mockOnMessageSent,
        onError: mockOnError,
        onConversationStateChange: mockOnConversationStateChange,
      }
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('handleIncomingMessage', () => {
    it('should process incoming message successfully', async () => {
      const webhookData = {
        MessageSid: 'test_sid',
        From: '+1234567890',
        To: '+0987654321',
        Body: 'Test message',
      };

      const expectedMessage: SMSMessage = {
        id: 'test_sid',
        from: '+1234567890',
        to: '+0987654321',
        body: 'Test message',
        timestamp: new Date(),
        direction: 'inbound',
      };

      mockTwilioService.receiveMessage.mockResolvedValue(expectedMessage);

      const result = await messageHandler.handleIncomingMessage(webhookData);

      expect(mockTwilioService.receiveMessage).toHaveBeenCalledWith(
        webhookData
      );
      expect(mockOnMessageReceived).toHaveBeenCalledWith(expectedMessage);
      expect(result).toEqual(expectedMessage);
    });

    it('should handle errors and call onError callback', async () => {
      const webhookData = { invalid: 'data' };
      const error = new Error('Processing error');

      mockTwilioService.receiveMessage.mockRejectedValue(error);

      await expect(
        messageHandler.handleIncomingMessage(webhookData)
      ).rejects.toThrow('Processing error');

      expect(mockOnError).toHaveBeenCalledWith(error);
    });

    it('should work without onMessageReceived callback', async () => {
      const handlerWithoutCallback = new MessageHandler(
        mockTwilioService,
        mockConversationManager
      );
      const webhookData = { MessageSid: 'test' };
      const expectedMessage: SMSMessage = {
        id: 'test',
        from: '+1234567890',
        to: '+0987654321',
        body: 'Test',
        timestamp: new Date(),
        direction: 'inbound',
      };

      mockTwilioService.receiveMessage.mockResolvedValue(expectedMessage);
      mockUserRepo.findByPhoneNumber.mockResolvedValue(null); // Unknown user

      const result =
        await handlerWithoutCallback.handleIncomingMessage(webhookData);

      expect(result).toEqual(expectedMessage);
    });
  });

  describe('sendMessage', () => {
    it('should send message successfully', async () => {
      const expectedMessage: SMSMessage = {
        id: 'sent_message_id',
        from: '+0987654321',
        to: '+1234567890',
        body: 'Outgoing message',
        timestamp: new Date(),
        direction: 'outbound',
      };

      mockTwilioService.sendMessage.mockResolvedValue(expectedMessage);

      const result = await messageHandler.sendMessage(
        '+1234567890',
        'Outgoing message'
      );

      expect(mockTwilioService.sendMessage).toHaveBeenCalledWith(
        '+1234567890',
        'Outgoing message'
      );
      expect(mockOnMessageSent).toHaveBeenCalledWith(expectedMessage);
      expect(result).toEqual(expectedMessage);
    });

    it('should handle send errors and call onError callback', async () => {
      const error = new Error('Send error');
      mockTwilioService.sendMessage.mockRejectedValue(error);

      await expect(
        messageHandler.sendMessage('+1234567890', 'Test')
      ).rejects.toThrow('Send error');

      expect(mockOnError).toHaveBeenCalledWith(error);
    });

    it('should work without onMessageSent callback', async () => {
      const handlerWithoutCallback = new MessageHandler(
        mockTwilioService,
        mockConversationManager
      );
      const expectedMessage: SMSMessage = {
        id: 'test_id',
        from: '+0987654321',
        to: '+1234567890',
        body: 'Test',
        timestamp: new Date(),
        direction: 'outbound',
      };

      mockTwilioService.sendMessage.mockResolvedValue(expectedMessage);

      const result = await handlerWithoutCallback.sendMessage(
        '+1234567890',
        'Test'
      );

      expect(result).toEqual(expectedMessage);
    });
  });

  describe('validateWebhook', () => {
    it('should validate webhook signature', () => {
      mockTwilioService.validateWebhook.mockReturnValue(true);

      const result = messageHandler.validateWebhook('signature', 'body', 'url');

      expect(mockTwilioService.validateWebhook).toHaveBeenCalledWith(
        'signature',
        'body',
        'url'
      );
      expect(result).toBe(true);
    });

    it('should return false for invalid signature', () => {
      mockTwilioService.validateWebhook.mockReturnValue(false);

      const result = messageHandler.validateWebhook('invalid', 'body', 'url');

      expect(result).toBe(false);
    });
  });

  describe('conversation flow management', () => {
    const mockUser = {
      id: 'user-123',
      phoneNumber: '+1234567890',
      preferences: {
        timeZone: 'America/New_York',
        preferredTimeWindow: { start: '09:00', end: '21:00' },
        questionCategories: ['reflection'],
        followUpEnabled: true,
        emailSummaryEnabled: true,
      },
      aiPersonality: {
        conversationalDepth: 5,
        responseLength: 'medium' as const,
        followUpFrequency: 5,
        emotionalSensitivity: 5,
        conversationStyle: 'conversational' as const,
      },
      createdAt: new Date(),
      subscription: {} as any,
    };

    const mockConversation = {
      id: 'conv-123',
      userId: 'user-123',
      startTime: new Date(),
      status: 'active' as const,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const mockMessage = {
      id: 'msg-123',
      conversationId: 'conv-123',
      content: 'Test message',
      sender: 'user' as const,
      timestamp: new Date(),
      messageType: 'response' as const,
      createdAt: new Date(),
    };

    beforeEach(() => {
      mockUserRepo.findByPhoneNumber.mockResolvedValue(mockUser);
      mockUserRepo.findById.mockResolvedValue(mockUser);
      mockConversationRepo.findActiveConversation.mockResolvedValue(
        mockConversation
      );
      mockMessageRepo.create.mockResolvedValue(mockMessage);
      mockMessageRepo.findByConversationId.mockResolvedValue([mockMessage]);
      mockConversationMemory.getConversationMemory.mockResolvedValue({
        userId: 'user-123',
        conversations: [],
        topics: [],
        emotionalPatterns: [],
        lastUpdated: new Date(),
      });
    });

    describe('handleIncomingMessage with conversation flow', () => {
      it('should process normal conversation flow', async () => {
        const webhookData = {
          MessageSid: 'test_sid',
          From: '+1234567890',
          To: '+0987654321',
          Body: 'I had a great day today!',
        };

        const expectedMessage: SMSMessage = {
          id: 'test_sid',
          from: '+1234567890',
          to: '+0987654321',
          body: 'I had a great day today!',
          timestamp: new Date(),
          direction: 'inbound',
        };

        mockTwilioService.receiveMessage.mockResolvedValue(expectedMessage);
        mockConversationManager.processUserMessage.mockResolvedValue({
          content: 'That sounds wonderful! What made it so great?',
          shouldContinue: true,
          shouldFollowUp: true,
          conversationState: 'active',
        });

        await messageHandler.handleIncomingMessage(webhookData);

        expect(mockUserRepo.findByPhoneNumber).toHaveBeenCalledWith(
          '+1234567890'
        );
        expect(
          mockConversationRepo.findActiveConversation
        ).toHaveBeenCalledWith('user-123');
        expect(mockMessageRepo.create).toHaveBeenCalledTimes(2); // User message + bot response
        expect(mockTwilioService.sendMessage).toHaveBeenCalledWith(
          '+1234567890',
          'That sounds wonderful! What made it so great?'
        );
      });

      it('should handle short responses with probing questions (Requirement 4.3)', async () => {
        const webhookData = {
          MessageSid: 'test_sid',
          From: '+1234567890',
          To: '+0987654321',
          Body: 'Good', // Short response
        };

        const expectedMessage: SMSMessage = {
          id: 'test_sid',
          from: '+1234567890',
          to: '+0987654321',
          body: 'Good',
          timestamp: new Date(),
          direction: 'inbound',
        };

        mockTwilioService.receiveMessage.mockResolvedValue(expectedMessage);
        mockConversationManager.processUserMessage.mockResolvedValue({
          content: 'Can you tell me a bit more about that?',
          shouldContinue: true,
          shouldFollowUp: true,
          conversationState: 'active',
        });

        await messageHandler.handleIncomingMessage(webhookData);

        expect(mockTwilioService.sendMessage).toHaveBeenCalledWith(
          '+1234567890',
          expect.stringContaining('more')
        );
      });

      it('should handle mental health concerns empathetically (Requirement 4.4)', async () => {
        const webhookData = {
          MessageSid: 'test_sid',
          From: '+1234567890',
          To: '+0987654321',
          Body: 'I feel really depressed and hopeless',
        };

        const expectedMessage: SMSMessage = {
          id: 'test_sid',
          from: '+1234567890',
          to: '+0987654321',
          body: 'I feel really depressed and hopeless',
          timestamp: new Date(),
          direction: 'inbound',
        };

        mockTwilioService.receiveMessage.mockResolvedValue(expectedMessage);

        await messageHandler.handleIncomingMessage(webhookData);

        expect(mockTwilioService.sendMessage).toHaveBeenCalledWith(
          '+1234567890',
          expect.stringContaining('National Suicide Prevention Lifeline')
        );
      });

      it('should conclude conversation on end signals (Requirement 4.2)', async () => {
        const webhookData = {
          MessageSid: 'test_sid',
          From: '+1234567890',
          To: '+0987654321',
          Body: 'Thanks, goodbye!',
        };

        const expectedMessage: SMSMessage = {
          id: 'test_sid',
          from: '+1234567890',
          to: '+0987654321',
          body: 'Thanks, goodbye!',
          timestamp: new Date(),
          direction: 'inbound',
        };

        mockTwilioService.receiveMessage.mockResolvedValue(expectedMessage);

        await messageHandler.handleIncomingMessage(webhookData);

        expect(mockConversationRepo.concludeConversation).toHaveBeenCalledWith(
          'conv-123'
        );
        expect(mockOnConversationStateChange).toHaveBeenCalledWith(
          'conv-123',
          'concluded'
        );
      });

      it('should handle long conversations with summary (Requirement 4.5)', async () => {
        // Mock a long conversation history
        const longHistory = Array.from({ length: 25 }, (_, i) => ({
          ...mockMessage,
          id: `msg-${i}`,
          content: `Message ${i}`,
        }));

        mockMessageRepo.findByConversationId.mockResolvedValue(longHistory);

        const webhookData = {
          MessageSid: 'test_sid',
          From: '+1234567890',
          To: '+0987654321',
          Body: 'More conversation',
        };

        const expectedMessage: SMSMessage = {
          id: 'test_sid',
          from: '+1234567890',
          to: '+0987654321',
          body: 'More conversation',
          timestamp: new Date(),
          direction: 'inbound',
        };

        mockTwilioService.receiveMessage.mockResolvedValue(expectedMessage);

        await messageHandler.handleIncomingMessage(webhookData);

        expect(mockTwilioService.sendMessage).toHaveBeenCalledWith(
          '+1234567890',
          expect.stringContaining('covered a lot of ground')
        );
        expect(mockConversationRepo.concludeConversation).toHaveBeenCalledWith(
          'conv-123'
        );
      });
    });

    describe('special commands', () => {
      it('should handle STOP command', async () => {
        const webhookData = {
          MessageSid: 'test_sid',
          From: '+1234567890',
          To: '+0987654321',
          Body: 'STOP',
        };

        const expectedMessage: SMSMessage = {
          id: 'test_sid',
          from: '+1234567890',
          to: '+0987654321',
          body: 'STOP',
          timestamp: new Date(),
          direction: 'inbound',
        };

        mockTwilioService.receiveMessage.mockResolvedValue(expectedMessage);

        await messageHandler.handleIncomingMessage(webhookData);

        expect(mockUserRepo.updatePreferences).toHaveBeenCalledWith(
          'user-123',
          {
            followUpEnabled: false,
            emailSummaryEnabled: false,
          }
        );
        expect(mockTwilioService.sendMessage).toHaveBeenCalledWith(
          '+1234567890',
          expect.stringContaining('unsubscribed')
        );
      });

      it('should handle PAUSE command', async () => {
        const webhookData = {
          MessageSid: 'test_sid',
          From: '+1234567890',
          To: '+0987654321',
          Body: 'PAUSE',
        };

        const expectedMessage: SMSMessage = {
          id: 'test_sid',
          from: '+1234567890',
          to: '+0987654321',
          body: 'PAUSE',
          timestamp: new Date(),
          direction: 'inbound',
        };

        mockTwilioService.receiveMessage.mockResolvedValue(expectedMessage);

        await messageHandler.handleIncomingMessage(webhookData);

        expect(mockConversationRepo.update).toHaveBeenCalledWith('conv-123', {
          status: 'paused',
        });
        expect(mockTwilioService.sendMessage).toHaveBeenCalledWith(
          '+1234567890',
          expect.stringContaining('paused')
        );
      });

      it('should handle HELP command', async () => {
        const webhookData = {
          MessageSid: 'test_sid',
          From: '+1234567890',
          To: '+0987654321',
          Body: 'HELP',
        };

        const expectedMessage: SMSMessage = {
          id: 'test_sid',
          from: '+1234567890',
          to: '+0987654321',
          body: 'HELP',
          timestamp: new Date(),
          direction: 'inbound',
        };

        mockTwilioService.receiveMessage.mockResolvedValue(expectedMessage);

        await messageHandler.handleIncomingMessage(webhookData);

        expect(mockTwilioService.sendMessage).toHaveBeenCalledWith(
          '+1234567890',
          expect.stringContaining('Commands:')
        );
      });
    });

    describe('error handling', () => {
      it('should handle unknown user gracefully', async () => {
        mockUserRepo.findByPhoneNumber.mockResolvedValue(null);

        const webhookData = {
          MessageSid: 'test_sid',
          From: '+9999999999',
          To: '+0987654321',
          Body: 'Hello',
        };

        const expectedMessage: SMSMessage = {
          id: 'test_sid',
          from: '+9999999999',
          to: '+0987654321',
          body: 'Hello',
          timestamp: new Date(),
          direction: 'inbound',
        };

        mockTwilioService.receiveMessage.mockResolvedValue(expectedMessage);

        await messageHandler.handleIncomingMessage(webhookData);

        expect(mockTwilioService.sendMessage).toHaveBeenCalledWith(
          '+9999999999',
          expect.stringContaining("don't recognize this number")
        );
      });

      it('should handle conversation processing errors', async () => {
        const webhookData = {
          MessageSid: 'test_sid',
          From: '+1234567890',
          To: '+0987654321',
          Body: 'Test message',
        };

        const expectedMessage: SMSMessage = {
          id: 'test_sid',
          from: '+1234567890',
          to: '+0987654321',
          body: 'Test message',
          timestamp: new Date(),
          direction: 'inbound',
        };

        mockTwilioService.receiveMessage.mockResolvedValue(expectedMessage);
        mockConversationManager.processUserMessage.mockRejectedValue(
          new Error('AI service error')
        );

        await messageHandler.handleIncomingMessage(webhookData);

        expect(mockTwilioService.sendMessage).toHaveBeenCalledWith(
          '+1234567890',
          expect.stringContaining('trouble processing')
        );
        expect(mockOnError).toHaveBeenCalled();
      });
    });
  });
});
