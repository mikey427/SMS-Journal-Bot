import { Request, Response } from 'express';
import { MessageHandler } from '../../services/sms/MessageHandler';
import { TwilioService } from '../../services/sms/TwilioService';
import { ConversationManager } from '../../services/conversation/ConversationManager';

export class WebhookController {
  private messageHandler: MessageHandler;

  constructor() {
    const twilioService = new TwilioService();
    const conversationManager = new ConversationManager({
      openaiApiKey: process.env.OPENAI_API_KEY || 'test-key',
    });

    this.messageHandler = new MessageHandler(
      twilioService,
      conversationManager,
      {
        onMessageReceived: this.handleMessageReceived.bind(this),
        onError: this.handleError.bind(this),
      }
    );
  }

  async handleTwilioWebhook(req: Request, res: Response): Promise<void> {
    try {
      // Get Twilio signature from headers
      const twilioSignature = req.get('X-Twilio-Signature') || '';

      // Construct the full URL for signature validation
      const protocol = req.get('X-Forwarded-Proto') || req.protocol;
      const host = req.get('Host');
      const url = `${protocol}://${host}${req.originalUrl}`;

      // Validate webhook signature
      // For Twilio webhooks, we need to pass the raw body as received
      const bodyForValidation =
        typeof req.body === 'object' ? req.body : JSON.parse(req.body);
      const isValid = this.messageHandler.validateWebhook(
        twilioSignature,
        bodyForValidation,
        url
      );

      if (!isValid) {
        console.warn('Invalid Twilio webhook signature');
        res.status(403).send('Forbidden');
        return;
      }

      // Process the incoming message
      const message = await this.messageHandler.handleIncomingMessage(req.body);

      console.log('Processed incoming SMS:', {
        id: message.id,
        from: message.from,
        body: message.body.substring(0, 50) + '...',
      });

      // Respond with TwiML (empty response for now)
      res.set('Content-Type', 'text/xml');
      res.send('<?xml version="1.0" encoding="UTF-8"?><Response></Response>');
    } catch (error) {
      console.error('Error handling Twilio webhook:', error);
      res.status(500).send('Internal Server Error');
    }
  }

  private async handleMessageReceived(message: any): Promise<void> {
    // This will be expanded in future tasks to integrate with conversation engine
    console.log('Message received:', message);
  }

  private async handleError(error: Error): Promise<void> {
    console.error('SMS service error:', error);
  }
}
