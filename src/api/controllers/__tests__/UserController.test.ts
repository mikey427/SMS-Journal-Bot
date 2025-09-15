import { Request, Response } from 'express';
import { UserController } from '../UserController';
import { UserRepository } from '../../../models/user.model';
import { SubscriptionRepository } from '../../../models/subscription.model';
import { TwilioService } from '../../../services/sms/TwilioService';

// Mock the dependencies
jest.mock('../../../models/user.model');
jest.mock('../../../models/subscription.model');
jest.mock('../../../services/sms/TwilioService');

describe('UserController', () => {
  let userController: UserController;
  let mockUserRepository: jest.Mocked<UserRepository>;
  let mockSubscriptionRepository: jest.Mocked<SubscriptionRepository>;
  let mockTwilioService: jest.Mocked<TwilioService>;
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;

  beforeEach(() => {
    mockUserRepository = new UserRepository() as jest.Mocked<UserRepository>;
    mockSubscriptionRepository =
      new SubscriptionRepository() as jest.Mocked<SubscriptionRepository>;
    mockTwilioService = new TwilioService() as jest.Mocked<TwilioService>;

    userController = new UserController();

    // Replace the private properties with mocks
    (userController as any).userRepository = mockUserRepository;
    (userController as any).subscriptionRepository = mockSubscriptionRepository;
    (userController as any).twilioService = mockTwilioService;

    mockRequest = {};
    mockResponse = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    };
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('register', () => {
    it('should register a new user successfully', async () => {
      const phoneNumber = '+1234567890';
      mockRequest.body = { phoneNumber };

      const mockUser = {
        id: 'user-123',
        phoneNumber,
        createdAt: new Date(),
        preferences: {
          timeZone: 'America/New_York',
          preferredTimeWindow: { start: '09:00', end: '21:00' },
          questionCategories: [
            'Daily Reflection',
            'Gratitude',
            'Personal Growth',
          ],
          followUpEnabled: true,
          emailSummaryEnabled: true,
        },
        aiPersonality: {
          conversationalDepth: 5,
          responseLength: 'medium' as const,
          followUpFrequency: 5,
          emotionalSensitivity: 5,
          conversationStyle: 'conversational' as const,
        },
        subscription: {} as any,
      };

      mockUserRepository.findByPhoneNumber.mockResolvedValue(null);
      mockUserRepository.create.mockResolvedValue(mockUser);
      mockSubscriptionRepository.create.mockResolvedValue({} as any);
      mockTwilioService.sendSMS.mockResolvedValue({} as any);

      await userController.register(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockUserRepository.findByPhoneNumber).toHaveBeenCalledWith(
        phoneNumber
      );
      expect(mockUserRepository.create).toHaveBeenCalled();
      expect(mockSubscriptionRepository.create).toHaveBeenCalled();
      expect(mockTwilioService.sendSMS).toHaveBeenCalled();
      expect(mockResponse.status).toHaveBeenCalledWith(201);
      expect(mockResponse.json).toHaveBeenCalledWith({
        message: 'User registered successfully. Verification SMS sent.',
        userId: 'user-123',
      });
    });

    it('should return error if phone number is missing', async () => {
      mockRequest.body = {};

      await userController.register(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'Phone number is required',
      });
    });

    it('should return error if user already exists', async () => {
      const phoneNumber = '+1234567890';
      mockRequest.body = { phoneNumber };

      mockUserRepository.findByPhoneNumber.mockResolvedValue({} as any);

      await userController.register(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(409);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'User already exists with this phone number',
      });
    });
  });

  describe('verifyPhoneNumber', () => {
    it('should verify phone number successfully', async () => {
      const phoneNumber = '+1234567890';
      const verificationCode = '123456';
      mockRequest.body = { phoneNumber, verificationCode };

      const mockUser = {
        id: 'user-123',
        phoneNumber,
        preferences: {},
        aiPersonality: {},
      };

      mockTwilioService.verifyPhoneNumber.mockResolvedValue(true);
      mockUserRepository.findByPhoneNumber.mockResolvedValue(mockUser as any);

      await userController.verifyPhoneNumber(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockTwilioService.verifyPhoneNumber).toHaveBeenCalledWith(
        phoneNumber,
        verificationCode
      );
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({
        message: 'Phone number verified successfully',
        user: {
          id: 'user-123',
          phoneNumber,
          preferences: {},
          aiPersonality: {},
        },
      });
    });

    it('should return error for invalid verification code', async () => {
      const phoneNumber = '+1234567890';
      const verificationCode = 'invalid';
      mockRequest.body = { phoneNumber, verificationCode };

      mockTwilioService.verifyPhoneNumber.mockResolvedValue(false);

      await userController.verifyPhoneNumber(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'Invalid verification code',
      });
    });

    it('should return error if required fields are missing', async () => {
      mockRequest.body = { phoneNumber: '+1234567890' }; // missing verificationCode

      await userController.verifyPhoneNumber(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'Phone number and verification code are required',
      });
    });
  });

  describe('getProfile', () => {
    it('should get user profile successfully', async () => {
      const userId = 'user-123';
      mockRequest.params = { userId };

      const mockUser = {
        id: userId,
        phoneNumber: '+1234567890',
        createdAt: new Date(),
        preferences: {},
        aiPersonality: {},
        subscription: {},
      };

      mockUserRepository.findWithSubscription.mockResolvedValue(
        mockUser as any
      );

      await userController.getProfile(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockUserRepository.findWithSubscription).toHaveBeenCalledWith(
        userId
      );
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({ user: mockUser });
    });

    it('should return error if user not found', async () => {
      const userId = 'nonexistent';
      mockRequest.params = { userId };

      mockUserRepository.findWithSubscription.mockResolvedValue(null);

      await userController.getProfile(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(404);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'User not found',
      });
    });
  });

  describe('updatePreferences', () => {
    it('should update user preferences successfully', async () => {
      const userId = 'user-123';
      const preferences = {
        timeZone: 'America/Los_Angeles',
        followUpEnabled: false,
      };
      mockRequest.params = { userId };
      mockRequest.body = preferences;

      const mockUpdatedUser = {
        preferences: { ...preferences, questionCategories: [] },
      };

      mockUserRepository.updatePreferences.mockResolvedValue(
        mockUpdatedUser as any
      );

      await userController.updatePreferences(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockUserRepository.updatePreferences).toHaveBeenCalledWith(
        userId,
        preferences
      );
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({
        message: 'Preferences updated successfully',
        preferences: mockUpdatedUser.preferences,
      });
    });

    it('should return validation error for invalid preferences', async () => {
      const userId = 'user-123';
      const preferences = {
        timeZone: 123, // invalid type
      };
      mockRequest.params = { userId };
      mockRequest.body = preferences;

      await userController.updatePreferences(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'Invalid time zone format',
      });
    });

    it('should return error if user not found', async () => {
      const userId = 'nonexistent';
      const preferences = { timeZone: 'America/Los_Angeles' };
      mockRequest.params = { userId };
      mockRequest.body = preferences;

      mockUserRepository.updatePreferences.mockResolvedValue(null);

      await userController.updatePreferences(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(404);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'User not found',
      });
    });
  });

  describe('updateAIPersonality', () => {
    it('should update AI personality successfully', async () => {
      const userId = 'user-123';
      const aiPersonality = {
        conversationalDepth: 8,
        responseLength: 'long' as const,
      };
      mockRequest.params = { userId };
      mockRequest.body = aiPersonality;

      const mockUpdatedUser = {
        aiPersonality: {
          ...aiPersonality,
          conversationStyle: 'conversational',
        },
      };

      mockUserRepository.updateAIPersonality.mockResolvedValue(
        mockUpdatedUser as any
      );

      await userController.updateAIPersonality(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockUserRepository.updateAIPersonality).toHaveBeenCalledWith(
        userId,
        aiPersonality
      );
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({
        message: 'AI personality updated successfully',
        aiPersonality: mockUpdatedUser.aiPersonality,
      });
    });

    it('should return validation error for invalid AI personality', async () => {
      const userId = 'user-123';
      const aiPersonality = {
        conversationalDepth: 15, // invalid range
      };
      mockRequest.params = { userId };
      mockRequest.body = aiPersonality;

      await userController.updateAIPersonality(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'Conversational depth must be a number between 1 and 10',
      });
    });
  });

  describe('getQuestionCategories', () => {
    it('should return question categories successfully', async () => {
      await userController.getQuestionCategories(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({
        categories: [
          'Personal Growth',
          'Relationships',
          'Work & Career',
          'Health & Wellness',
          'Hobbies & Interests',
          'Gratitude',
          'Goals & Dreams',
          'Daily Reflection',
        ],
      });
    });
  });
});
