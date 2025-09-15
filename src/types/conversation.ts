export interface Conversation {
  id: string;
  userId: string;
  startTime: Date;
  endTime?: Date;
  status: 'active' | 'concluded' | 'abandoned' | 'paused';
  generatedEntry?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Message {
  id: string;
  conversationId: string;
  content: string;
  sender: 'user' | 'bot';
  timestamp: Date;
  messageType: 'prompt' | 'response' | 'followup';
  createdAt: Date;
}

export interface ConversationContext {
  userId: string;
  conversationHistory: Message[];
  userPreferences: import('./user').UserPreferences & {
    aiPersonality: import('./user').AIPersonality;
  };
  currentTopic?: string;
  conversationState: 'active' | 'concluded' | 'paused';
  memoryContext?: import('./memory').MemoryContext;
}
