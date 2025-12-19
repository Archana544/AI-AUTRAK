import express from 'express';
import { authenticateToken } from '../middleware/auth.js';
import supabase from '../config/database.js';

const router = express.Router();

router.get('/:agentId', authenticateToken, async (req, res) => {
  try {
    const { agentId } = req.params;
    const { user } = req;

    // Check if user owns the agent
    const { data: purchase } = await supabase
      .from('purchases')
      .select('id')
      .eq('user_id', user.id)
      .eq('agent_id', agentId)
      .eq('status', 'completed')
      .single();

    if (!purchase) {
      return res.status(403).json({ error: 'You do not own this agent or purchase is not completed' });
    }

    // Get agent details
    const { data: agent } = await supabase
      .from('agents')
      .select('package_url, package_size, package_hash')
      .eq('id', agentId)
      .single();

    if (!agent) {
      return res.status(404).json({ error: 'Agent not found' });
    }

    // In a real implementation, you would generate a signed URL here
    // For now, return the package URL
    res.json({
      downloadUrl: agent.package_url,
      packageSize: agent.package_size,
      packageHash: agent.package_hash
    });

  } catch (error) {
    console.error('Download error:', error);
    res.status(500).json({ error: 'Error generating download URL' });
  }
});

export default router;