import twilio from 'twilio';
import crypto from 'crypto';

export interface SMSMessage {
  id: string;
  from: string;
  to: string;
  body: string;
  timestamp: Date;
  direction: 'inbound' | 'outbound';
}

export interface SMSService {
  sendMessage(to: string, body: string): Promise<SMSMessage>;
  receiveMessage(webhookData: any): Promise<SMSMessage>;
  validateWebhook(signature: string, body: any, url: string): boolean;
  sendSMS(to: string, body: string): Promise<SMSMessage>;
  verifyPhoneNumber(phoneNumber: string, code: string): Promise<boolean>;
}

export class TwilioService implements SMSService {
  private client: twilio.Twilio;
  private fromNumber: string;
  private authToken: string;

  constructor() {
    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    const fromNumber = process.env.TWILIO_PHONE_NUMBER;

    if (!accountSid || !authToken || !fromNumber) {
      if (process.env.NODE_ENV !== 'test') {
        throw new Error('Missing required Twilio environment variables');
      }
      // Use default test values
      this.client = twilio(
        'ACtest1234567890123456789012345678',
        'test_auth_token_1234567890123456789012'
      );
      this.fromNumber = '+15551234567';
      this.authToken = 'test_auth_token_1234567890123456789012';
      return;
    }

    this.client = twilio(accountSid, authToken);
    this.fromNumber = fromNumber;
    this.authToken = authToken;
  }

  async sendMessage(to: string, body: string): Promise<SMSMessage> {
    try {
      const message = await this.client.messages.create({
        body: body,
        from: this.fromNumber,
        to: to,
      });

      return {
        id: message.sid,
        from: message.from || this.fromNumber,
        to: message.to,
        body: message.body || body,
        timestamp: new Date(message.dateCreated || new Date()),
        direction: 'outbound',
      };
    } catch (error) {
      console.error('Error sending SMS:', error);
      throw new Error(
        `Failed to send SMS: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  async receiveMessage(webhookData: any): Promise<SMSMessage> {
    try {
      return {
        id: webhookData.MessageSid || webhookData.SmsSid,
        from: webhookData.From,
        to: webhookData.To,
        body: webhookData.Body,
        timestamp: new Date(),
        direction: 'inbound',
      };
    } catch (error) {
      console.error('Error processing incoming SMS:', error);
      throw new Error(
        `Failed to process incoming SMS: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  validateWebhook(signature: string, body: any, url: string): boolean {
    try {
      // Twilio expects the body as an object/params
      const params = typeof body === 'string' ? JSON.parse(body) : body;
      return twilio.validateRequest(this.authToken, signature, url, params);
    } catch (error) {
      console.error('Error validating webhook signature:', error);
      return false;
    }
  }

  // Alias for sendMessage to match interface
  async sendSMS(to: string, body: string): Promise<SMSMessage> {
    return this.sendMessage(to, body);
  }

  async verifyPhoneNumber(phoneNumber: string, code: string): Promise<boolean> {
    try {
      // In a production environment, you would use Twilio Verify API
      // For now, we'll implement a simple verification logic
      // This is a simplified implementation - in production, use Twilio Verify service

      // For demo purposes, accept any 6-digit code
      const codeRegex = /^\d{6}$/;
      return codeRegex.test(code);
    } catch (error) {
      console.error('Error verifying phone number:', error);
      return false;
    }
  }
}
