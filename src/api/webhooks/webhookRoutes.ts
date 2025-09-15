import { Router } from 'express';
import { WebhookController } from './WebhookController';

const router = Router();
const webhookController = new WebhookController();

// Twilio SMS webhook endpoint
router.post('/twilio/sms', (req, res) => {
  webhookController.handleTwilioWebhook(req, res);
});

export default router;
