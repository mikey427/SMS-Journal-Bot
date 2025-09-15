import { OpenAIService } from '../OpenAIService';
import { ConversationContext, AIPersonality } from '../../../types';

// Mock OpenAI
jest.mock('openai', () => {
  return {
    __esModule: true,
    default: jest.fn().mockImplementation(() => ({
      chat: {
        completions: {
          create: jest.fn(),
        },
      },
    })),
  };
});

describe('OpenAIService', () => {
  let openaiService: OpenAIService;
  let mockOpenAI: any;

  beforeEach(() => {
    const OpenAI = require('openai').default;
    mockOpenAI = {
      chat: {
        completions: {
          create: jest.fn(),
        },
      },
    };
    OpenAI.mockImplementation(() => mockOpenAI);

    openaiService = new OpenAIService({
      apiKey: 'test-api-key',
      model: 'gpt-4',
    });
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('generateResponse', () => {
    it('should generate a response with correct parameters', async () => {
      const mockResponse = {
        choices: [
          {
            message: {
              content: 'How are you feeling today?',
            },
          },
        ],
        usage: {
          prompt_tokens: 50,
          completion_tokens: 20,
          total_tokens: 70,
        },
      };

      mockOpenAI.chat.completions.create.mockResolvedValue(mockResponse);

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

      const result = await openaiService.generateResponse(
        context,
        'You are a helpful assistant'
      );

      expect(result.content).toBe('How are you feeling today?');
      expect(result.usage).toEqual({
        promptTokens: 50,
        completionTokens: 20,
        totalTokens: 70,
      });

      expect(mockOpenAI.chat.completions.create).toHaveBeenCalledWith({
        model: 'gpt-4',
        messages: [
          {
            role: 'system',
            content: 'You are a helpful assistant',
          },
        ],
        max_tokens: 300, // medium response length
        temperature: 0.5, // conversationalDepth 5 / 10
      });
    });

    it('should adjust max tokens based on personality response length', async () => {
      const mockResponse = {
        choices: [{ message: { content: 'Short response' } }],
        usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
      };

      mockOpenAI.chat.completions.create.mockResolvedValue(mockResponse);

      const shortPersonality: AIPersonality = {
        conversationalDepth: 3,
        responseLength: 'short',
        followUpFrequency: 3,
        emotionalSensitivity: 3,
        conversationStyle: 'questionnaire',
      };

      const context: ConversationContext = {
        userId: 'user123',
        conversationHistory: [],
        userPreferences: {
          timeZone: 'America/New_York',
          preferredTimeWindow: { start: '09:00', end: '21:00' },
          questionCategories: ['reflection'],
          followUpEnabled: true,
          emailSummaryEnabled: true,
          aiPersonality: shortPersonality,
        },
        conversationState: 'active',
      };

      await openaiService.generateResponse(context, 'System prompt');

      expect(mockOpenAI.chat.completions.create).toHaveBeenCalledWith(
        expect.objectContaining({
          max_tokens: 150, // short response length
          temperature: 0.3, // conversationalDepth 3 / 10
        })
      );
    });

    it('should handle conversation history correctly', async () => {
      const mockResponse = {
        choices: [{ message: { content: 'That sounds interesting!' } }],
      };

      mockOpenAI.chat.completions.create.mockResolvedValue(mockResponse);

      const context: ConversationContext = {
        userId: 'user123',
        conversationHistory: [
          {
            id: 'msg1',
            conversationId: 'conv1',
            content: 'I had a great day today',
            sender: 'user',
            timestamp: new Date(),
            messageType: 'response',
            createdAt: new Date(),
          },
          {
            id: 'msg2',
            conversationId: 'conv1',
            content: "That's wonderful to hear! What made it great?",
            sender: 'bot',
            timestamp: new Date(),
            messageType: 'followup',
            createdAt: new Date(),
          },
        ],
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

      await openaiService.generateResponse(context, 'System prompt');

      expect(mockOpenAI.chat.completions.create).toHaveBeenCalledWith(
        expect.objectContaining({
          messages: [
            { role: 'system', content: 'System prompt' },
            { role: 'user', content: 'I had a great day today' },
            {
              role: 'assistant',
              content: "That's wonderful to hear! What made it great?",
            },
          ],
        })
      );
    });

    it('should throw error when no response content', async () => {
      const mockResponse = {
        choices: [{ message: {} }],
      };

      mockOpenAI.chat.completions.create.mockResolvedValue(mockResponse);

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

      await expect(
        openaiService.generateResponse(context, 'System prompt')
      ).rejects.toThrow('No response content received from OpenAI');
    });
  });

  describe('testConnection', () => {
    it('should return true when connection is successful', async () => {
      const mockResponse = {
        choices: [{ message: { content: 'Hello!' } }],
      };

      mockOpenAI.chat.completions.create.mockResolvedValue(mockResponse);

      const result = await openaiService.testConnection();

      expect(result).toBe(true);
      expect(mockOpenAI.chat.completions.create).toHaveBeenCalledWith({
        model: 'gpt-4',
        messages: [{ role: 'user', content: 'Hello' }],
        max_tokens: 10,
      });
    });

    it('should return false when connection fails', async () => {
      mockOpenAI.chat.completions.create.mockRejectedValue(
        new Error('API Error')
      );

      const result = await openaiService.testConnection();

      expect(result).toBe(false);
    });
  });
});
