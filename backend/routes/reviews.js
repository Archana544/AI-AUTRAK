import express from 'express';
import { createReview, getAgentReviews } from '../controllers/reviewsController.js';
import { authenticateToken, optionalAuthenticate } from '../middleware/auth.js';
import { validateReview } from '../middleware/validation.js';

const router = express.Router();

router.post('/', authenticateToken, validateReview, createReview);
router.get('/agent/:agentId', optionalAuthenticate, getAgentReviews);

export default router;