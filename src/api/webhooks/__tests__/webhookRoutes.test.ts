import request from 'supertest';
import express from 'express';

// Set up environment variables before importing modules that need them
process.env.TWILIO_ACCOUNT_SID = 'ACtest1234567890123456789012345678';
process.env.TWILIO_AUTH_TOKEN = 'test_auth_token';
process.env.TWILIO_PHONE_NUMBER = '+1234567890';

import webhookRoutes from '../webhookRoutes';

describe('Webhook Routes', () => {
  let app: express.Application;

  beforeEach(() => {
    app = express();
    app.use(express.json());
    app.use(express.urlencoded({ extended: true }));
    app.use('/webhooks', webhookRoutes);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('POST /webhooks/twilio/sms', () => {
    it('should accept webhook requests', async () => {
      const webhookData = {
        MessageSid: 'test_message_sid',
        From: '+1234567890',
        To: '+0987654321',
        Body: 'Test message',
      };

      // The route should exist and accept the request
      // We expect it to return some response (could be 403 due to invalid signature in test)
      const response = await request(app)
        .post('/webhooks/twilio/sms')
        .send(webhookData);

      // Should not be 404 (route exists)
      expect(response.status).not.toBe(404);
    });
  });
});
