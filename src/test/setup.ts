// Jest test setup
import dotenv from 'dotenv';

// Load test environment variables
dotenv.config({ path: '.env.test' });

// Global test setup
beforeAll(() => {
  // Setup test database or mock services
});

afterAll(() => {
  // Cleanup after tests
});

// Mock external services for testing (only when not already mocked in individual tests)
// Note: Individual test files should mock their own dependencies

jest.mock('openai', () => ({
  __esModule: true,
  default: jest.fn(() => ({
    chat: {
      completions: {
        create: jest.fn(),
      },
    },
  })),
}));
