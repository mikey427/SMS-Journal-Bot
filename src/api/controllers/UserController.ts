import { Request, Response } from 'express';
import { UserRepository } from '../../models/user.model';
import { SubscriptionRepository } from '../../models/subscription.model';
import { UserPreferences, AIPersonality } from '../../types';
import { TwilioService } from '../../services/sms/TwilioService';

export class UserController {
  private userRepository: UserRepository;
  private subscriptionRepository: SubscriptionRepository;
  private twilioService: TwilioService;

  constructor() {
    this.userRepository = new UserRepository();
    this.subscriptionRepository = new SubscriptionRepository();
    this.twilioService = new TwilioService();
  }

  /**
   * Register a new user with phone number verification
   * POST /api/users/register
   */
  public register = async (req: Request, res: Response): Promise<void> => {
    try {
      const { phoneNumber } = req.body;

      if (!phoneNumber) {
        res.status(400).json({ error: 'Phone number is required' });
        return;
      }

      // Check if user already exists
      const existingUser =
        await this.userRepository.findByPhoneNumber(phoneNumber);
      if (existingUser) {
        res
          .status(409)
          .json({ error: 'User already exists with this phone number' });
        return;
      }

      // Create new user
      const newUser = await this.userRepository.create({
        phoneNumber,
        preferences: this.getDefaultPreferences(),
        aiPersonality: this.getDefaultAIPersonality(),
      });

      // Create trial subscription
      await this.subscriptionRepository.create({
        userId: newUser.id,
        status: 'trial',
        planType: 'monthly',
        amount: 14.99,
        currency: 'USD',
        currentPeriodStart: new Date(),
        currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
        trialEnd: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000), // 3 days
      });

      // Send verification SMS
      await this.sendVerificationSMS(phoneNumber);

      res.status(201).json({
        message: 'User registered successfully. Verification SMS sent.',
        userId: newUser.id,
      });
    } catch (error) {
      console.error('Error registering user:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  };

  /**
   * Verify phone number with SMS code
   * POST /api/users/verify
   */
  public verifyPhoneNumber = async (
    req: Request,
    res: Response
  ): Promise<void> => {
    try {
      const { phoneNumber, verificationCode } = req.body;

      if (!phoneNumber || !verificationCode) {
        res
          .status(400)
          .json({ error: 'Phone number and verification code are required' });
        return;
      }

      // Verify the code with Twilio
      const isValid = await this.twilioService.verifyPhoneNumber(
        phoneNumber,
        verificationCode
      );

      if (!isValid) {
        res.status(400).json({ error: 'Invalid verification code' });
        return;
      }

      const user = await this.userRepository.findByPhoneNumber(phoneNumber);
      if (!user) {
        res.status(404).json({ error: 'User not found' });
        return;
      }

      res.status(200).json({
        message: 'Phone number verified successfully',
        user: {
          id: user.id,
          phoneNumber: user.phoneNumber,
          preferences: user.preferences,
          aiPersonality: user.aiPersonality,
        },
      });
    } catch (error) {
      console.error('Error verifying phone number:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  };

  /**
   * Get user profile
   * GET /api/users/:userId
   */
  public getProfile = async (req: Request, res: Response): Promise<void> => {
    try {
      const { userId } = req.params;

      const user = await this.userRepository.findWithSubscription(userId);
      if (!user) {
        res.status(404).json({ error: 'User not found' });
        return;
      }

      res.status(200).json({
        user: {
          id: user.id,
          phoneNumber: user.phoneNumber,
          createdAt: user.createdAt,
          preferences: user.preferences,
          aiPersonality: user.aiPersonality,
          subscription: user.subscription,
        },
      });
    } catch (error) {
      console.error('Error getting user profile:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  };

  /**
   * Update user preferences
   * PUT /api/users/:userId/preferences
   */
  public updatePreferences = async (
    req: Request,
    res: Response
  ): Promise<void> => {
    try {
      const { userId } = req.params;
      const preferences: Partial<UserPreferences> = req.body;

      // Validate preferences
      const validationError = this.validatePreferences(preferences);
      if (validationError) {
        res.status(400).json({ error: validationError });
        return;
      }

      const updatedUser = await this.userRepository.updatePreferences(
        userId,
        preferences
      );
      if (!updatedUser) {
        res.status(404).json({ error: 'User not found' });
        return;
      }

      res.status(200).json({
        message: 'Preferences updated successfully',
        preferences: updatedUser.preferences,
      });
    } catch (error) {
      console.error('Error updating user preferences:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  };

  /**
   * Update AI personality settings
   * PUT /api/users/:userId/ai-personality
   */
  public updateAIPersonality = async (
    req: Request,
    res: Response
  ): Promise<void> => {
    try {
      const { userId } = req.params;
      const aiPersonality: Partial<AIPersonality> = req.body;

      // Validate AI personality settings
      const validationError = this.validateAIPersonality(aiPersonality);
      if (validationError) {
        res.status(400).json({ error: validationError });
        return;
      }

      const updatedUser = await this.userRepository.updateAIPersonality(
        userId,
        aiPersonality
      );
      if (!updatedUser) {
        res.status(404).json({ error: 'User not found' });
        return;
      }

      res.status(200).json({
        message: 'AI personality updated successfully',
        aiPersonality: updatedUser.aiPersonality,
      });
    } catch (error) {
      console.error('Error updating AI personality:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  };

  /**
   * Get available question categories
   * GET /api/users/question-categories
   */
  public getQuestionCategories = async (
    req: Request,
    res: Response
  ): Promise<void> => {
    try {
      // This would typically come from a database query
      const categories = [
        'Personal Growth',
        'Relationships',
        'Work & Career',
        'Health & Wellness',
        'Hobbies & Interests',
        'Gratitude',
        'Goals & Dreams',
        'Daily Reflection',
      ];

      res.status(200).json({ categories });
    } catch (error) {
      console.error('Error getting question categories:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  };

  private async sendVerificationSMS(phoneNumber: string): Promise<void> {
    const verificationCode = Math.floor(
      100000 + Math.random() * 900000
    ).toString();
    const message = `Your SMS Journaling Bot verification code is: ${verificationCode}`;

    await this.twilioService.sendSMS(phoneNumber, message);

    // In a real implementation, you'd store the verification code temporarily
    // For now, we'll rely on Twilio's verification service
  }

  private validatePreferences(
    preferences: Partial<UserPreferences>
  ): string | null {
    if (preferences.timeZone && typeof preferences.timeZone !== 'string') {
      return 'Invalid time zone format';
    }

    if (preferences.preferredTimeWindow) {
      const { start, end } = preferences.preferredTimeWindow;
      if (
        !start ||
        !end ||
        typeof start !== 'string' ||
        typeof end !== 'string'
      ) {
        return 'Invalid time window format';
      }

      // Validate time format (HH:MM)
      const timeRegex = /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/;
      if (!timeRegex.test(start) || !timeRegex.test(end)) {
        return 'Time must be in HH:MM format';
      }
    }

    if (
      preferences.questionCategories &&
      !Array.isArray(preferences.questionCategories)
    ) {
      return 'Question categories must be an array';
    }

    if (
      preferences.followUpEnabled !== undefined &&
      typeof preferences.followUpEnabled !== 'boolean'
    ) {
      return 'Follow up enabled must be a boolean';
    }

    if (
      preferences.emailSummaryEnabled !== undefined &&
      typeof preferences.emailSummaryEnabled !== 'boolean'
    ) {
      return 'Email summary enabled must be a boolean';
    }

    return null;
  }

  private validateAIPersonality(
    aiPersonality: Partial<AIPersonality>
  ): string | null {
    if (aiPersonality.conversationalDepth !== undefined) {
      if (
        typeof aiPersonality.conversationalDepth !== 'number' ||
        aiPersonality.conversationalDepth < 1 ||
        aiPersonality.conversationalDepth > 10
      ) {
        return 'Conversational depth must be a number between 1 and 10';
      }
    }

    if (aiPersonality.responseLength !== undefined) {
      if (!['short', 'medium', 'long'].includes(aiPersonality.responseLength)) {
        return "Response length must be 'short', 'medium', or 'long'";
      }
    }

    if (aiPersonality.followUpFrequency !== undefined) {
      if (
        typeof aiPersonality.followUpFrequency !== 'number' ||
        aiPersonality.followUpFrequency < 1 ||
        aiPersonality.followUpFrequency > 10
      ) {
        return 'Follow up frequency must be a number between 1 and 10';
      }
    }

    if (aiPersonality.emotionalSensitivity !== undefined) {
      if (
        typeof aiPersonality.emotionalSensitivity !== 'number' ||
        aiPersonality.emotionalSensitivity < 1 ||
        aiPersonality.emotionalSensitivity > 10
      ) {
        return 'Emotional sensitivity must be a number between 1 and 10';
      }
    }

    if (aiPersonality.conversationStyle !== undefined) {
      if (
        !['questionnaire', 'conversational', 'probing'].includes(
          aiPersonality.conversationStyle
        )
      ) {
        return "Conversation style must be 'questionnaire', 'conversational', or 'probing'";
      }
    }

    return null;
  }

  private getDefaultPreferences(): UserPreferences {
    return {
      timeZone: 'America/New_York',
      preferredTimeWindow: { start: '09:00', end: '21:00' },
      questionCategories: ['Daily Reflection', 'Gratitude', 'Personal Growth'],
      followUpEnabled: true,
      emailSummaryEnabled: true,
    };
  }

  private getDefaultAIPersonality(): AIPersonality {
    return {
      conversationalDepth: 5,
      responseLength: 'medium',
      followUpFrequency: 5,
      emotionalSensitivity: 5,
      conversationStyle: 'conversational',
    };
  }
}
