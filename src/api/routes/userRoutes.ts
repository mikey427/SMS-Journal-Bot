import { Router } from 'express';
import { UserController } from '../controllers/UserController';
import {
  validatePhoneNumber,
  validateUserId,
} from '../middleware/phoneValidation';

const router = Router();
const userController = new UserController();

// User registration and verification
router.post('/register', validatePhoneNumber, userController.register);
router.post('/verify', validatePhoneNumber, userController.verifyPhoneNumber);

// Question categories (must come before /:userId routes)
router.get('/question-categories', userController.getQuestionCategories);

// User profile management
router.get('/:userId', validateUserId, userController.getProfile);

// Preferences management
router.put(
  '/:userId/preferences',
  validateUserId,
  userController.updatePreferences
);

// AI personality management
router.put(
  '/:userId/ai-personality',
  validateUserId,
  userController.updateAIPersonality
);

export default router;
