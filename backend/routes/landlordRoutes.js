import { Router } from 'express';
import { requireLandlord, verifyJwt } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/dashboard', verifyJwt, requireLandlord, (req, res) => {
  res.json({
    success: true,
    message: 'Authorized landlord dashboard access.',
    landlord: {
      id: req.user.id,
      name: req.user.name,
      email: req.user.email
    }
  });
});

export default router;
