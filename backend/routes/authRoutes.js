import { Router } from 'express';
import { getCurrentLandlord, loginLandlord, registerLandlord } from '../controllers/authController.js';
import { requireLandlord, verifyJwt } from '../middleware/authMiddleware.js';

const router = Router();

router.post('/register-landlord', registerLandlord);
router.post('/login-landlord', loginLandlord);
router.get('/me', verifyJwt, requireLandlord, getCurrentLandlord);

export default router;
