import supabaseService from '../services/supabaseService.js';
import supabase from '../config/database.js';

export const createPurchase = async (req, res) => {
  try {
    const { user } = req;
    if (!user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const { agent_id, payment_method = 'stripe' } = req.body;

    // Get agent
    const agent = await supabaseService.getAgentById(agent_id);
    if (!agent) {
      return res.status(404).json({ error: 'Agent not found' });
    }

    // Check if already owned
    const purchases = await supabaseService.getUserPurchases(user.id);
    const alreadyOwned = purchases.some(purchase =>
      purchase.agent_id === agent_id && purchase.status === 'completed'
    );

    if (alreadyOwned) {
      return res.status(400).json({ error: 'You already own this agent' });
    }
    if (existingPendingPurchase) {
      return res.status(200).json({
        message: 'Resuming pending purchase',
        purchase: existingPendingPurchase
      });
    }

    // Create purchase record
    const purchaseData = {
      user_id: user.id,
      agent_id: agent_id,
      amount: agent.price,
      license_key: `LIC-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      status: agent.price === 0 ? 'completed' : 'pending',
      payment_method: payment_method
    };

    const purchase = await supabaseService.createPurchase(purchaseData);

    // If free agent, complete purchase immediately
    if (agent.price === 0) {
      await completePurchase(purchase.id);
    }

    res.status(201).json({
      message: agent.price === 0 ? 'Purchase completed' : 'Payment required',
      purchase
    });
  } catch (error) {
    console.error('Error processing purchase:', error);
    res.status(500).json({ error: 'Error processing purchase' });
  }
};

export const getUserPurchases = async (req, res) => {
  try {
    const { user } = req;
    if (!user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const purchases = await supabaseService.getUserPurchases(user.id);
    res.json({ purchases });
  } catch (error) {
    console.error('Error fetching purchases:', error);
    res.status(500).json({ error: 'Error fetching purchases' });
  }
};

// Helper function to complete purchase
async function completePurchase(purchaseId) {
  const purchase = await supabaseService.updatePurchase(purchaseId, {
    status: 'completed'
  });

  if (purchase) {
    // Increment agent download count
    await supabaseService.updateAgent(purchase.agent_id, {
      download_count: (purchase.agents.download_count || 0) + 1
    });
  }
}