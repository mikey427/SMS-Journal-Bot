import { PromptGenerator } from '../PromptGenerator';
import { ConversationContext, Message, AIPersonality } from '../../../types';

describe('PromptGenerator', () => {
  let promptGenerator: PromptGenerator;

  beforeEach(() => {
    promptGenerator = new PromptGenerator();
  });

  describe('generateDailyPrompt', () => {
    it("should generate a prompt from user's preferred categories", () => {
      const context: ConversationContext = {
        userId: 'user123',
        conversationHistory: [],
        userPreferences: {
          timeZone: 'America/New_York',
          preferredTimeWindow: { start: '09:00', end: '21:00' },
          questionCategories: ['gratitude'],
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

      const prompt = promptGenerator.generateDailyPrompt(context);

      expect(prompt.content).toBe(
        "What's something you're grateful for today?"
      );
      expect(prompt.category).toBe('gratitude');
      expect(prompt.context).toBe('curated_prompt');
    });

    it('should generate follow-up prompt when conversation history suggests it', () => {
      const context: ConversationContext = {
        userId: 'user123',
        conversationHistory: [
          {
            id: 'msg1',
            conversationId: 'conv1',
            content: 'I have a job interview tomorrow',
            sender: 'user',
            timestamp: new Date(Date.now() - 24 * 60 * 60 * 1000), // yesterday
            messageType: 'response',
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

      const prompt = promptGenerator.generateDailyPrompt(context);

      expect(prompt.content).toBe('How did that interview/meeting go?');
      expect(prompt.category).toBe('followup');
      expect(prompt.context).toBe('conversation_history');
    });

    it('should fallback to general reflection when no categories match', () => {
      const context: ConversationContext = {
        userId: 'user123',
        conversationHistory: [],
        userPreferences: {
          timeZone: 'America/New_York',
          preferredTimeWindow: { start: '09:00', end: '21:00' },
          questionCategories: ['nonexistent_category'],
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

      const prompt = promptGenerator.generateDailyPrompt(context);

      expect(prompt.content).toBe(
        "How are you feeling today? What's on your mind?"
      );
      expect(prompt.category).toBe('reflection');
      expect(prompt.context).toBe('fallback_general');
    });
  });

  describe('generateFollowUpQuestion', () => {
    it('should generate questionnaire-style follow-up for short responses', () => {
      const message: Message = {
        id: 'msg1',
        conversationId: 'conv1',
        content: 'Good',
        sender: 'user',
        timestamp: new Date(),
        messageType: 'response',
        createdAt: new Date(),
      };

      const personality: AIPersonality = {
        conversationalDepth: 5,
        responseLength: 'medium',
        followUpFrequency: 5,
        emotionalSensitivity: 5,
        conversationStyle: 'questionnaire',
      };

      const followUp = promptGenerator.generateFollowUpQuestion(
        message,
        personality
      );

      expect(followUp).toBe('Can you tell me a bit more about that?');
    });

    it('should generate probing follow-up for longer responses', () => {
      const message: Message = {
        id: 'msg1',
        conversationId: 'conv1',
        content:
          'I had a really challenging day at work today with lots of meetings and deadlines',
        sender: 'user',
        timestamp: new Date(),
        messageType: 'response',
        createdAt: new Date(),
      };

      const personality: AIPersonality = {
        conversationalDepth: 8,
        responseLength: 'medium',
        followUpFrequency: 7,
        emotionalSensitivity: 6,
        conversationStyle: 'probing',
      };

      const followUp = promptGenerator.generateFollowUpQuestion(
        message,
        personality
      );

      expect([
        'What made you feel that way?',
        'How did that make you feel?',
        'What do you think about that?',
        'Why do you think that happened?',
        'What would you do differently?',
      ]).toContain(followUp);
    });

    it('should generate conversational follow-up', () => {
      const message: Message = {
        id: 'msg1',
        conversationId: 'conv1',
        content: 'I went for a nice walk in the park today',
        sender: 'user',
        timestamp: new Date(),
        messageType: 'response',
        createdAt: new Date(),
      };

      const personality: AIPersonality = {
        conversationalDepth: 5,
        responseLength: 'medium',
        followUpFrequency: 5,
        emotionalSensitivity: 5,
        conversationStyle: 'conversational',
      };

      const followUp = promptGenerator.generateFollowUpQuestion(
        message,
        personality
      );

      expect([
        "That's interesting. Tell me more.",
        'I see. How do you feel about that?',
        'That sounds important to you.',
        "What's your take on that?",
        'How are you processing that?',
      ]).toContain(followUp);
    });
  });

  describe('generateSystemPrompt', () => {
    it('should generate appropriate system prompt for questionnaire style', () => {
      const personality: AIPersonality = {
        conversationalDepth: 3,
        responseLength: 'short',
        followUpFrequency: 3,
        emotionalSensitivity: 3,
        conversationStyle: 'questionnaire',
      };

      const systemPrompt = promptGenerator.generateSystemPrompt(personality);

      expect(systemPrompt).toContain(
        'Ask clear, direct questions to gather information'
      );
      expect(systemPrompt).toContain('Keep responses brief and to the point');
      expect(systemPrompt).toContain('supportive but straightforward approach');
    });

    it('should generate appropriate system prompt for probing style with high sensitivity', () => {
      const personality: AIPersonality = {
        conversationalDepth: 8,
        responseLength: 'long',
        followUpFrequency: 8,
        emotionalSensitivity: 9,
        conversationStyle: 'probing',
      };

      const systemPrompt = promptGenerator.generateSystemPrompt(personality);

      expect(systemPrompt).toContain(
        'Ask thoughtful follow-up questions that encourage deeper reflection'
      );
      expect(systemPrompt).toContain('detailed, comprehensive responses');
      expect(systemPrompt).toContain('highly attuned to emotional nuances');
    });

    it('should generate appropriate system prompt for conversational style', () => {
      const personality: AIPersonality = {
        conversationalDepth: 5,
        responseLength: 'medium',
        followUpFrequency: 5,
        emotionalSensitivity: 5,
        conversationStyle: 'conversational',
      };

      const systemPrompt = promptGenerator.generateSystemPrompt(personality);

      expect(systemPrompt).toContain(
        'Maintain a natural, friendly conversation flow'
      );
      expect(systemPrompt).toContain('thoughtful responses of moderate length');
      expect(systemPrompt).toContain(
        'emotionally aware and respond with appropriate empathy'
      );
    });
  });

  describe('shouldConcludeConversation', () => {
    it('should return true for ending signals', () => {
      const messages: Message[] = [
        {
          id: 'msg1',
          conversationId: 'conv1',
          content: 'thanks',
          sender: 'user',
          timestamp: new Date(),
          messageType: 'response',
          createdAt: new Date(),
        },
      ];

      const result = promptGenerator.shouldConcludeConversation(messages);
      expect(result).toBe(true);
    });

    it("should return true for 'that's all' signal", () => {
      const messages: Message[] = [
        {
          id: 'msg1',
          conversationId: 'conv1',
          content: "that's all",
          sender: 'user',
          timestamp: new Date(),
          messageType: 'response',
          createdAt: new Date(),
        },
      ];

      const result = promptGenerator.shouldConcludeConversation(messages);
      expect(result).toBe(true);
    });

    it('should return false for regular conversation', () => {
      const messages: Message[] = [
        {
          id: 'msg1',
          conversationId: 'conv1',
          content: 'I had a good day today',
          sender: 'user',
          timestamp: new Date(),
          messageType: 'response',
          createdAt: new Date(),
        },
      ];

      const result = promptGenerator.shouldConcludeConversation(messages);
      expect(result).toBe(false);
    });

    it('should return false when no messages', () => {
      const result = promptGenerator.shouldConcludeConversation([]);
      expect(result).toBe(false);
    });
  });
});
