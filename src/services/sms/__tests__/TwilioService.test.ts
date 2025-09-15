import { TwilioService } from '../TwilioService';
import twilio from 'twilio';

// Mock Twilio
jest.mock('twilio');
const mockTwilio = twilio as jest.MockedFunction<typeof twilio>;

describe('TwilioService', () => {
  let twilioService: TwilioService;
  let mockClient: any;

  beforeEach(() => {
    // Set up environment variables
    process.env.TWILIO_ACCOUNT_SID = 'ACtest1234567890123456789012345678';
    process.env.TWILIO_AUTH_TOKEN = 'test_auth_token';
    process.env.TWILIO_PHONE_NUMBER = '+1234567890';

    // Mock Twilio client
    mockClient = {
      messages: {
        create: jest.fn(),
      },
    };

    mockTwilio.mockReturnValue(mockClient);
    (twilio as any).validateRequest = jest.fn();

    twilioService = new TwilioService();
  });

  afterEach(() => {
    jest.clearAllMocks();
    delete process.env.TWILIO_ACCOUNT_SID;
    delete process.env.TWILIO_AUTH_TOKEN;
    delete process.env.TWILIO_PHONE_NUMBER;
  });

  describe('sendMessage', () => {
    it('should send SMS message successfully', async () => {
      const mockMessage = {
        sid: 'test_message_sid',
        from: '+1234567890',
        to: '+0987654321',
        body: 'Test message',
        dateCreated: new Date('2023-01-01T00:00:00Z'),
      };

      mockClient.messages.create.mockResolvedValue(mockMessage);

      const result = await twilioService.sendMessage(
        '+0987654321',
        'Test message'
      );

      expect(result).toEqual({
        id: 'test_message_sid',
        from: '+1234567890',
        to: '+0987654321',
        body: 'Test message',
        timestamp: new Date('2023-01-01T00:00:00Z'),
        direction: 'outbound',
      });
    });
  });

  describe('validateWebhook', () => {
    it('should validate webhook signature successfully', () => {
      (twilio as any).validateRequest.mockReturnValue(true);

      const result = twilioService.validateWebhook(
        'signature',
        { MessageSid: 'test' },
        'url'
      );

      expect(result).toBe(true);
    });
  });
});
