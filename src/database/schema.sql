-- SMS Journaling Bot Database Schema

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Users table
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  phone_number VARCHAR(20) UNIQUE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  preferences JSONB DEFAULT '{}',
  ai_personality JSONB DEFAULT '{
    "conversationalDepth": 5,
    "responseLength": "medium",
    "followUpFrequency": 5,
    "emotionalSensitivity": 5,
    "conversationStyle": "conversational"
  }'
);

-- Subscriptions table
CREATE TABLE IF NOT EXISTS subscriptions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  status VARCHAR(20) DEFAULT 'trial' CHECK (status IN ('trial', 'active', 'cancelled', 'suspended')),
  plan_type VARCHAR(20) DEFAULT 'monthly',
  amount DECIMAL(10,2) DEFAULT 14.99,
  currency VARCHAR(3) DEFAULT 'USD',
  current_period_start TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  current_period_end TIMESTAMP WITH TIME ZONE DEFAULT NOW() + INTERVAL '1 month',
  trial_end TIMESTAMP WITH TIME ZONE DEFAULT NOW() + INTERVAL '3 days',
  cancelled_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Question categories table
CREATE TABLE IF NOT EXISTS question_categories (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(100) NOT NULL UNIQUE,
  description TEXT,
  is_default BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Questions table
CREATE TABLE IF NOT EXISTS questions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE, -- NULL for curated questions
  text TEXT NOT NULL,
  category VARCHAR(100) NOT NULL,
  frequency VARCHAR(20) DEFAULT 'daily' CHECK (frequency IN ('daily', 'weekly', 'monthly')),
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Conversations table
CREATE TABLE IF NOT EXISTS conversations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  start_time TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  end_time TIMESTAMP WITH TIME ZONE,
  status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'concluded', 'abandoned', 'paused')),
  generated_entry TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Messages table
CREATE TABLE IF NOT EXISTS messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  conversation_id UUID REFERENCES conversations(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  sender VARCHAR(10) NOT NULL CHECK (sender IN ('user', 'bot')),
  timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  message_type VARCHAR(20) DEFAULT 'response' CHECK (message_type IN ('prompt', 'response', 'followup')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Journal entries table
CREATE TABLE IF NOT EXISTS journal_entries (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  conversation_id UUID REFERENCES conversations(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  content TEXT NOT NULL,
  topics TEXT[] DEFAULT '{}',
  emotional_tone VARCHAR(50),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Weekly summaries table
CREATE TABLE IF NOT EXISTS weekly_summaries (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  week_start DATE NOT NULL,
  week_end DATE NOT NULL,
  themes TEXT[] DEFAULT '{}',
  insights TEXT[] DEFAULT '{}',
  reflection_questions TEXT[] DEFAULT '{}',
  entry_count INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Topics table for conversation memory
CREATE TABLE IF NOT EXISTS topics (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  category VARCHAR(100) DEFAULT 'general',
  importance INTEGER DEFAULT 1 CHECK (importance >= 1 AND importance <= 10),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Topic mentions table to track when topics are discussed
CREATE TABLE IF NOT EXISTS topic_mentions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  topic_id UUID REFERENCES topics(id) ON DELETE CASCADE,
  conversation_id UUID REFERENCES conversations(id) ON DELETE CASCADE,
  message_id UUID REFERENCES messages(id) ON DELETE CASCADE,
  context TEXT NOT NULL,
  sentiment VARCHAR(20) DEFAULT 'neutral' CHECK (sentiment IN ('positive', 'negative', 'neutral')),
  timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Emotional patterns table to track user emotions over time
CREATE TABLE IF NOT EXISTS emotional_patterns (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  conversation_id UUID REFERENCES conversations(id) ON DELETE CASCADE,
  emotion VARCHAR(50) NOT NULL,
  intensity INTEGER DEFAULT 5 CHECK (intensity >= 1 AND intensity <= 10),
  context TEXT,
  timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes for better performance
CREATE INDEX IF NOT EXISTS idx_users_phone_number ON users(phone_number);
CREATE INDEX IF NOT EXISTS idx_subscriptions_user_id ON subscriptions(user_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_status ON subscriptions(status);
CREATE INDEX IF NOT EXISTS idx_questions_user_id ON questions(user_id);
CREATE INDEX IF NOT EXISTS idx_questions_category ON questions(category);
CREATE INDEX IF NOT EXISTS idx_questions_frequency ON questions(frequency);
CREATE INDEX IF NOT EXISTS idx_conversations_user_id ON conversations(user_id);
CREATE INDEX IF NOT EXISTS idx_conversations_status ON conversations(status);
CREATE INDEX IF NOT EXISTS idx_conversations_start_time ON conversations(start_time);
CREATE INDEX IF NOT EXISTS idx_messages_conversation_id ON messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_messages_timestamp ON messages(timestamp);
CREATE INDEX IF NOT EXISTS idx_journal_entries_user_id ON journal_entries(user_id);
CREATE INDEX IF NOT EXISTS idx_journal_entries_date ON journal_entries(date);
CREATE INDEX IF NOT EXISTS idx_journal_entries_conversation_id ON journal_entries(conversation_id);
CREATE INDEX IF NOT EXISTS idx_weekly_summaries_user_id ON weekly_summaries(user_id);
CREATE INDEX IF NOT EXISTS idx_weekly_summaries_week_start ON weekly_summaries(week_start);
CREATE INDEX IF NOT EXISTS idx_topics_user_id ON topics(user_id);
CREATE INDEX IF NOT EXISTS idx_topics_name ON topics(name);
CREATE INDEX IF NOT EXISTS idx_topics_importance ON topics(importance);
CREATE INDEX IF NOT EXISTS idx_topic_mentions_topic_id ON topic_mentions(topic_id);
CREATE INDEX IF NOT EXISTS idx_topic_mentions_conversation_id ON topic_mentions(conversation_id);
CREATE INDEX IF NOT EXISTS idx_topic_mentions_timestamp ON topic_mentions(timestamp);
CREATE INDEX IF NOT EXISTS idx_emotional_patterns_user_id ON emotional_patterns(user_id);
CREATE INDEX IF NOT EXISTS idx_emotional_patterns_conversation_id ON emotional_patterns(conversation_id);
CREATE INDEX IF NOT EXISTS idx_emotional_patterns_timestamp ON emotional_patterns(timestamp);

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

-- Triggers to automatically update updated_at
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_subscriptions_updated_at BEFORE UPDATE ON subscriptions FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_questions_updated_at BEFORE UPDATE ON questions FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_conversations_updated_at BEFORE UPDATE ON conversations FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_journal_entries_updated_at BEFORE UPDATE ON journal_entries FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_topics_updated_at BEFORE UPDATE ON topics FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Insert default question categories
INSERT INTO question_categories (name, description, is_default) VALUES
  ('Personal Growth', 'Questions about self-improvement and personal development', true),
  ('Relationships', 'Questions about family, friends, and social connections', true),
  ('Work & Career', 'Questions about professional life and career goals', true),
  ('Health & Wellness', 'Questions about physical and mental health', true),
  ('Hobbies & Interests', 'Questions about personal interests and activities', true),
  ('Gratitude', 'Questions focused on appreciation and thankfulness', true),
  ('Goals & Dreams', 'Questions about aspirations and future plans', true),
  ('Daily Reflection', 'General questions about daily experiences', true)
ON CONFLICT (name) DO NOTHING;

-- Insert some curated questions
INSERT INTO questions (user_id, text, category, frequency, is_active) VALUES
  (NULL, 'What was the highlight of your day today?', 'Daily Reflection', 'daily', true),
  (NULL, 'What are you most grateful for right now?', 'Gratitude', 'daily', true),
  (NULL, 'How are you feeling emotionally today, and why?', 'Personal Growth', 'daily', true),
  (NULL, 'What challenge did you face today and how did you handle it?', 'Personal Growth', 'daily', true),
  (NULL, 'What made you smile or laugh today?', 'Daily Reflection', 'daily', true),
  (NULL, 'How did you take care of yourself today?', 'Health & Wellness', 'daily', true),
  (NULL, 'What progress did you make toward your goals this week?', 'Goals & Dreams', 'weekly', true),
  (NULL, 'How have your relationships evolved this week?', 'Relationships', 'weekly', true),
  (NULL, 'What new thing did you learn or discover this week?', 'Personal Growth', 'weekly', true),
  (NULL, 'What are you looking forward to next week?', 'Goals & Dreams', 'weekly', true)
ON CONFLICT DO NOTHING;