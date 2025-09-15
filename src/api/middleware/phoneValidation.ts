import { Request, Response, NextFunction } from 'express';

/**
 * Middleware to validate phone number format
 */
export const validatePhoneNumber = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const { phoneNumber } = req.body;

  if (!phoneNumber) {
    res.status(400).json({ error: 'Phone number is required' });
    return;
  }

  // Basic phone number validation (E.164 format)
  const phoneRegex = /^\+[1-9]\d{1,14}$/;

  if (!phoneRegex.test(phoneNumber)) {
    res.status(400).json({
      error:
        'Invalid phone number format. Please use E.164 format (e.g., +1234567890)',
    });
    return;
  }

  next();
};

/**
 * Middleware to validate user ID parameter
 */
export const validateUserId = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const { userId } = req.params;

  if (!userId) {
    res.status(400).json({ error: 'User ID is required' });
    return;
  }

  // Basic UUID validation
  const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

  if (!uuidRegex.test(userId)) {
    res.status(400).json({ error: 'Invalid user ID format' });
    return;
  }

  next();
};
