import request from 'supertest';
import app from '../../server';
import DatabaseConnection from '../../database/connection';

describe('User Management Integration Tests', () => {
  let db: DatabaseConnection;

  beforeAll(async () => {
    db = DatabaseConnection.getInstance();
    await db.connect();
  });

  afterAll(async () => {
    await db.disconnect();
  });

  beforeEach(async () => {
    // Clean up test data
    await db.query(
      "DELETE FROM subscriptions WHERE user_id IN (SELECT id FROM users WHERE phone_number LIKE '+1555%')"
    );
    await db.query("DELETE FROM users WHERE phone_number LIKE '+1555%'");
  });

  describe('User Registration Flow', () => {
    it('should register a new user successfully', async () => {
      const phoneNumber = '+15551234567';

      const response = await request(app)
        .post('/api/users/register')
        .send({ phoneNumber })
        .expect(201);

      expect(response.body).toHaveProperty(
        'message',
        'User registered successfully. Verification SMS sent.'
      );
      expect(response.body).toHaveProperty('userId');

      // Verify user was created in database
      const userResult = await db.query(
        'SELECT * FROM users WHERE phone_number = $1',
        [phoneNumber]
      );
      expect(userResult.rows).toHaveLength(1);

      const user = userResult.rows[0];
      expect(user.phone_number).toBe(phoneNumber);
      expect(user.preferences).toBeDefined();
      expect(user.ai_personality).toBeDefined();

      // Verify subscription was created
      const subscriptionResult = await db.query(
        'SELECT * FROM subscriptions WHERE user_id = $1',
        [user.id]
      );
      expect(subscriptionResult.rows).toHaveLength(1);

      const subscription = subscriptionResult.rows[0];
      expect(subscription.status).toBe('trial');
      expect(subscription.plan_type).toBe('monthly');
    });

    it('should reject registration with invalid phone number', async () => {
      const response = await request(app)
        .post('/api/users/register')
        .send({ phoneNumber: '1234567890' }) // Missing +
        .expect(400);

      expect(response.body).toHaveProperty(
        'error',
        'Invalid phone number format. Please use E.164 format (e.g., +1234567890)'
      );
    });

    it('should reject duplicate registration', async () => {
      const phoneNumber = '+15551234568';

      // First registration
      await request(app)
        .post('/api/users/register')
        .send({ phoneNumber })
        .expect(201);

      // Second registration should fail
      const response = await request(app)
        .post('/api/users/register')
        .send({ phoneNumber })
        .expect(409);

      expect(response.body).toHaveProperty(
        'error',
        'User already exists with this phone number'
      );
    });
  });

  describe('Phone Number Verification', () => {
    let userId: string;
    const phoneNumber = '+15551234569';

    beforeEach(async () => {
      const response = await request(app)
        .post('/api/users/register')
        .send({ phoneNumber });
      userId = response.body.userId;
    });

    it('should verify phone number with valid code', async () => {
      const response = await request(app)
        .post('/api/users/verify')
        .send({ phoneNumber, verificationCode: '123456' })
        .expect(200);

      expect(response.body).toHaveProperty(
        'message',
        'Phone number verified successfully'
      );
      expect(response.body.user).toHaveProperty('id', userId);
      expect(response.body.user).toHaveProperty('phoneNumber', phoneNumber);
    });

    it('should reject invalid verification code', async () => {
      const response = await request(app)
        .post('/api/users/verify')
        .send({ phoneNumber, verificationCode: 'invalid' })
        .expect(400);

      expect(response.body).toHaveProperty(
        'error',
        'Invalid verification code'
      );
    });
  });

  describe('User Profile Management', () => {
    let userId: string;
    const phoneNumber = '+15551234570';

    beforeEach(async () => {
      const response = await request(app)
        .post('/api/users/register')
        .send({ phoneNumber });
      userId = response.body.userId;
    });

    it('should get user profile successfully', async () => {
      const response = await request(app)
        .get(`/api/users/${userId}`)
        .expect(200);

      expect(response.body.user).toHaveProperty('id', userId);
      expect(response.body.user).toHaveProperty('phoneNumber', phoneNumber);
      expect(response.body.user).toHaveProperty('preferences');
      expect(response.body.user).toHaveProperty('aiPersonality');
      expect(response.body.user).toHaveProperty('subscription');
    });

    it('should return 404 for non-existent user', async () => {
      const fakeUserId = '123e4567-e89b-12d3-a456-426614174000';

      const response = await request(app)
        .get(`/api/users/${fakeUserId}`)
        .expect(404);

      expect(response.body).toHaveProperty('error', 'User not found');
    });

    it('should reject invalid user ID format', async () => {
      const response = await request(app)
        .get('/api/users/invalid-id')
        .expect(400);

      expect(response.body).toHaveProperty('error', 'Invalid user ID format');
    });
  });

  describe('Preferences Management', () => {
    let userId: string;
    const phoneNumber = '+15551234571';

    beforeEach(async () => {
      const response = await request(app)
        .post('/api/users/register')
        .send({ phoneNumber });
      userId = response.body.userId;
    });

    it('should update user preferences successfully', async () => {
      const newPreferences = {
        timeZone: 'America/Los_Angeles',
        preferredTimeWindow: { start: '10:00', end: '22:00' },
        followUpEnabled: false,
        questionCategories: ['Personal Growth', 'Health & Wellness'],
      };

      const response = await request(app)
        .put(`/api/users/${userId}/preferences`)
        .send(newPreferences)
        .expect(200);

      expect(response.body).toHaveProperty(
        'message',
        'Preferences updated successfully'
      );
      expect(response.body.preferences).toMatchObject(newPreferences);

      // Verify in database
      const userResult = await db.query(
        'SELECT preferences FROM users WHERE id = $1',
        [userId]
      );
      const dbPreferences = userResult.rows[0].preferences;
      expect(dbPreferences.timeZone).toBe('America/Los_Angeles');
      expect(dbPreferences.followUpEnabled).toBe(false);
    });

    it('should reject invalid time format', async () => {
      const invalidPreferences = {
        preferredTimeWindow: { start: '25:00', end: '22:00' }, // Invalid hour
      };

      const response = await request(app)
        .put(`/api/users/${userId}/preferences`)
        .send(invalidPreferences)
        .expect(400);

      expect(response.body).toHaveProperty(
        'error',
        'Time must be in HH:MM format'
      );
    });
  });

  describe('AI Personality Management', () => {
    let userId: string;
    const phoneNumber = '+15551234572';

    beforeEach(async () => {
      const response = await request(app)
        .post('/api/users/register')
        .send({ phoneNumber });
      userId = response.body.userId;
    });

    it('should update AI personality successfully', async () => {
      const newPersonality = {
        conversationalDepth: 8,
        responseLength: 'long',
        followUpFrequency: 3,
        emotionalSensitivity: 7,
        conversationStyle: 'probing',
      };

      const response = await request(app)
        .put(`/api/users/${userId}/ai-personality`)
        .send(newPersonality)
        .expect(200);

      expect(response.body).toHaveProperty(
        'message',
        'AI personality updated successfully'
      );
      expect(response.body.aiPersonality).toMatchObject(newPersonality);

      // Verify in database
      const userResult = await db.query(
        'SELECT ai_personality FROM users WHERE id = $1',
        [userId]
      );
      const dbPersonality = userResult.rows[0].ai_personality;
      expect(dbPersonality.conversationalDepth).toBe(8);
      expect(dbPersonality.conversationStyle).toBe('probing');
    });

    it('should reject invalid conversational depth', async () => {
      const invalidPersonality = {
        conversationalDepth: 15, // Out of range
      };

      const response = await request(app)
        .put(`/api/users/${userId}/ai-personality`)
        .send(invalidPersonality)
        .expect(400);

      expect(response.body).toHaveProperty(
        'error',
        'Conversational depth must be a number between 1 and 10'
      );
    });

    it('should reject invalid response length', async () => {
      const invalidPersonality = {
        responseLength: 'invalid',
      };

      const response = await request(app)
        .put(`/api/users/${userId}/ai-personality`)
        .send(invalidPersonality)
        .expect(400);

      expect(response.body).toHaveProperty(
        'error',
        "Response length must be 'short', 'medium', or 'long'"
      );
    });
  });

  describe('Question Categories', () => {
    it('should return available question categories', async () => {
      const response = await request(app)
        .get('/api/users/question-categories')
        .expect(200);

      expect(response.body).toHaveProperty('categories');
      expect(Array.isArray(response.body.categories)).toBe(true);
      expect(response.body.categories).toContain('Personal Growth');
      expect(response.body.categories).toContain('Daily Reflection');
    });
  });
});
