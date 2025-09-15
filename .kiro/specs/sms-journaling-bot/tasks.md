# Implementation Plan

- [x] 1. Set up project structure and core dependencies
  - Initialize Node.js project with TypeScript configuration
  - Install Express, Twilio SDK, OpenAI SDK, PostgreSQL client, and React dependencies
  - Configure ESLint, Prettier, and Jest for code quality and testing
  - Set up basic folder structure for backend services and React frontend
  - _Requirements: All requirements depend on proper project setup_

- [x] 2. Implement database schema and models
  - Create PostgreSQL database schema for users, conversations, messages, and questions tables
  - Write TypeScript interfaces for User, Conversation, Message, and Question models
  - Implement database connection utilities with connection pooling
  - Create basic CRUD operations for each model
  - _Requirements: 1.1, 3.1, 5.1, 6.2_

- [x] 3. Build SMS service integration with Twilio
  - Implement TwilioService class for sending and receiving SMS messages
  - Create webhook endpoint to handle incoming SMS messages from Twilio
  - Add webhook signature validation for security
  - Write unit tests for SMS service functionality
  - _Requirements: 2.1, 4.1, 4.2_

- [x] 4. Create OpenAI conversation engine
  - Implement OpenAIService wrapper for responses API
  - Build ConversationManager to orchestrate conversation flow
  - Create PromptGenerator for contextual prompt creation
  - Implement PersonalityController to apply user AI personality settings
  - Write tests for conversation generation with different personality settings
  - _Requirements: 3.1, 3.2, 4.1, 4.3, 6.6, 6.7_

- [x] 5. Implement user management and preferences system
  - Create User model with preferences and AI personality settings
  - Build UserController for profile management API endpoints
  - Implement user registration and phone number verification flow
  - Add preference management for time windows, categories, and AI settings
  - _Requirements: 1.1, 1.2, 1.3, 1.5, 6.6, 6.7_

- [x] 6. Build conversation memory and context system
  - Implement ConversationMemory service for storing conversation history
  - Create TopicTracker to identify and track recurring conversation topics
  - Build ContextBuilder to prepare conversation context for OpenAI API
  - Add functionality to reference previous conversations in new prompts
  - Write tests for memory retrieval and context building
  - _Requirements: 3.1, 3.2, 3.3, 3.4_

- [x] 7. Create scheduling service for daily prompts
  - Implement CronScheduler using node-cron for scheduled tasks
  - Build PromptScheduler to manage individual user prompt timing
  - Add TimeZoneManager for handling user time zones
  - Create logic to check and send daily prompts within user time windows
  - Implement optional follow-up message scheduling
  - _Requirements: 2.1, 2.2, 2.3, 2.5, 8.6_

- [x] 8. Implement conversation flow management
  - Build MessageHandler to process incoming SMS and generate AI responses
  - Create conversation state management (active, concluded, paused)
  - Implement natural conversation ending detection
  - Add logic for probing questions based on user response length
  - Handle conversation length limits and graceful conclusion
  - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5_

- [ ] 9. Build journal entry generation system
  - Implement JournalProcessor to convert SMS conversations into formatted entries
  - Create EntryFormatter for clean, readable journal entry formatting
  - Add topic identification and tagging for journal entries
  - Build emotional tone analysis for journal insights
  - Write tests for journal generation from various conversation types
  - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5_

- [ ] 10. Create custom question builder functionality
  - Implement Question model with category tagging and frequency settings
  - Build QuestionController API for creating and managing custom questions
  - Add logic to mix curated and custom questions based on user preferences
  - Create question templates and examples for different journaling styles
  - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5_

- [ ] 11. Build weekly summary generation and email system
  - Implement WeeklySummaryGenerator to compile weekly journal summaries
  - Create email template system for formatted weekly summaries
  - Add theme identification and progress tracking in summaries
  - Build reflection question generation based on weekly patterns
  - Implement email delivery system with opt-out functionality
  - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5_

- [ ] 12. Implement subscription and payment management
  - Create Subscription model and payment processing logic
  - Build trial period management (3-day free trial)
  - Implement subscription status checking and service suspension
  - Add payment method management and billing cycle handling
  - Create subscription cancellation and data export functionality
  - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5_

- [ ] 13. Build React frontend admin panel
  - Set up React project with TypeScript and mobile-first responsive design
  - Create user onboarding flow components for time preferences and categories
  - Build AI personality settings page with sliders for conversational depth, response length, and style
  - Implement custom question builder interface with category management
  - Add settings pages for notification preferences and follow-up toggles
  - _Requirements: 1.5, 6.1, 6.6, 6.7, 8.6, 9.1, 9.2, 9.3, 9.4, 9.5_

- [ ] 14. Create API endpoints for React frontend
  - Build RESTful API endpoints for user preferences and AI personality settings
  - Implement question management API (CRUD operations for custom questions)
  - Create conversation history and journal entry retrieval endpoints
  - Add subscription management API endpoints
  - Write API documentation and implement proper error handling
  - _Requirements: 1.5, 6.1, 6.6, 6.7, 8.3_

- [ ] 15. Implement main conversation orchestration
  - Create main conversation loop that handles SMS reception, AI processing, and response sending
  - Integrate all services (SMS, OpenAI, Memory, Scheduling) into cohesive conversation flow
  - Add error handling for API failures and graceful degradation
  - Implement conversation logging and debugging capabilities
  - _Requirements: 2.1, 3.1, 4.1, 4.2, 4.3_

- [ ] 16. Add comprehensive testing and validation
  - Write integration tests for complete SMS conversation flows
  - Create end-to-end tests for user onboarding and preference setting
  - Test AI personality variations and conversation quality
  - Validate mobile interface responsiveness and usability
  - Test scheduling accuracy across different time zones
  - _Requirements: All requirements need testing validation_

- [ ] 17. Set up deployment and environment configuration
  - Configure environment variables for Twilio, OpenAI, and database credentials
  - Set up production database with proper indexing and constraints
  - Configure webhook URLs for Twilio SMS integration
  - Deploy backend API and React frontend to hosting platform
  - Set up monitoring and logging for production environment
  - _Requirements: 2.1, 3.1, deployment needs for all features_
