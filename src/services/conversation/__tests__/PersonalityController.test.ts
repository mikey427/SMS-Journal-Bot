import { PersonalityController } from '../PersonalityController';
import { AIPersonality, Message } from '../../../types';

describe('PersonalityController', () => {
  let personalityController: PersonalityController;

  beforeEach(() => {
    personalityController = new PersonalityController();
  });

  describe('shouldAskFollowUp', () => {
    it('should be more likely to follow up with high follow-up frequency', () => {
      const highFrequencyPersonality: AIPersonality = {
        conversationalDepth: 5,
        responseLength: 'medium',
        followUpFrequency: 9,
        emotionalSensitivity: 5,
        conversationStyle: 'probing',
      };

      const message: Message = {
        id: 'msg1',
        conversationId: 'conv1',
        content: 'Good',
        sender: 'user',
        timestamp: new Date(),
        messageType: 'response',
        createdAt: new Date(),
      };

      // Test multiple times due to randomness
      let followUpCount = 0;
      for (let i = 0; i < 100; i++) {
        if (
          personalityController.shouldAskFollowUp(
            highFrequencyPersonality,
            message,
            3
          )
        ) {
          followUpCount++;
        }
      }

      // With high frequency (9/10) and short message (+0.3) and probing style (+0.2),
      // we should get follow-ups most of the time
      expect(followUpCount).toBeGreaterThan(80);
    });

    it('should be less likely to follow up with low follow-up frequency', () => {
      const lowFrequencyPersonality: AIPersonality = {
        conversationalDepth: 5,
        responseLength: 'medium',
        followUpFrequency: 1,
        emotionalSensitivity: 5,
        conversationStyle: 'questionnaire',
      };

      const message: Message = {
        id: 'msg1',
        conversationId: 'conv1',
        content:
          'I had a really detailed and comprehensive day with lots of activities and interesting conversations with friends and family members',
        sender: 'user',
        timestamp: new Date(),
        messageType: 'response',
        createdAt: new Date(),
      };

      // Test multiple times due to randomness
      let followUpCount = 0;
      for (let i = 0; i < 100; i++) {
        if (
          personalityController.shouldAskFollowUp(
            lowFrequencyPersonality,
            message,
            8
          )
        ) {
          followUpCount++;
        }
      }

      // With low frequency (1/10), long message (-0.1), long conversation (-0.1),
      // and questionnaire style (+0.1), we should get very few follow-ups
      expect(followUpCount).toBeLessThan(20);
    });
  });

  describe('getPersonalityAdjustment', () => {
    it('should return appropriate adjustments for emotional content', () => {
      const sensitivePersonality: AIPersonality = {
        conversationalDepth: 7,
        responseLength: 'long',
        followUpFrequency: 6,
        emotionalSensitivity: 9,
        conversationStyle: 'conversational',
      };

      const adjustment = personalityController.getPersonalityAdjustment(
        sensitivePersonality,
        "I'm feeling really sad and overwhelmed today",
        3
      );

      expect(adjustment.responseStyle).toBe('empathetic');
      expect(adjustment.followUpDelay).toBeLessThan(120); // Reduced delay for emotional content
    });

    it('should return brief style for short response length personality', () => {
      const briefPersonality: AIPersonality = {
        conversationalDepth: 3,
        responseLength: 'short',
        followUpFrequency: 3,
        emotionalSensitivity: 3,
        conversationStyle: 'questionnaire',
      };

      const adjustment = personalityController.getPersonalityAdjustment(
        briefPersonality,
        'I had a good day',
        2
      );

      expect(adjustment.responseStyle).toBe('brief');
      expect(adjustment.questioningIntensity).toBe('light');
    });

    it('should return detailed style for high depth personality', () => {
      const detailedPersonality: AIPersonality = {
        conversationalDepth: 8,
        responseLength: 'long',
        followUpFrequency: 7,
        emotionalSensitivity: 6,
        conversationStyle: 'probing',
      };

      const adjustment = personalityController.getPersonalityAdjustment(
        detailedPersonality,
        'I had an interesting conversation with my colleague',
        5
      );

      expect(adjustment.responseStyle).toBe('detailed');
      expect(adjustment.questioningIntensity).toBe('deep');
    });
  });

  describe('adjustResponseTone', () => {
    it('should add empathetic tone for emotional content with high sensitivity', () => {
      const sensitivePersonality: AIPersonality = {
        conversationalDepth: 6,
        responseLength: 'medium',
        followUpFrequency: 5,
        emotionalSensitivity: 8,
        conversationStyle: 'conversational',
      };

      const adjustedResponse = personalityController.adjustResponseTone(
        'Tell me more about that.',
        sensitivePersonality,
        "I'm feeling really worried about my job"
      );

      expect(adjustedResponse).toBe(
        'I can sense this is weighing on you. Tell me more about that.'
      );
    });

    it('should add positive empathy for happy content', () => {
      const sensitivePersonality: AIPersonality = {
        conversationalDepth: 6,
        responseLength: 'medium',
        followUpFrequency: 5,
        emotionalSensitivity: 8,
        conversationStyle: 'conversational',
      };

      const adjustedResponse = personalityController.adjustResponseTone(
        'That sounds great!',
        sensitivePersonality,
        "I'm so excited about my new job"
      );

      expect(adjustedResponse).toBe(
        "That's wonderful to hear! That sounds great!"
      );
    });

    it('should add probing elements for probing style with high depth', () => {
      const probingPersonality: AIPersonality = {
        conversationalDepth: 8,
        responseLength: 'medium',
        followUpFrequency: 6,
        emotionalSensitivity: 5,
        conversationStyle: 'probing',
      };

      // Mock Math.random to ensure probing element is added
      const originalRandom = Math.random;
      Math.random = jest.fn(() => 0.2); // Less than 0.3, so probing element will be added

      const adjustedResponse = personalityController.adjustResponseTone(
        "That's interesting.",
        probingPersonality,
        'I had a conflict with my friend'
      );

      expect(adjustedResponse).toMatch(
        /That's interesting\. (What do you think is behind that feeling\?|How does that connect to other things in your life\?|What would you tell a friend in this situation\?|What's the deeper story there\?)/
      );

      Math.random = originalRandom;
    });
  });

  describe('shouldConcludeConversation', () => {
    it('should conclude conversation when length exceeds patience threshold', () => {
      const impatientPersonality: AIPersonality = {
        conversationalDepth: 3,
        responseLength: 'short',
        followUpFrequency: 3,
        emotionalSensitivity: 3,
        conversationStyle: 'questionnaire',
      };

      const result = personalityController.shouldConcludeConversation(
        impatientPersonality,
        7, // Exceeds threshold of 6 for low depth
        "I'm still talking"
      );

      expect(result).toBe(true);
    });

    it('should allow longer conversations for patient personality', () => {
      const patientPersonality: AIPersonality = {
        conversationalDepth: 8,
        responseLength: 'long',
        followUpFrequency: 7,
        emotionalSensitivity: 7,
        conversationStyle: 'probing',
      };

      const result = personalityController.shouldConcludeConversation(
        patientPersonality,
        10, // Below threshold of 15 for high depth
        'I have more to share'
      );

      expect(result).toBe(false);
    });

    it('should conclude conversation for natural ending signals', () => {
      const personality: AIPersonality = {
        conversationalDepth: 5,
        responseLength: 'medium',
        followUpFrequency: 5,
        emotionalSensitivity: 5,
        conversationStyle: 'conversational',
      };

      const result = personalityController.shouldConcludeConversation(
        personality,
        3,
        'thanks'
      );

      expect(result).toBe(true);
    });
  });

  describe('getConclusionMessage', () => {
    it('should return brief conclusion for short response personality', () => {
      const briefPersonality: AIPersonality = {
        conversationalDepth: 3,
        responseLength: 'short',
        followUpFrequency: 3,
        emotionalSensitivity: 3,
        conversationStyle: 'questionnaire',
      };

      const conclusion =
        personalityController.getConclusionMessage(briefPersonality);

      expect([
        'Thanks for sharing! Talk to you tomorrow.',
        'Great chatting with you today!',
        'Have a good rest of your day!',
      ]).toContain(conclusion);
    });

    it('should return detailed conclusion for long response personality', () => {
      const detailedPersonality: AIPersonality = {
        conversationalDepth: 7,
        responseLength: 'long',
        followUpFrequency: 7,
        emotionalSensitivity: 7,
        conversationStyle: 'probing',
      };

      const conclusion =
        personalityController.getConclusionMessage(detailedPersonality);

      expect([
        "I appreciate you taking the time to share your thoughts and feelings with me today. These conversations help create a meaningful record of your experiences. I'll be here tomorrow to continue our journaling journey together!",
        "Thank you for being so open and thoughtful in our conversation today. Your reflections are valuable, and I look forward to hearing how things develop. Take care, and I'll talk to you tomorrow!",
      ]).toContain(conclusion);
    });

    it('should return warm conclusion for medium response personality', () => {
      const mediumPersonality: AIPersonality = {
        conversationalDepth: 5,
        responseLength: 'medium',
        followUpFrequency: 5,
        emotionalSensitivity: 5,
        conversationStyle: 'conversational',
      };

      const conclusion =
        personalityController.getConclusionMessage(mediumPersonality);

      expect([
        "Thank you for sharing your thoughts with me today. I'll check in with you tomorrow!",
        'I really enjoyed our conversation today. Take care and talk to you soon!',
        'Thanks for taking the time to reflect with me. Have a wonderful rest of your day!',
      ]).toContain(conclusion);
    });
  });
});
