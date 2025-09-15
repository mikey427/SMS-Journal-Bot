import request from 'supertest';
import express from 'express';
import { userRoutes } from '../routes';

// Create a test app
const app = express();
app.use(express.json());
app.use('/api/users', userRoutes);

// Mock the dependencies
jest.mock('../../models/user.model');
jest.mock('../../models/subscription.model');
jest.mock('../../services/sms/TwilioService');

describe('User Routes', () => {
  describe('POST /api/users/register', () => {
    it('should reject registration without phone number', async () => {
      const response = await request(app)
        .post('/api/users/register')
        .send({})
        .expect(400);

      expect(response.body).toHaveProperty('error', 'Phone number is required');
    });

    it('should reject registration with invalid phone number format', async () => {
      const response = await request(app)
        .post('/api/users/register')
        .send({ phoneNumber: '1234567890' }) // Missing +
        .expect(400);

      expect(response.body).toHaveProperty(
        'error',
        'Invalid phone number format. Please use E.164 format (e.g., +1234567890)'
      );
    });
  });

  describe('POST /api/users/verify', () => {
    it('should reject verification without phone number', async () => {
      const response = await request(app)
        .post('/api/users/verify')
        .send({ verificationCode: '123456' })
        .expect(400);

      expect(response.body).toHaveProperty('error', 'Phone number is required');
    });

    it('should reject verification with invalid phone number format', async () => {
      const response = await request(app)
        .post('/api/users/verify')
        .send({ phoneNumber: '1234567890', verificationCode: '123456' })
        .expect(400);

      expect(response.body).toHaveProperty(
        'error',
        'Invalid phone number format. Please use E.164 format (e.g., +1234567890)'
      );
    });
  });

  describe('GET /api/users/:userId', () => {
    it('should reject invalid user ID format', async () => {
      const response = await request(app)
        .get('/api/users/invalid-id')
        .expect(400);

      expect(response.body).toHaveProperty('error', 'Invalid user ID format');
    });
  });

  describe('PUT /api/users/:userId/preferences', () => {
    it('should reject invalid user ID format', async () => {
      const response = await request(app)
        .put('/api/users/invalid-id/preferences')
        .send({ timeZone: 'America/New_York' })
        .expect(400);

      expect(response.body).toHaveProperty('error', 'Invalid user ID format');
    });
  });

  describe('PUT /api/users/:userId/ai-personality', () => {
    it('should reject invalid user ID format', async () => {
      const response = await request(app)
        .put('/api/users/invalid-id/ai-personality')
        .send({ conversationalDepth: 5 })
        .expect(400);

      expect(response.body).toHaveProperty('error', 'Invalid user ID format');
    });
  });

  describe('GET /api/users/question-categories', () => {
    it('should return question categories', async () => {
      const response = await request(app)
        .get('/api/users/question-categories')
        .expect(200);

      expect(response.body).toHaveProperty('categories');
      expect(Array.isArray(response.body.categories)).toBe(true);
    });
  });
});
