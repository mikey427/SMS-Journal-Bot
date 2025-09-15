export interface Topic {
  id: string;
  name: string;
  mentions: TopicMention[];
  category: string;
  importance: number;
  userId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface TopicMention {
  id: string;
  topicId: string;
  conversationId: string;
  messageId: string;
  context: string;
  sentiment: 'positive' | 'negative' | 'neutral';
  timestamp: Date;
}

export interface EmotionalPattern {
  id: string;
  userId: string;
  emotion: string;
  intensity: number; // 1-10 scale
  context: string;
  conversationId: string;
  timestamp: Date;
}

export interface ConversationMemory {
  userId: string;
  conversations: import('./conversation').Conversation[];
  topics: Topic[];
  emotionalPatterns: EmotionalPattern[];
  lastUpdated: Date;
}

export interface MemoryContext {
  recentConversations: import('./conversation').Conversation[];
  relevantTopics: Topic[];
  emotionalHistory: EmotionalPattern[];
  conversationSummary: string;
}

export interface TopicAnalysis {
  extractedTopics: string[];
  sentiment: 'positive' | 'negative' | 'neutral';
  importance: number;
  category: string;
}
