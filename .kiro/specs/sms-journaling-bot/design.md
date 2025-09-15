# Design Document

## Overview

The SMS Journaling Bot is a conversational AI system built with Node.js and TypeScript that facilitates daily journaling through SMS conversations. The system uses Express.js as the web framework, integrates with Twilio for SMS messaging, and leverages OpenAI's API for intelligent conversation management. The architecture supports scheduled messaging, conversation memory, and automated journal entry generation while providing a mobile-first admin interface for user customization.

## Architecture

### High-Level System Architecture

```
User Phone ←→ Twilio SMS API ←→ Express Server ←→ OpenAI API
                                      ↓
                               PostgreSQL Database
                                      ↑
                              React Admin Panel (Mobile-First)
```

### Core Components

1. **SMS Gateway Service**: Handles Twilio integration for sending/receiving messages
2. **Conversation Engine**: Manages AI interactions using OpenAI API
3. **Scheduler Service**: Manages daily prompt timing using node-cron
4. **Memory Service**: Stores and retrieves conversation context
5. **Journal Generator**: Converts conversations to formatted entries
6. **Admin API**: Serves the mobile-first React interface
7. **User Management**: Handles subscriptions and preferences

## Components and Interfaces

### 1. SMS Gateway Service (`/src/services/sms`)

**Purpose**: Interface with Twilio API for SMS operations

**Key Classes**:

- `TwilioService`: Main SMS service wrapper
- `MessageHandler`: Processes incoming/outgoing messages
- `WebhookController`: Handles Twilio webhook endpoints

**Interfaces**:

```typescript
interface SMSMessage {
  id: string;
  from: string;
  to: string;
  body: string;
  timestamp: Date;
  direction: "inbound" | "outbound";
}

interface SMSService {
  sendMessage(to: string, body: string): Promise<SMSMessage>;
  receiveMessage(webhookData: any): Promise<SMSMessage>;
  validateWebhook(signature: string, body: string): boolean;
}
```

### 2. Conversation Engine (`/src/services/conversation`)

**Purpose**: Manages AI-powered conversations using OpenAI API

**Key Classes**:

- `ConversationManager`: Orchestrates conversation flow
- `OpenAIService`: Wrapper for OpenAI API calls
- `PromptGenerator`: Creates contextual prompts
- `PersonalityController`: Applies user personality settings

**Interfaces**:

```typescript
interface ConversationContext {
  userId: string;
  conversationHistory: Message[];
  userPreferences: UserPreferences;
  currentTopic?: string;
  conversationState: "active" | "concluded" | "paused";
}

interface AIPersonality {
  conversationalDepth: number; // 1-10 scale
  responseLength: "short" | "medium" | "long";
  followUpFrequency: number; // 1-10 scale
  emotionalSensitivity: number; // 1-10 scale
  conversationStyle: "questionnaire" | "conversational" | "probing";
}
```

### 3. Scheduler Service (`/src/services/scheduler`)

**Purpose**: Manages daily prompt scheduling and timing

**Key Classes**:

- `CronScheduler`: Handles scheduled tasks using node-cron
- `TimeZoneManager`: Manages user time zones
- `PromptScheduler`: Schedules individual user prompts

**Interfaces**:

```typescript
interface ScheduledPrompt {
  userId: string;
  scheduledTime: Date;
  timeZone: string;
  promptType: "daily" | "followup" | "custom";
  status: "pending" | "sent" | "cancelled";
}

interface UserSchedule {
  userId: string;
  preferredTimeWindow: { start: string; end: string };
  timeZone: string;
  followUpEnabled: boolean;
  followUpDelay: number; // minutes
}
```

### 4. Memory Service (`/src/services/memory`)

**Purpose**: Stores and retrieves conversation context and history

**Key Classes**:

- `ConversationMemory`: Manages conversation storage
- `TopicTracker`: Identifies and tracks recurring topics
- `ContextBuilder`: Builds conversation context for AI

**Interfaces**:

```typescript
interface ConversationMemory {
  userId: string;
  conversations: Conversation[];
  topics: Topic[];
  emotionalPatterns: EmotionalPattern[];
  lastUpdated: Date;
}

interface Topic {
  id: string;
  name: string;
  mentions: TopicMention[];
  category: string;
  importance: number;
}
```

### 5. Journal Generator (`/src/services/journal`)

**Purpose**: Converts SMS conversations into formatted journal entries

**Key Classes**:

- `JournalProcessor`: Main journal generation logic
- `EntryFormatter`: Formats journal entries
- `WeeklySummaryGenerator`: Creates weekly summaries

**Interfaces**:

```typescript
interface JournalEntry {
  id: string;
  userId: string;
  date: Date;
  content: string;
  topics: string[];
  emotionalTone: string;
  conversationId: string;
}

interface WeeklySummary {
  userId: string;
  weekStart: Date;
  weekEnd: Date;
  entries: JournalEntry[];
  themes: string[];
  insights: string[];
  reflectionQuestions: string[];
}
```

### 6. Admin API (`/src/api`)

**Purpose**: Serves mobile-first React interface for user management

**Key Controllers**:

- `UserController`: User profile and preferences
- `QuestionController`: Custom question management
- `SettingsController`: AI personality and notification settings
- `JournalController`: Journal entry and summary access

**Mobile-First Design Considerations**:

- Touch-optimized slider components
- Responsive grid layouts
- Swipe gestures for navigation
- Optimized for thumb navigation
- Progressive web app capabilities

## Data Models

### User Model

```typescript
interface User {
  id: string;
  phoneNumber: string;
  createdAt: Date;
  preferences: UserPreferences;
  subscription: Subscription;
  aiPersonality: AIPersonality;
}

interface UserPreferences {
  timeZone: string;
  preferredTimeWindow: { start: string; end: string };
  questionCategories: string[];
  followUpEnabled: boolean;
  emailSummaryEnabled: boolean;
}
```

### Conversation Model

```typescript
interface Conversation {
  id: string;
  userId: string;
  startTime: Date;
  endTime?: Date;
  messages: Message[];
  status: "active" | "concluded" | "abandoned";
  generatedEntry?: string;
}

interface Message {
  id: string;
  conversationId: string;
  content: string;
  sender: "user" | "bot";
  timestamp: Date;
  messageType: "prompt" | "response" | "followup";
}
```

### Question Model

```typescript
interface Question {
  id: string;
  userId?: string; // null for curated questions
  text: string;
  category: string;
  frequency: "daily" | "weekly" | "monthly";
  isActive: boolean;
  createdAt: Date;
}
```

## Error Handling

### SMS Delivery Failures

- Implement retry logic with exponential backoff
- Log failed deliveries for manual review
- Provide user notification of delivery issues
- Fallback to email notification if SMS fails repeatedly

### OpenAI API Errors

- Implement circuit breaker pattern for API failures
- Cache recent responses for fallback scenarios
- Provide graceful degradation with pre-written prompts
- Log API errors for monitoring and debugging

### Database Connection Issues

- Implement connection pooling with retry logic
- Cache critical user preferences in memory
- Provide read-only mode during database maintenance
- Queue operations during temporary outages

### Webhook Validation

- Validate all Twilio webhook signatures
- Implement rate limiting on webhook endpoints
- Log and alert on suspicious webhook activity
- Provide manual message processing for webhook failures

## Testing Strategy

### Unit Testing

- Test individual service methods with mocked dependencies
- Test data model validation and transformation
- Test utility functions and helper methods
- Achieve 80%+ code coverage on core business logic

### Integration Testing

- Test Twilio SMS sending and receiving workflows
- Test OpenAI API integration with various prompt types
- Test database operations and data persistence
- Test scheduler service with different time zones

### End-to-End Testing

- Simulate complete user conversation flows
- Test onboarding and preference setting workflows
- Test journal generation and weekly summary creation
- Test mobile admin interface on various devices

### Manual Testing

- Test SMS conversations on real devices
- Validate AI response quality and appropriateness
- Test mobile interface usability and responsiveness
- Verify scheduling accuracy across time zones

## Technology Stack Implementation Details

### Node.js + TypeScript + Express Setup

```typescript
// Server configuration
const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Twilio webhook middleware
app.use("/webhooks/twilio", twilioWebhookValidator);

// API routes
app.use("/api/users", userRoutes);
app.use("/api/conversations", conversationRoutes);
app.use("/api/questions", questionRoutes);
app.use("/api/settings", settingsRoutes);
```

### OpenAI Integration

```typescript
// OpenAI service configuration
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// Conversation generation
async generateResponse(context: ConversationContext): Promise<string> {
  const completion = await openai.chat.completions.create({
    model: "gpt-4",
    messages: buildMessageHistory(context),
    temperature: context.userPreferences.aiPersonality.conversationalDepth / 10,
    max_tokens: getMaxTokens(context.userPreferences.aiPersonality.responseLength)
  });

  return completion.choices[0].message.content;
}
```

### Twilio SMS Integration

```typescript
// Twilio client setup
const twilio = require('twilio')(
  process.env.TWILIO_ACCOUNT_SID,
  process.env.TWILIO_AUTH_TOKEN
);

// Send SMS message
async sendSMS(to: string, body: string): Promise<SMSMessage> {
  const message = await twilio.messages.create({
    body: body,
    from: process.env.TWILIO_PHONE_NUMBER,
    to: to
  });

  return {
    id: message.sid,
    from: message.from,
    to: message.to,
    body: message.body,
    timestamp: new Date(message.dateCreated),
    direction: 'outbound'
  };
}
```

### Database Schema (PostgreSQL)

```sql
-- Users table
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone_number VARCHAR(20) UNIQUE NOT NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  preferences JSONB,
  ai_personality JSONB,
  subscription_status VARCHAR(20) DEFAULT 'trial'
);

-- Conversations table
CREATE TABLE conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id),
  start_time TIMESTAMP DEFAULT NOW(),
  end_time TIMESTAMP,
  status VARCHAR(20) DEFAULT 'active',
  generated_entry TEXT
);

-- Messages table
CREATE TABLE messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID REFERENCES conversations(id),
  content TEXT NOT NULL,
  sender VARCHAR(10) NOT NULL,
  timestamp TIMESTAMP DEFAULT NOW(),
  message_type VARCHAR(20)
);
```

### Scheduling with node-cron

```typescript
import * as cron from "node-cron";

// Daily prompt scheduler
cron.schedule("*/15 * * * *", async () => {
  const pendingPrompts = await getScheduledPrompts();

  for (const prompt of pendingPrompts) {
    if (isTimeToSend(prompt)) {
      await sendDailyPrompt(prompt.userId);
    }
  }
});
```
