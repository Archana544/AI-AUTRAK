import express from 'express';
import { getDeveloperStats } from '../controllers/developersController.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';

const router = express.Router();

// All developer routes require authentication and developer role
router.use(authenticateToken);
router.use(requireRole(['developer', 'admin']));

router.get('/stats', getDeveloperStats);

export default router;