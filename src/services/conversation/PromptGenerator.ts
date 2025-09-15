import { ConversationContext, Message, AIPersonality } from '../../types';

export interface PromptTemplate {
  id: string;
  category: string;
  template: string;
  variables: string[];
}

export interface GeneratedPrompt {
  content: string;
  category: string;
  context: string;
}

export class PromptGenerator {
  private curatedPrompts: PromptTemplate[] = [
    {
      id: 'daily_reflection',
      category: 'reflection',
      template: "How are you feeling today? What's on your mind?",
      variables: [],
    },
    {
      id: 'gratitude',
      category: 'gratitude',
      template: "What's something you're grateful for today?",
      variables: [],
    },
    {
      id: 'goals',
      category: 'goals',
      template: "What's one thing you want to accomplish today?",
      variables: [],
    },
    {
      id: 'challenges',
      category: 'challenges',
      template: "What's been challenging for you lately?",
      variables: [],
    },
    {
      id: 'relationships',
      category: 'relationships',
      template:
        "How are your relationships going? Anyone you've been thinking about?",
      variables: [],
    },
    {
      id: 'growth',
      category: 'growth',
      template: "What's something new you've learned recently?",
      variables: [],
    },
  ];

  /**
   * Generate a contextual prompt based on conversation history and user preferences
   */
  generateDailyPrompt(context: ConversationContext): GeneratedPrompt {
    const { userPreferences, conversationHistory } = context;

    // Check for follow-up opportunities from recent conversations
    const followUpPrompt = this.generateFollowUpPrompt(conversationHistory);
    if (followUpPrompt) {
      return followUpPrompt;
    }

    // Select from user's preferred categories
    const availablePrompts = this.curatedPrompts.filter(prompt =>
      userPreferences.questionCategories.includes(prompt.category)
    );

    if (availablePrompts.length === 0) {
      // Fallback to general reflection if no categories match
      return {
        content: "How are you feeling today? What's on your mind?",
        category: 'reflection',
        context: 'fallback_general',
      };
    }

    // Select a random prompt from available categories
    const selectedPrompt =
      availablePrompts[Math.floor(Math.random() * availablePrompts.length)];

    return {
      content: selectedPrompt.template,
      category: selectedPrompt.category,
      context: 'curated_prompt',
    };
  }

  /**
   * Generate follow-up questions based on conversation flow
   */
  generateFollowUpQuestion(
    lastMessage: Message,
    personality: AIPersonality
  ): string {
    const messageLength = lastMessage.content.length;
    const isShortResponse = messageLength < 50;

    // Adjust follow-up style based on personality
    if (personality.conversationStyle === 'questionnaire') {
      return this.generateQuestionnaireFollowUp(lastMessage, isShortResponse);
    } else if (personality.conversationStyle === 'probing') {
      return this.generateProbingFollowUp(lastMessage, isShortResponse);
    } else {
      return this.generateConversationalFollowUp(lastMessage, isShortResponse);
    }
  }

  /**
   * Generate system prompt for OpenAI based on personality settings
   */
  generateSystemPrompt(personality: AIPersonality): string {
    const basePrompt = `You are a thoughtful journaling companion helping someone reflect on their day through SMS conversations. Your goal is to help them explore their thoughts and feelings in a natural, supportive way.`;

    const styleInstructions = this.getStyleInstructions(personality);
    const lengthInstructions = this.getLengthInstructions(personality);
    const sensitivityInstructions =
      this.getSensitivityInstructions(personality);

    return `${basePrompt}

${styleInstructions}

${lengthInstructions}

${sensitivityInstructions}

Keep responses conversational and appropriate for SMS. Avoid overly formal language. If someone mentions distress or mental health concerns, respond with empathy and suggest professional resources when appropriate.`;
  }

  /**
   * Check if a conversation should naturally conclude
   */
  shouldConcludeConversation(messages: Message[]): boolean {
    if (messages.length === 0) return false;

    const lastUserMessage = messages
      .filter(m => m.sender === 'user')
      .slice(-1)[0];

    if (!lastUserMessage) return false;

    // Check for conversation ending signals
    const endingSignals = [
      /^(ok|okay|thanks?|good|bye|night|ttyl|talk later)\.?$/i,
      /^(that'?s all|nothing else|i'?m good|all set)\.?$/i,
      /^(gotta go|have to go|need to go)\.?$/i,
    ];

    return endingSignals.some(pattern =>
      pattern.test(lastUserMessage.content.trim())
    );
  }

  /**
   * Generate follow-up prompt based on recent conversation history
   */
  private generateFollowUpPrompt(
    conversationHistory: Message[]
  ): GeneratedPrompt | null {
    if (conversationHistory.length === 0) return null;

    // Look for topics mentioned in the last few days that could use follow-up
    const recentMessages = conversationHistory.slice(-20);
    const userMessages = recentMessages.filter(m => m.sender === 'user');

    // Simple keyword-based follow-up detection
    const followUpKeywords = [
      {
        keywords: ['interview', 'job', 'work meeting'],
        followUp: 'How did that interview/meeting go?',
      },
      {
        keywords: ['test', 'exam', 'presentation'],
        followUp: 'How did your test/presentation turn out?',
      },
      {
        keywords: ['date', 'dinner', 'plans'],
        followUp: 'How were your plans? Did you enjoy yourself?',
      },
      {
        keywords: ['doctor', 'appointment', 'checkup'],
        followUp: 'How did your appointment go?',
      },
      {
        keywords: ['worried', 'anxious', 'stressed'],
        followUp: 'How are you feeling about that situation you mentioned?',
      },
    ];

    for (const userMessage of userMessages.reverse()) {
      for (const followUpItem of followUpKeywords) {
        if (
          followUpItem.keywords.some(keyword =>
            userMessage.content.toLowerCase().includes(keyword)
          )
        ) {
          return {
            content: followUpItem.followUp,
            category: 'followup',
            context: 'conversation_history',
          };
        }
      }
    }

    return null;
  }

  private generateQuestionnaireFollowUp(
    message: Message,
    isShort: boolean
  ): string {
    if (isShort) {
      return 'Can you tell me a bit more about that?';
    }
    return 'What else would you like to share about that?';
  }

  private generateProbingFollowUp(message: Message, isShort: boolean): string {
    const probingQuestions = [
      'What made you feel that way?',
      'How did that make you feel?',
      'What do you think about that?',
      'Why do you think that happened?',
      'What would you do differently?',
    ];

    if (isShort) {
      return (
        'Can you elaborate on that? ' +
        probingQuestions[Math.floor(Math.random() * probingQuestions.length)]
      );
    }

    return probingQuestions[
      Math.floor(Math.random() * probingQuestions.length)
    ];
  }

  private generateConversationalFollowUp(
    message: Message,
    isShort: boolean
  ): string {
    const conversationalResponses = [
      "That's interesting. Tell me more.",
      'I see. How do you feel about that?',
      'That sounds important to you.',
      "What's your take on that?",
      'How are you processing that?',
    ];

    return conversationalResponses[
      Math.floor(Math.random() * conversationalResponses.length)
    ];
  }

  private getStyleInstructions(personality: AIPersonality): string {
    switch (personality.conversationStyle) {
      case 'questionnaire':
        return 'Ask clear, direct questions to gather information. Keep responses structured and focused.';
      case 'probing':
        return 'Ask thoughtful follow-up questions that encourage deeper reflection. Dig into emotions and motivations.';
      case 'conversational':
        return "Maintain a natural, friendly conversation flow. Respond like a caring friend who's genuinely interested.";
      default:
        return 'Maintain a balanced, supportive conversational tone.';
    }
  }

  private getLengthInstructions(personality: AIPersonality): string {
    switch (personality.responseLength) {
      case 'short':
        return 'Keep responses brief and to the point. Aim for 1-2 sentences.';
      case 'medium':
        return 'Provide thoughtful responses of moderate length. Aim for 2-3 sentences.';
      case 'long':
        return 'Provide detailed, comprehensive responses when appropriate. You can use 3-4 sentences if needed.';
      default:
        return "Adjust response length based on the context and user's needs.";
    }
  }

  private getSensitivityInstructions(personality: AIPersonality): string {
    const sensitivity = personality.emotionalSensitivity;

    if (sensitivity >= 8) {
      return 'Be highly attuned to emotional nuances. Respond with extra care and empathy to any signs of distress.';
    } else if (sensitivity >= 5) {
      return 'Be emotionally aware and respond with appropriate empathy and support.';
    } else {
      return 'Maintain a supportive but straightforward approach to emotional topics.';
    }
  }
}
