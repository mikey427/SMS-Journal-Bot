import { ConversationManager } from '../ConversationManager';
import { ConversationContext, AIPersonality } from '../../../types';

// Mock the services
jest.mock('../OpenAIService');
jest.mock('../PromptGenerator');
jest.mock('../PersonalityController');

import { OpenAIService } from '../OpenAIService';
import { PromptGenerator } from '../PromptGenerator';
import { PersonalityController } from '../PersonalityController';

const MockedOpenAIService = OpenAIService as jest.MockedClass<
  typeof OpenAIService
>;
const MockedPromptGenerator = PromptGenerator as jest.MockedClass<
  typeof PromptGenerator
>;
const MockedPersonalityController = PersonalityController as jest.MockedClass<
  typeof PersonalityController
>;

describe('ConversationManager', () => {
  let conversationManager: ConversationManager;
  let mockOpenAIService: jest.Mocked<OpenAIService>;
  let mockPromptGenerator: jest.Mocked<PromptGenerator>;
  let mockPersonalityController: jest.Mocked<PersonalityController>;

  beforeEach(() => {
    // Clear all mocks
    jest.clearAllMocks();

    // Create mock instances
    mockOpenAIService = {
      generateResponse: jest.fn(),
      testConnection: jest.fn(),
    } as any;

    mockPromptGenerator = {
      generateDailyPrompt: jest.fn(),
      generateFollowUpQuestion: jest.fn(),
      generateSystemPrompt: jest.fn(),
      shouldConcludeConversation: jest.fn(),
    } as any;

    mockPersonalityController = {
      getPersonalityAdjustment: jest.fn(),
      adjustResponseTone: jest.fn(),
      shouldConcludeConversation: jest.fn(),
      getConclusionMessage: jest.fn(),
    } as any;

    // Mock constructors
    MockedOpenAIService.mockImplementation(() => mockOpenAIService);
    MockedPromptGenerator.mockImplementation(() => mockPromptGenerator);
    MockedPersonalityController.mockImplementation(
      () => mockPersonalityController
    );

    conversationManager = new ConversationManager({
      openaiApiKey: 'test-api-key',
      openaiModel: 'gpt-4',
    });
  });

  describe('generateDailyPrompt', () => {
    it('should generate a daily prompt using PromptGenerator', async () => {
      const context: ConversationContext = {
        userId: 'user123',
        conversationHistory: [],
        userPreferences: {
          timeZone: 'America/New_York',
          preferredTimeWindow: { start: '09:00', end: '21:00' },
          questionCategories: ['reflection'],
          followUpEnabled: true,
          emailSummaryEnabled: true,
          aiPersonality: {
            conversationalDepth: 5,
            responseLength: 'medium',
            followUpFrequency: 5,
            emotionalSensitivity: 5,
            conversationStyle: 'conversational',
          },
        },
        conversationState: 'active',
      };

      const expectedPrompt = {
        content: 'How are you feeling today?',
        category: 'reflection',
        context: 'curated_prompt',
      };

      mockPromptGenerator.generateDailyPrompt.mockReturnValue(expectedPrompt);

      const result = await conversationManager.generateDailyPrompt(context);

      expect(mockPromptGenerator.generateDailyPrompt).toHaveBeenCalledWith(
        context
      );
      expect(result).toEqual(expectedPrompt);
    });
  });

  describe('processUserMessage', () => {
    it('should process user message and generate appropriate response', async () => {
      const context: ConversationContext = {
        userId: 'user123',
        conversationHistory: [],
        userPreferences: {
          timeZone: 'America/New_York',
          preferredTimeWindow: { start: '09:00', end: '21:00' },
          questionCategories: ['reflection'],
          followUpEnabled: true,
          emailSummaryEnabled: true,
          aiPersonality: {
            conversationalDepth: 5,
            responseLength: 'medium',
            followUpFrequency: 5,
            emotionalSensitivity: 5,
            conversationStyle: 'conversational',
          },
        },
        conversationState: 'active',
      };

      // Mock responses
      mockPersonalityController.shouldConcludeConversation.mockReturnValue(
        false
      );
      mockPromptGenerator.shouldConcludeConversation.mockReturnValue(false);
      mockPersonalityController.getPersonalityAdjustment.mockReturnValue({
        shouldFollowUp: true,
        followUpDelay: 120,
        responseStyle: 'detailed',
        questioningIntensity: 'moderate',
      });
      mockPromptGenerator.generateSystemPrompt.mockReturnValue(
        'You are a helpful assistant'
      );
      mockOpenAIService.generateResponse.mockResolvedValue({
        content: 'That sounds interesting! Tell me more.',
        usage: { promptTokens: 50, completionTokens: 20, totalTokens: 70 },
      });
      mockPersonalityController.adjustResponseTone.mockReturnValue(
        'That sounds really interesting! Tell me more.'
      );

      const result = await conversationManager.processUserMessage(
        context,
        'I had a good day today'
      );

      expect(result.content).toBe(
        'That sounds really interesting! Tell me more.'
      );
      expect(result.shouldContinue).toBe(true);
      expect(result.shouldFollowUp).toBe(true);
      expect(result.followUpDelay).toBe(120);
      expect(result.conversationState).toBe('active');

      expect(
        mockPersonalityController.getPersonalityAdjustment
      ).toHaveBeenCalled();
      expect(mockOpenAIService.generateResponse).toHaveBeenCalled();
      expect(mockPersonalityController.adjustResponseTone).toHaveBeenCalled();
    });

    it('should conclude conversation when appropriate', async () => {
      const context: ConversationContext = {
        userId: 'user123',
        conversationHistory: [],
        userPreferences: {
          timeZone: 'America/New_York',
          preferredTimeWindow: { start: '09:00', end: '21:00' },
          questionCategories: ['reflection'],
          followUpEnabled: true,
          emailSummaryEnabled: true,
          aiPersonality: {
            conversationalDepth: 5,
            responseLength: 'medium',
            followUpFrequency: 5,
            emotionalSensitivity: 5,
            conversationStyle: 'conversational',
          },
        },
        conversationState: 'active',
      };

      // Mock conclusion
      mockPersonalityController.shouldConcludeConversation.mockReturnValue(
        true
      );
      mockPersonalityController.getConclusionMessage.mockReturnValue(
        'Thanks for sharing! Talk to you tomorrow.'
      );

      const result = await conversationManager.processUserMessage(
        context,
        'thanks'
      );

      expect(result.content).toBe('Thanks for sharing! Talk to you tomorrow.');
      expect(result.shouldContinue).toBe(false);
      expect(result.shouldFollowUp).toBe(false);
      expect(result.conversationState).toBe('concluded');

      expect(mockOpenAIService.generateResponse).not.toHaveBeenCalled();
    });

    it('should handle errors gracefully', async () => {
      const context: ConversationContext = {
        userId: 'user123',
        conversationHistory: [],
        userPreferences: {
          timeZone: 'America/New_York',
          preferredTimeWindow: { start: '09:00', end: '21:00' },
          questionCategories: ['reflection'],
          followUpEnabled: true,
          emailSummaryEnabled: true,
          aiPersonality: {
            conversationalDepth: 5,
            responseLength: 'medium',
            followUpFrequency: 5,
            emotionalSensitivity: 5,
            conversationStyle: 'conversational',
          },
        },
        conversationState: 'active',
      };

      // Mock error
      mockPersonalityController.shouldConcludeConversation.mockReturnValue(
        false
      );
      mockPersonalityController.getPersonalityAdjustment.mockImplementation(
        () => {
          throw new Error('Test error');
        }
      );

      const result = await conversationManager.processUserMessage(
        context,
        'Hello'
      );

      expect(result.shouldContinue).toBe(true);
      expect(result.shouldFollowUp).toBe(false);
      expect(result.conversationState).toBe('active');
      expect([
        "I'm having trouble processing that right now. Can you try again?",
        "Sorry, I'm experiencing some technical difficulties. Let's try that again.",
        "I'm not able to respond properly at the moment. Please try again in a few minutes.",
      ]).toContain(result.content);
    });
  });

  describe('generateFollowUpQuestion', () => {
    it('should generate follow-up question using PromptGenerator', async () => {
      const context: ConversationContext = {
        userId: 'user123',
        conversationHistory: [],
        userPreferences: {
          timeZone: 'America/New_York',
          preferredTimeWindow: { start: '09:00', end: '21:00' },
          questionCategories: ['reflection'],
          followUpEnabled: true,
          emailSummaryEnabled: true,
          aiPersonality: {
            conversationalDepth: 5,
            responseLength: 'medium',
            followUpFrequency: 5,
            emotionalSensitivity: 5,
            conversationStyle: 'conversational',
          },
        },
        conversationState: 'active',
      };

      const lastMessage = {
        id: 'msg1',
        conversationId: 'conv1',
        content: 'I had a good day',
        sender: 'user' as const,
        timestamp: new Date(),
        messageType: 'response' as const,
        createdAt: new Date(),
      };

      mockPromptGenerator.generateFollowUpQuestion.mockReturnValue(
        'What made it good?'
      );

      const result = await conversationManager.generateFollowUpQuestion(
        context,
        lastMessage
      );

      expect(mockPromptGenerator.generateFollowUpQuestion).toHaveBeenCalledWith(
        lastMessage,
        context.userPreferences.aiPersonality
      );
      expect(result).toBe('What made it good?');
    });
  });

  describe('testSystem', () => {
    it('should test OpenAI connection', async () => {
      mockOpenAIService.testConnection.mockResolvedValue(true);

      const result = await conversationManager.testSystem();

      expect(mockOpenAIService.testConnection).toHaveBeenCalled();
      expect(result).toBe(true);
    });

    it('should handle test failures', async () => {
      mockOpenAIService.testConnection.mockRejectedValue(
        new Error('Connection failed')
      );

      const result = await conversationManager.testSystem();

      expect(result).toBe(false);
    });
  });

  describe('createTestContext', () => {
    it('should create a test context with provided parameters', () => {
      const aiPersonality: AIPersonality = {
        conversationalDepth: 7,
        responseLength: 'long',
        followUpFrequency: 8,
        emotionalSensitivity: 6,
        conversationStyle: 'probing',
      };

      const context = conversationManager.createTestContext(
        'user123',
        aiPersonality
      );

      expect(context.userId).toBe('user123');
      expect(context.userPreferences.aiPersonality).toEqual(aiPersonality);
      expect(context.conversationState).toBe('active');
      expect(context.conversationHistory).toEqual([]);
    });

    it('should create a test context with conversation history', () => {
      const aiPersonality: AIPersonality = {
        conversationalDepth: 5,
        responseLength: 'medium',
        followUpFrequency: 5,
        emotionalSensitivity: 5,
        conversationStyle: 'conversational',
      };

      const conversationHistory = [
        {
          id: 'msg1',
          conversationId: 'conv1',
          content: 'Hello',
          sender: 'user' as const,
          timestamp: new Date(),
          messageType: 'response' as const,
          createdAt: new Date(),
        },
      ];

      const context = conversationManager.createTestContext(
        'user123',
        aiPersonality,
        conversationHistory
      );

      expect(context.conversationHistory).toEqual(conversationHistory);
    });
  });
});
