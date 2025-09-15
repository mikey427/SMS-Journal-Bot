import { Request, Response } from 'express';
import { WebhookController } from '../WebhookController';
import { MessageHandler } from '../../../services/sms/MessageHandler';
import { TwilioService } from '../../../services/sms/TwilioService';

// Mock dependencies
jest.mock('../../../services/sms/MessageHandler');
jest.mock('../../../services/sms/TwilioService');

const MockMessageHandler = MessageHandler as jest.MockedClass<
  typeof MessageHandler
>;
const MockTwilioService = TwilioService as jest.MockedClass<
  typeof TwilioService
>;

describe('WebhookController', () => {
  let webhookController: WebhookController;
  let mockMessageHandler: jest.Mocked<MessageHandler>;
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;

  beforeEach(() => {
    // Mock TwilioService
    const mockTwilioService = {
      sendMessage: jest.fn(),
      receiveMessage: jest.fn(),
      validateWebhook: jest.fn(),
    } as any;

    MockTwilioService.mockImplementation(() => mockTwilioService);

    // Mock MessageHandler
    mockMessageHandler = {
      handleIncomingMessage: jest.fn(),
      sendMessage: jest.fn(),
      validateWebhook: jest.fn(),
    } as any;

    MockMessageHandler.mockImplementation(() => mockMessageHandler);

    webhookController = new WebhookController();

    // Mock Express Request
    mockRequest = {
      get: jest.fn(),
      originalUrl: '/webhooks/twilio/sms',
      protocol: 'https',
      body: {
        MessageSid: 'test_message_sid',
        From: '+1234567890',
        To: '+0987654321',
        Body: 'Test webhook message',
      },
    };

    // Mock Express Response
    mockResponse = {
      status: jest.fn().mockReturnThis(),
      send: jest.fn().mockReturnThis(),
      set: jest.fn().mockReturnThis(),
    };
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('handleTwilioWebhook', () => {
    it('should process valid webhook successfully', async () => {
      // Mock request headers
      (mockRequest.get as jest.Mock).mockImplementation((header: string) => {
        switch (header) {
          case 'X-Twilio-Signature':
            return 'valid_signature';
          case 'Host':
            return 'example.com';
          default:
            return undefined;
        }
      });

      // Mock successful validation and message processing
      mockMessageHandler.validateWebhook.mockReturnValue(true);
      mockMessageHandler.handleIncomingMessage.mockResolvedValue({
        id: 'test_message_sid',
        from: '+1234567890',
        to: '+0987654321',
        body: 'Test webhook message',
        timestamp: new Date(),
        direction: 'inbound',
      });

      await webhookController.handleTwilioWebhook(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockMessageHandler.validateWebhook).toHaveBeenCalledWith(
        'valid_signature',
        mockRequest.body,
        'https://example.com/webhooks/twilio/sms'
      );

      expect(mockMessageHandler.handleIncomingMessage).toHaveBeenCalledWith(
        mockRequest.body
      );

      expect(mockResponse.set).toHaveBeenCalledWith('Content-Type', 'text/xml');
      expect(mockResponse.send).toHaveBeenCalledWith(
        '<?xml version="1.0" encoding="UTF-8"?><Response></Response>'
      );
    });

    it('should reject invalid webhook signature', async () => {
      // Mock request headers
      (mockRequest.get as jest.Mock).mockImplementation((header: string) => {
        switch (header) {
          case 'X-Twilio-Signature':
            return 'invalid_signature';
          case 'Host':
            return 'example.com';
          default:
            return undefined;
        }
      });

      // Mock failed validation
      mockMessageHandler.validateWebhook.mockReturnValue(false);

      await webhookController.handleTwilioWebhook(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(403);
      expect(mockResponse.send).toHaveBeenCalledWith('Forbidden');
      expect(mockMessageHandler.handleIncomingMessage).not.toHaveBeenCalled();
    });

    it('should handle missing signature header', async () => {
      // Mock request headers without signature
      (mockRequest.get as jest.Mock).mockImplementation((header: string) => {
        switch (header) {
          case 'Host':
            return 'example.com';
          default:
            return undefined;
        }
      });

      // Mock failed validation due to empty signature
      mockMessageHandler.validateWebhook.mockReturnValue(false);

      await webhookController.handleTwilioWebhook(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockMessageHandler.validateWebhook).toHaveBeenCalledWith(
        '',
        mockRequest.body,
        'https://example.com/webhooks/twilio/sms'
      );

      expect(mockResponse.status).toHaveBeenCalledWith(403);
      expect(mockResponse.send).toHaveBeenCalledWith('Forbidden');
    });

    it('should handle X-Forwarded-Proto header', async () => {
      // Mock request headers with forwarded protocol
      (mockRequest.get as jest.Mock).mockImplementation((header: string) => {
        switch (header) {
          case 'X-Twilio-Signature':
            return 'valid_signature';
          case 'X-Forwarded-Proto':
            return 'https';
          case 'Host':
            return 'example.com';
          default:
            return undefined;
        }
      });

      mockMessageHandler.validateWebhook.mockReturnValue(true);
      mockMessageHandler.handleIncomingMessage.mockResolvedValue({
        id: 'test_id',
        from: '+1234567890',
        to: '+0987654321',
        body: 'Test',
        timestamp: new Date(),
        direction: 'inbound',
      });

      await webhookController.handleTwilioWebhook(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockMessageHandler.validateWebhook).toHaveBeenCalledWith(
        'valid_signature',
        mockRequest.body,
        'https://example.com/webhooks/twilio/sms'
      );
    });

    it('should handle message processing errors', async () => {
      // Mock request headers
      (mockRequest.get as jest.Mock).mockImplementation((header: string) => {
        switch (header) {
          case 'X-Twilio-Signature':
            return 'valid_signature';
          case 'Host':
            return 'example.com';
          default:
            return undefined;
        }
      });

      // Mock successful validation but failed message processing
      mockMessageHandler.validateWebhook.mockReturnValue(true);
      mockMessageHandler.handleIncomingMessage.mockRejectedValue(
        new Error('Message processing failed')
      );

      await webhookController.handleTwilioWebhook(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(500);
      expect(mockResponse.send).toHaveBeenCalledWith('Internal Server Error');
    });

    it('should handle unexpected errors', async () => {
      // Mock request headers
      (mockRequest.get as jest.Mock).mockImplementation((header: string) => {
        switch (header) {
          case 'X-Twilio-Signature':
            return 'valid_signature';
          case 'Host':
            return 'example.com';
          default:
            return undefined;
        }
      });

      // Mock validation to throw an error
      mockMessageHandler.validateWebhook.mockImplementation(() => {
        throw new Error('Unexpected validation error');
      });

      await webhookController.handleTwilioWebhook(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(500);
      expect(mockResponse.send).toHaveBeenCalledWith('Internal Server Error');
    });
  });
});
