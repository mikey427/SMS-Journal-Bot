# SMS Journaling Bot

An AI-powered conversational journaling platform that proactively engages users through SMS to create consistent journaling habits.

## Features

- Daily SMS prompts at user-preferred times
- AI-powered conversational journaling
- Automatic journal entry generation
- Mobile-first admin interface
- Custom question builder
- Weekly email summaries
- Subscription management

## Tech Stack

### Backend

- Node.js with TypeScript
- Express.js web framework
- Twilio SMS API
- OpenAI API for conversations
- PostgreSQL database
- node-cron for scheduling

### Frontend

- React with TypeScript
- Vite build tool
- Mobile-first responsive design

## Getting Started

### Prerequisites

- Node.js (v18 or higher)
- PostgreSQL database
- Twilio account
- OpenAI API key

### Installation

1. Clone the repository
2. Install backend dependencies:

   ```bash
   npm install
   ```

3. Install frontend dependencies:

   ```bash
   cd frontend
   npm install
   ```

4. Copy environment variables:

   ```bash
   cp .env.example .env
   ```

5. Update `.env` with your configuration values

### Development

1. Start the backend server:

   ```bash
   npm run dev
   ```

2. Start the frontend development server:
   ```bash
   cd frontend
   npm run dev
   ```

### Testing

Run tests with:

```bash
npm test
```

### Building for Production

1. Build the backend:

   ```bash
   npm run build
   ```

2. Build the frontend:
   ```bash
   cd frontend
   npm run build
   ```

## Project Structure

```
├── src/
│   ├── api/           # API controllers and routes
│   ├── database/      # Database connection and migrations
│   ├── models/        # Data models
│   ├── services/      # Business logic services
│   ├── types/         # TypeScript type definitions
│   ├── utils/         # Utility functions
│   └── server.ts      # Main server file
├── frontend/
│   └── src/           # React frontend source
└── dist/              # Compiled backend code
```

## License

MIT
