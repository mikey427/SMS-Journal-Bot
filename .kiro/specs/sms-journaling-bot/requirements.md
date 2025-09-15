# Requirements Document

## Introduction

The SMS Journaling Bot is an AI-powered conversational journaling platform that proactively engages users through SMS to create consistent journaling habits. The system initiates daily conversations at user-preferred times, remembers previous interactions, and automatically generates formatted journal entries from natural conversations. This addresses the common problems of journaling inconsistency, blank page syndrome, and lack of engaging prompts.

## Requirements

### Requirement 1: User Onboarding and Profile Management

**User Story:** As a new user, I want to set up my journaling preferences during onboarding, so that I receive personalized prompts at my preferred time.

#### Acceptance Criteria

1. WHEN a user signs up THEN the system SHALL collect their phone number and verify it via SMS
2. WHEN a user completes phone verification THEN the system SHALL prompt them to set their preferred daily messaging time window
3. WHEN a user sets their time preference THEN the system SHALL allow them to select initial question categories from a predefined list
4. WHEN a user completes onboarding THEN the system SHALL store their profile and schedule their first daily prompt
5. IF a user wants to modify their preferences THEN the system SHALL provide a mobile-first admin panel to update time windows, question categories, and AI personality settings

### Requirement 2: Daily SMS Conversation Initiation

**User Story:** As a user, I want to receive proactive SMS prompts each day at my preferred time, so that I maintain consistent journaling without having to remember.

#### Acceptance Criteria

1. WHEN the scheduled time arrives THEN the system SHALL send an SMS prompt to the user within their specified time window
2. WHEN sending a prompt THEN the system SHALL select from curated prompts or user-customized questions based on their preferences
3. WHEN a user hasn't responded within 2 hours AND follow-up is enabled THEN the system SHALL send one gentle follow-up message
4. IF a user responds "STOP" or "PAUSE" THEN the system SHALL temporarily disable prompts and provide reactivation instructions
5. WHEN a user is traveling across time zones THEN the system SHALL adjust prompt timing based on their current location if provided

### Requirement 3: Conversational AI Memory and Context

**User Story:** As a user, I want the bot to remember our previous conversations and follow up on topics I've mentioned, so that journaling feels like talking to a thoughtful friend.

#### Acceptance Criteria

1. WHEN a user mentions specific events, goals, or concerns THEN the system SHALL store these topics with timestamps in their conversation history
2. WHEN generating new prompts THEN the system SHALL reference relevant previous conversations (e.g., "How did that presentation go?")
3. WHEN a user discusses ongoing situations THEN the system SHALL track progress and ask follow-up questions in future conversations
4. WHEN analyzing conversation history THEN the system SHALL identify recurring themes and adjust future prompts accordingly
5. IF a conversation references sensitive topics THEN the system SHALL handle them with appropriate care and suggest professional resources when needed

### Requirement 4: Natural Conversation Flow Management

**User Story:** As a user, I want to have natural back-and-forth conversations via SMS, so that journaling feels effortless and engaging rather than like filling out a form.

#### Acceptance Criteria

1. WHEN a user responds to a prompt THEN the system SHALL generate contextually appropriate follow-up questions to deepen the conversation
2. WHEN a conversation reaches natural completion THEN the system SHALL recognize conversation end signals and gracefully conclude
3. WHEN a user provides short responses THEN the system SHALL ask gentle probing questions to encourage elaboration
4. WHEN a user seems distressed or mentions mental health concerns THEN the system SHALL respond empathetically and provide appropriate resources
5. IF a conversation becomes too long THEN the system SHALL summarize key points and suggest continuing tomorrow

### Requirement 5: Automated Journal Entry Generation

**User Story:** As a user, I want my SMS conversations to be automatically converted into clean, readable journal entries, so that I have a permanent record without additional effort.

#### Acceptance Criteria

1. WHEN a daily conversation concludes THEN the system SHALL process the SMS exchange and generate a formatted journal entry
2. WHEN generating entries THEN the system SHALL maintain the user's authentic voice while improving clarity and structure
3. WHEN creating journal entries THEN the system SHALL include the date, key topics discussed, and emotional insights
4. WHEN processing conversations THEN the system SHALL identify and tag recurring themes for future reference
5. IF a conversation contains private or sensitive information THEN the system SHALL handle it appropriately in the journal entry

### Requirement 6: Question Builder and AI Personality Customization

**User Story:** As a user, I want to create custom journaling prompts and control how the AI interacts with me, so that I can tailor the experience to my preferred journaling style.

#### Acceptance Criteria

1. WHEN a user accesses the mobile admin panel THEN the system SHALL display a question builder interface optimized for mobile devices
2. WHEN creating custom questions THEN the system SHALL allow users to assign category tags for organization
3. WHEN managing questions THEN the system SHALL let users set frequency preferences (daily, weekly, monthly)
4. WHEN users create questions THEN the system SHALL provide templates and examples for different journaling styles
5. IF a user has both custom and curated questions THEN the system SHALL intelligently mix them based on user preferences
6. WHEN a user accesses AI settings THEN the system SHALL provide a slider to control conversational depth (questionnaire mode vs. probing conversation mode)
7. WHEN customizing AI behavior THEN the system SHALL offer sliders for response length, follow-up frequency, emotional sensitivity, and conversation style
8. WHEN AI personality settings change THEN the system SHALL immediately apply the new behavior to future conversations

### Requirement 7: Weekly Journal Summary and Delivery

**User Story:** As a user, I want to receive weekly email summaries of my journal entries, so that I can reflect on my progress and patterns over time.

#### Acceptance Criteria

1. WHEN a week completes THEN the system SHALL compile all journal entries into a formatted weekly summary
2. WHEN generating summaries THEN the system SHALL identify key themes, emotional patterns, and progress on mentioned goals
3. WHEN sending weekly emails THEN the system SHALL include reflection questions based on the week's entries
4. WHEN creating summaries THEN the system SHALL maintain user privacy and allow opt-out of email delivery
5. IF a user missed several days THEN the system SHALL acknowledge gaps without judgment and encourage re-engagement

### Requirement 8: Subscription and Payment Management

**User Story:** As a user, I want to manage my subscription easily, so that I can control my billing and access to premium features.

#### Acceptance Criteria

1. WHEN a user signs up THEN the system SHALL provide a 3-day free trial before requiring payment
2. WHEN the trial ends THEN the system SHALL prompt for payment information and process the $14.99 monthly subscription
3. WHEN managing subscriptions THEN the system SHALL allow users to update payment methods and cancel subscriptions
4. IF a payment fails THEN the system SHALL notify the user and provide a grace period before suspending service
5. WHEN a subscription is cancelled THEN the system SHALL continue service until the end of the billing period and export user data
6. WHEN managing notification settings THEN the system SHALL allow users to enable/disable follow-up messages via a toggle setting

### Requirement 9: Mobile-First User Interface

**User Story:** As a user, I want the admin panel and settings to work seamlessly on my mobile device, so that I can easily manage my journaling preferences on the go.

#### Acceptance Criteria

1. WHEN accessing the admin panel THEN the system SHALL display a responsive interface optimized for mobile screens
2. WHEN using touch interactions THEN the system SHALL provide appropriately sized buttons and touch targets
3. WHEN viewing settings THEN the system SHALL organize controls in mobile-friendly layouts with clear visual hierarchy
4. WHEN using sliders and controls THEN the system SHALL ensure they work smoothly with touch gestures
5. IF accessed on desktop THEN the system SHALL still function but maintain the mobile-first design approach
