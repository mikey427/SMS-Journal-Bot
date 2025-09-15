import { AIPersonality, Message } from '../../types';

export interface PersonalityAdjustment {
  shouldFollowUp: boolean;
  followUpDelay: number; // minutes
  responseStyle: 'brief' | 'detailed' | 'empathetic';
  questioningIntensity: 'light' | 'moderate' | 'deep';
}

export class PersonalityController {
  /**
   * Determine if a follow-up question should be asked based on personality settings
   */
  shouldAskFollowUp(
    personality: AIPersonality,
    lastMessage: Message,
    conversationLength: number
  ): boolean {
    // Base follow-up frequency (1-10 scale)
    const baseFollowUpChance = personality.followUpFrequency / 10;

    // Adjust based on message length (shorter messages more likely to get follow-up)
    const messageLength = lastMessage.content.length;
    const lengthAdjustment =
      messageLength < 50 ? 0.3 : messageLength < 100 ? 0.1 : -0.1;

    // Adjust based on conversation length (fewer follow-ups in longer conversations)
    const lengthAdjustment2 =
      conversationLength > 10 ? -0.2 : conversationLength > 5 ? -0.1 : 0;

    // Adjust based on conversation style
    const styleAdjustment = this.getStyleFollowUpAdjustment(
      personality.conversationStyle
    );

    const finalChance = Math.max(
      0,
      Math.min(
        1,
        baseFollowUpChance +
          lengthAdjustment +
          lengthAdjustment2 +
          styleAdjustment
      )
    );

    return Math.random() < finalChance;
  }

  /**
   * Get personality-based adjustments for conversation handling
   */
  getPersonalityAdjustment(
    personality: AIPersonality,
    messageContent: string,
    conversationLength: number
  ): PersonalityAdjustment {
    const emotionalWords = this.detectEmotionalContent(messageContent);
    const isEmotionalMessage = emotionalWords.length > 0;

    return {
      shouldFollowUp: this.shouldAskFollowUp(
        personality,
        { content: messageContent } as Message,
        conversationLength
      ),
      followUpDelay: this.calculateFollowUpDelay(
        personality,
        isEmotionalMessage
      ),
      responseStyle: this.determineResponseStyle(
        personality,
        isEmotionalMessage
      ),
      questioningIntensity: this.determineQuestioningIntensity(
        personality,
        conversationLength
      ),
    };
  }

  /**
   * Adjust response tone based on personality and message content
   */
  adjustResponseTone(
    baseResponse: string,
    personality: AIPersonality,
    messageContent: string
  ): string {
    const emotionalWords = this.detectEmotionalContent(messageContent);
    const isEmotionalMessage = emotionalWords.length > 0;

    if (isEmotionalMessage && personality.emotionalSensitivity >= 7) {
      return this.addEmpatheticTone(baseResponse, emotionalWords);
    }

    if (
      personality.conversationStyle === 'probing' &&
      personality.conversationalDepth >= 7
    ) {
      return this.addProbingElements(baseResponse);
    }

    return baseResponse;
  }

  /**
   * Determine if conversation should be concluded based on personality
   */
  shouldConcludeConversation(
    personality: AIPersonality,
    conversationLength: number,
    lastUserMessage: string
  ): boolean {
    // More patient personalities allow longer conversations
    const patienceThreshold =
      personality.conversationalDepth >= 7
        ? 15
        : personality.conversationalDepth >= 4
          ? 10
          : 6;

    if (conversationLength >= patienceThreshold) {
      return true;
    }

    // Check for natural ending signals
    const endingSignals = [
      /^(ok|okay|thanks?|good|bye|night|ttyl)\.?$/i,
      /^(that'?s all|nothing else|i'?m good)\.?$/i,
      /^(gotta go|have to go|need to go)\.?$/i,
    ];

    return endingSignals.some(pattern => pattern.test(lastUserMessage.trim()));
  }

  /**
   * Get conversation conclusion message based on personality
   */
  getConclusionMessage(personality: AIPersonality): string {
    const conclusions = {
      brief: [
        'Thanks for sharing! Talk to you tomorrow.',
        'Great chatting with you today!',
        'Have a good rest of your day!',
      ],
      warm: [
        "Thank you for sharing your thoughts with me today. I'll check in with you tomorrow!",
        'I really enjoyed our conversation today. Take care and talk to you soon!',
        'Thanks for taking the time to reflect with me. Have a wonderful rest of your day!',
      ],
      detailed: [
        "I appreciate you taking the time to share your thoughts and feelings with me today. These conversations help create a meaningful record of your experiences. I'll be here tomorrow to continue our journaling journey together!",
        "Thank you for being so open and thoughtful in our conversation today. Your reflections are valuable, and I look forward to hearing how things develop. Take care, and I'll talk to you tomorrow!",
      ],
    };

    const style =
      personality.responseLength === 'short'
        ? 'brief'
        : personality.responseLength === 'long'
          ? 'detailed'
          : 'warm';

    const messages = conclusions[style];
    return messages[Math.floor(Math.random() * messages.length)];
  }

  /**
   * Calculate follow-up delay based on personality
   */
  private calculateFollowUpDelay(
    personality: AIPersonality,
    isEmotional: boolean
  ): number {
    // Base delay in minutes
    let baseDelay = 120; // 2 hours default

    // Adjust based on follow-up frequency
    if (personality.followUpFrequency >= 8) {
      baseDelay = 60; // 1 hour for high frequency
    } else if (personality.followUpFrequency <= 3) {
      baseDelay = 240; // 4 hours for low frequency
    }

    // Reduce delay for emotional messages if high sensitivity
    if (isEmotional && personality.emotionalSensitivity >= 7) {
      baseDelay = Math.max(30, baseDelay * 0.5);
    }

    return baseDelay;
  }

  /**
   * Determine response style based on personality and content
   */
  private determineResponseStyle(
    personality: AIPersonality,
    isEmotional: boolean
  ): 'brief' | 'detailed' | 'empathetic' {
    if (isEmotional && personality.emotionalSensitivity >= 6) {
      return 'empathetic';
    }

    if (
      personality.responseLength === 'long' ||
      personality.conversationalDepth >= 7
    ) {
      return 'detailed';
    }

    return 'brief';
  }

  /**
   * Determine questioning intensity based on personality
   */
  private determineQuestioningIntensity(
    personality: AIPersonality,
    conversationLength: number
  ): 'light' | 'moderate' | 'deep' {
    if (
      personality.conversationStyle === 'probing' &&
      personality.conversationalDepth >= 7
    ) {
      return 'deep';
    }

    if (
      personality.conversationStyle === 'questionnaire' ||
      conversationLength < 3
    ) {
      return 'light';
    }

    return 'moderate';
  }

  /**
   * Get style-based follow-up adjustment
   */
  private getStyleFollowUpAdjustment(
    style: AIPersonality['conversationStyle']
  ): number {
    switch (style) {
      case 'probing':
        return 0.2;
      case 'questionnaire':
        return 0.1;
      case 'conversational':
        return 0;
      default:
        return 0;
    }
  }

  /**
   * Detect emotional content in message
   */
  private detectEmotionalContent(message: string): string[] {
    const emotionalWords = [
      // Positive emotions
      'happy',
      'excited',
      'joy',
      'love',
      'grateful',
      'proud',
      'amazing',
      'wonderful',
      'great',
      'fantastic',
      'awesome',
      'thrilled',
      'delighted',
      'pleased',

      // Negative emotions
      'sad',
      'angry',
      'frustrated',
      'worried',
      'anxious',
      'stressed',
      'upset',
      'disappointed',
      'hurt',
      'lonely',
      'scared',
      'afraid',
      'nervous',
      'overwhelmed',
      'depressed',
      'devastated',
      'heartbroken',
      'furious',
      'irritated',

      // Neutral but emotional
      'feel',
      'feeling',
      'felt',
      'emotion',
      'emotional',
      'mood',
    ];

    const lowerMessage = message.toLowerCase();
    return emotionalWords.filter(word => lowerMessage.includes(word));
  }

  /**
   * Add empathetic tone to response
   */
  private addEmpatheticTone(
    response: string,
    emotionalWords: string[]
  ): string {
    const empathyPrefixes = [
      "I can hear that you're feeling ",
      "It sounds like you're experiencing ",
      "I understand that you're going through ",
      'That sounds really ',
    ];

    // Simple empathy enhancement - in a real implementation, this would be more sophisticated
    if (
      emotionalWords.some(word =>
        ['sad', 'upset', 'worried', 'anxious'].includes(word)
      )
    ) {
      return `I can sense this is weighing on you. ${response}`;
    }

    if (
      emotionalWords.some(word =>
        ['happy', 'excited', 'great', 'amazing'].includes(word)
      )
    ) {
      return `That's wonderful to hear! ${response}`;
    }

    return response;
  }

  /**
   * Add probing elements to response
   */
  private addProbingElements(response: string): string {
    const probingAdditions = [
      ' What do you think is behind that feeling?',
      ' How does that connect to other things in your life?',
      ' What would you tell a friend in this situation?',
      " What's the deeper story there?",
    ];

    // Randomly add a probing element 30% of the time
    if (Math.random() < 0.3) {
      const addition =
        probingAdditions[Math.floor(Math.random() * probingAdditions.length)];
      return response + addition;
    }

    return response;
  }
}
