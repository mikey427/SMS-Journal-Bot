export interface Question {
  id: string;
  userId?: string; // null for curated questions
  text: string;
  category: string;
  frequency: "daily" | "weekly" | "monthly";
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface QuestionCategory {
  id: string;
  name: string;
  description: string;
  isDefault: boolean;
  createdAt: Date;
}
