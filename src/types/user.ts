export interface User {
  id: string;
  phoneNumber: string;
  createdAt: Date;
  preferences: UserPreferences;
  subscription: Subscription;
  aiPersonality: AIPersonality;
}

export interface UserPreferences {
  timeZone: string;
  preferredTimeWindow: { start: string; end: string };
  questionCategories: string[];
  followUpEnabled: boolean;
  emailSummaryEnabled: boolean;
}

export interface Subscription {
  id: string;
  userId: string;
  status: "trial" | "active" | "cancelled" | "suspended";
  planType: "monthly";
  amount: number;
  currency: string;
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  trialEnd?: Date;
  cancelledAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface AIPersonality {
  conversationalDepth: number; // 1-10 scale
  responseLength: "short" | "medium" | "long";
  followUpFrequency: number; // 1-10 scale
  emotionalSensitivity: number; // 1-10 scale
  conversationStyle: "questionnaire" | "conversational" | "probing";
}
