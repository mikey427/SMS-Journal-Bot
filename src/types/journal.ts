export interface JournalEntry {
  id: string;
  userId: string;
  date: Date;
  content: string;
  topics: string[];
  emotionalTone: string;
  conversationId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface WeeklySummary {
  id: string;
  userId: string;
  weekStart: Date;
  weekEnd: Date;
  themes: string[];
  insights: string[];
  reflectionQuestions: string[];
  entryCount: number;
  createdAt: Date;
}
