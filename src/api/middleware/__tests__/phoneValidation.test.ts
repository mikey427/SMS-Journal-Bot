import { Request, Response, NextFunction } from 'express';
import { validatePhoneNumber, validateUserId } from '../phoneValidation';

describe('Phone Validation Middleware', () => {
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let mockNext: NextFunction;

  beforeEach(() => {
    mockRequest = {};
    mockResponse = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    };
    mockNext = jest.fn();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('validatePhoneNumber', () => {
    it('should call next() for valid phone number', () => {
      mockRequest.body = { phoneNumber: '+1234567890' };

      validatePhoneNumber(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).toHaveBeenCalled();
      expect(mockResponse.status).not.toHaveBeenCalled();
    });

    it('should return error for missing phone number', () => {
      mockRequest.body = {};

      validatePhoneNumber(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'Phone number is required',
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should return error for invalid phone number format', () => {
      mockRequest.body = { phoneNumber: '1234567890' }; // Missing +

      validatePhoneNumber(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error:
          'Invalid phone number format. Please use E.164 format (e.g., +1234567890)',
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should return error for phone number starting with +0', () => {
      mockRequest.body = { phoneNumber: '+0123456789' };

      validatePhoneNumber(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should accept various valid international phone numbers', () => {
      const validNumbers = [
        '+1234567890',
        '+44123456789',
        '+33123456789',
        '+81123456789',
        '+86123456789',
      ];

      validNumbers.forEach(phoneNumber => {
        jest.clearAllMocks();
        mockRequest.body = { phoneNumber };

        validatePhoneNumber(
          mockRequest as Request,
          mockResponse as Response,
          mockNext
        );

        expect(mockNext).toHaveBeenCalled();
        expect(mockResponse.status).not.toHaveBeenCalled();
      });
    });
  });

  describe('validateUserId', () => {
    it('should call next() for valid UUID', () => {
      mockRequest.params = { userId: '123e4567-e89b-12d3-a456-426614174000' };

      validateUserId(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).toHaveBeenCalled();
      expect(mockResponse.status).not.toHaveBeenCalled();
    });

    it('should return error for missing user ID', () => {
      mockRequest.params = {};

      validateUserId(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'User ID is required',
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should return error for invalid UUID format', () => {
      mockRequest.params = { userId: 'invalid-uuid' };

      validateUserId(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        error: 'Invalid user ID format',
      });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should accept various valid UUID formats', () => {
      const validUUIDs = [
        '123e4567-e89b-12d3-a456-426614174000',
        '550e8400-e29b-41d4-a716-446655440000',
        '6ba7b810-9dad-11d1-80b4-00c04fd430c8',
        '6ba7b811-9dad-11d1-80b4-00c04fd430c8',
      ];

      validUUIDs.forEach(userId => {
        jest.clearAllMocks();
        mockRequest.params = { userId };

        validateUserId(
          mockRequest as Request,
          mockResponse as Response,
          mockNext
        );

        expect(mockNext).toHaveBeenCalled();
        expect(mockResponse.status).not.toHaveBeenCalled();
      });
    });
  });
});
