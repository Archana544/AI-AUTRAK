import express from 'express';
import {
  getAgents,
  getAgent,
  createAgent,
  installSecureAgent,
  executeSecureAgent
} from '../controllers/agentsController.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

// Public routes
router.get('/', getAgents);
router.get('/:id', getAgent);

// Protected routes
router.post('/', authenticateToken, createAgent);
router.post('/:agentId/install', authenticateToken, installSecureAgent);
router.post('/:agentId/execute', authenticateToken, executeSecureAgent);

export default router;