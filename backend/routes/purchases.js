import express from 'express';
import dotenv from 'dotenv';
import supabase from '../config/database.js';

// Load environment variables
dotenv.config();

const router = express.Router();

// Authentication middleware
const authenticateToken = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

    if (!token) {
      return res.status(401).json({ error: 'Access token required' });
    }

    // Verify the token with Supabase
    const { data: { user }, error } = await supabase.auth.getUser(token);

    if (error || !user) {
      return res.status(401).json({ error: 'Invalid or expired token' });
    }

    // Add user to request object
    req.user = user;
    next();
  } catch (error) {
    console.error('Authentication error:', error);
    return res.status(401).json({ error: 'Authentication failed' });
  }
};

// Mock payment processor
async function processCardPayment(paymentData) {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve({
        success: true,
        transactionId: `TXN-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        message: 'Payment processed successfully'
      });
    }, 2000);
  });
}

// CREATE PURCHASE
// In your purchases.js backend - Update the POST / route
// In your purchases.js backend - Remove installed_at references
// In your purchases.js backend - Handle existing purchases properly
router.post('/', authenticateToken, async (req, res) => {
  try {
    const { agent_id } = req.body;
    
    if (!agent_id) {
      return res.status(400).json({ error: 'Agent ID is required' });
    }

    const user = req.user;
    console.log('Purchase request for agent:', agent_id, 'by user:', user.id);

    // 1. Get agent details
    const { data: agent, error: agentError } = await supabase
      .from('agents')
      .select('*')
      .eq('id', agent_id)
      .single();

    if (agentError || !agent) {
      console.error('Agent not found:', agentError);
      return res.status(404).json({ error: 'Agent not found' });
    }

    // 2. Check for existing purchase (any status)
    const { data: existingPurchase, error: purchaseError } = await supabase
      .from('purchases')
      .select('*')
      .eq('user_id', user.id)
      .eq('agent_id', agent_id)
      .single();

    if (purchaseError && purchaseError.code !== 'PGRST116') { // PGRST116 = no rows
      console.error('Error checking existing purchase:', purchaseError);
      return res.status(500).json({ 
        error: 'Error checking purchase history',
        details: purchaseError.message
      });
    }

    // 3. Handle existing purchase
    if (existingPurchase) {
      // If purchase is already completed, return it for installation
      if (existingPurchase.status === 'completed') {
        return res.json({
          purchase: existingPurchase,
          message: agent.price === 0 ? 'Free agent ready to install' : 'Agent already owned'
        });
      }
      
      // If purchase is pending/failed, update it
      console.log('🔄 Updating existing purchase:', existingPurchase.id);
      
      const updateData = {
        amount: agent.price,
        updated_at: new Date().toISOString()
      };

      // For free agents, complete immediately
      if (agent.price === 0) {
        updateData.status = 'completed';
        updateData.payment_method = 'free';
      }

      const { data: updatedPurchase, error: updateError } = await supabase
        .from('purchases')
        .update(updateData)
        .eq('id', existingPurchase.id)
        .select()
        .single();

      if (updateError) {
        console.error('Error updating purchase:', updateError);
        return res.status(500).json({ 
          error: 'Failed to update purchase',
          details: updateError.message
        });
      }

      return res.json({
        purchase: updatedPurchase,
        message: agent.price === 0 ? 'Free agent purchase updated' : 'Purchase updated'
      });
    }

    // 4. Create new purchase (no existing purchase found)
    const purchaseData = {
      user_id: user.id,
      agent_id: agent_id,
      amount: agent.price,
      status: agent.price === 0 ? 'completed' : 'pending',
      payment_method: agent.price === 0 ? 'free' : 'card'
    };

    const { data: purchase, error: insertError } = await supabase
      .from('purchases')
      .insert([purchaseData])
      .select()
      .single();

    if (insertError) {
      console.error('Error creating purchase:', insertError);
      
      // Handle unique constraint violation
      if (insertError.code === '23505') {
        // Try to fetch the existing purchase that caused the constraint violation
        const { data: existingPurchase } = await supabase
          .from('purchases')
          .select('*')
          .eq('user_id', user.id)
          .eq('agent_id', agent_id)
          .single();

        if (existingPurchase) {
          return res.json({
            purchase: existingPurchase,
            message: 'Purchase already exists'
          });
        }
      }
      
      return res.status(500).json({ 
        error: 'Failed to create purchase',
        details: insertError.message
      });
    }

    return res.json({
      purchase,
      message: agent.price === 0 ? 'Free agent added to your account' : 'Purchase created'
    });

  } catch (error) {
    console.error('Purchase endpoint error:', error);
    res.status(500).json({ 
      error: 'Internal server error',
      message: error.message
    });
  }
});

// Also update the install endpoint to remove installed_at
router.post('/:purchaseId/install', authenticateToken, async (req, res) => {
  try {
    const { purchaseId } = req.params;
    const user = req.user;

    // Verify purchase exists and belongs to user
    const { data: purchase, error: purchaseError } = await supabase
      .from('purchases')
      .select(`
        *,
        agents (*)
      `)
      .eq('id', purchaseId)
      .eq('user_id', user.id)
      .eq('status', 'completed')
      .single();

    if (purchaseError || !purchase) {
      return res.status(404).json({ error: 'Purchase not found or not completed' });
    }

    // Simulate installation process
    console.log(`Installing agent: ${purchase.agents.name} for user: ${user.id}`);
    
    // Update agent download count
    await supabase
      .from('agents')
      .update({ 
        download_count: (purchase.agents.download_count || 0) + 1 
      })
      .eq('id', purchase.agent_id);

    // Simply return success without updating installed_at
    res.json({
      purchase,
      message: 'Agent installed successfully!'
    });

  } catch (error) {
    console.error('Installation error:', error);
    res.status(500).json({ 
      error: 'Installation failed',
      message: error.message
    });
  }
});

// PROCESS CARD PAYMENT - SIMPLIFIED VERSION (NO STRIPE)
router.post('/process-card-payment', authenticateToken, async (req, res) => {
  try {
    const { purchase_id, card_details } = req.body;
    
    if (!purchase_id || !card_details) {
      return res.status(400).json({ error: 'Purchase ID and card details are required' });
    }

    const user = req.user;

    // Verify purchase exists and belongs to user
    const { data: purchase, error: purchaseError } = await supabase
      .from('purchases')
      .select('*')
      .eq('id', purchase_id)
      .eq('user_id', user.id)
      .single();

    if (purchaseError || !purchase) {
      return res.status(404).json({ error: 'Purchase not found' });
    }

    if (purchase.status !== 'pending') {
      return res.status(400).json({ error: 'Purchase is not in pending status' });
    }

    // Process payment with card details
    console.log('💳 Processing card payment:', {
      card_last4: card_details.cardNumber ? card_details.cardNumber.slice(-4) : 'N/A',
      amount: purchase.amount
    });

    // Simulate payment processing
    const paymentResult = await processCardPayment({
      amount: purchase.amount,
      card: card_details
    });

    if (paymentResult.success) {
      // Update purchase status to completed
      const { data: updatedPurchase, error: updateError } = await supabase
        .from('purchases')
        .update({ 
          status: 'completed',
          payment_processed_at: new Date().toISOString(),
          payment_reference: paymentResult.transactionId
        })
        .eq('id', purchase_id)
        .select()
        .single();

      if (updateError) {
        console.error('Error updating purchase status:', updateError);
        return res.status(500).json({ 
          error: 'Payment processed but failed to update purchase',
          details: updateError.message
        });
      }

      return res.json({
        success: true,
        purchase: updatedPurchase,
        message: 'Payment processed successfully!'
      });
    } else {
      // Update purchase status to failed
      await supabase
        .from('purchases')
        .update({ status: 'failed' })
        .eq('id', purchase_id);

      return res.status(402).json({
        error: 'Payment failed',
        message: paymentResult.error || 'Card payment could not be processed'
      });
    }

  } catch (error) {
    console.error('Card payment processing error:', error);
    res.status(500).json({ 
      error: 'Payment processing failed',
      message: error.message
    });
  }
});

// INSTALL AGENT
router.post('/:purchaseId/install', authenticateToken, async (req, res) => {
  try {
    const { purchaseId } = req.params;
    const user = req.user;

    // Verify purchase exists and belongs to user
    const { data: purchase, error: purchaseError } = await supabase
      .from('purchases')
      .select(`
        *,
        agents (*)
      `)
      .eq('id', purchaseId)
      .eq('user_id', user.id)
      .eq('status', 'completed')
      .single();

    if (purchaseError || !purchase) {
      return res.status(404).json({ error: 'Purchase not found or not completed' });
    }

    // Simulate installation process
    console.log(`Installing agent: ${purchase.agents.name} for user: ${user.id}`);
    
    // Update agent download count
    await supabase
      .from('agents')
      .update({ 
        download_count: (purchase.agents.download_count || 0) + 1 
      })
      .eq('id', purchase.agent_id);

    // Mark purchase as installed
    const { data: updatedPurchase, error: updateError } = await supabase
      .from('purchases')
      .update({ 
        installed_at: new Date().toISOString()
      })
      .eq('id', purchaseId)
      .select(`
        *,
        agents (*)
      `)
      .single();

    if (updateError) {
      console.error('Error marking as installed:', updateError);
      return res.status(500).json({ 
        error: 'Installation failed',
        details: updateError.message
      });
    }

    res.json({
      purchase: updatedPurchase,
      message: 'Agent installed successfully!'
    });

  } catch (error) {
    console.error('Installation error:', error);
    res.status(500).json({ 
      error: 'Installation failed',
      message: error.message
    });
  }
});

// GET USER PURCHASES
router.get('/my-purchases', authenticateToken, async (req, res) => {
  try {
    const user = req.user;

    const { data: purchases, error } = await supabase
      .from('purchases')
      .select(`
        *,
        agents (*)
      `)
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching purchases:', error);
      return res.status(500).json({ 
        error: 'Failed to fetch purchases',
        details: error.message
      });
    }

    res.json({
      purchases: purchases || []
    });
  } catch (error) {
    console.error('Get purchases error:', error);
    res.status(500).json({ 
      error: 'Internal server error',
      message: error.message
    });
  }
});

// GET SPECIFIC PURCHASE
router.get('/:purchaseId', authenticateToken, async (req, res) => {
  try {
    const { purchaseId } = req.params;
    const user = req.user;

    const { data: purchase, error } = await supabase
      .from('purchases')
      .select(`
        *,
        agents (*)
      `)
      .eq('id', purchaseId)
      .eq('user_id', user.id)
      .single();

    if (error) {
      console.error('Error fetching purchase:', error);
      return res.status(404).json({ error: 'Purchase not found' });
    }

    res.json({ purchase });
  } catch (error) {
    console.error('Get purchase error:', error);
    res.status(500).json({ 
      error: 'Internal server error',
      message: error.message
    });
  }
});

// CANCEL PURCHASE
router.post('/:purchaseId/cancel', authenticateToken, async (req, res) => {
  try {
    const { purchaseId } = req.params;
    const user = req.user;

    // Check if purchase exists and belongs to user
    const { data: purchase, error: fetchError } = await supabase
      .from('purchases')
      .select('*')
      .eq('id', purchaseId)
      .eq('user_id', user.id)
      .single();

    if (fetchError || !purchase) {
      return res.status(404).json({ error: 'Purchase not found' });
    }

    if (purchase.status !== 'pending') {
      return res.status(400).json({ error: 'Only pending purchases can be cancelled' });
    }

    // Update purchase status to cancelled
    const { data: updatedPurchase, error: updateError } = await supabase
      .from('purchases')
      .update({ 
        status: 'cancelled'
      })
      .eq('id', purchaseId)
      .select()
      .single();

    if (updateError) {
      console.error('Error cancelling purchase:', updateError);
      return res.status(500).json({ 
        error: 'Failed to cancel purchase',
        details: updateError.message
      });
    }

    res.json({
      purchase: updatedPurchase,
      message: 'Purchase cancelled successfully'
    });
  } catch (error) {
    console.error('Cancel purchase error:', error);
    res.status(500).json({ 
      error: 'Internal server error',
      message: error.message
    });
  }
});

// GET PURCHASES BY USER ID
router.get('/user/:userId', authenticateToken, async (req, res) => {
  try {
    const { userId } = req.params;
    const requestingUser = req.user;

    // Users can only view their own purchases
    if (requestingUser.id !== userId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const { data: purchases, error } = await supabase
      .from('purchases')
      .select(`
        *,
        agents (*)
      `)
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching user purchases:', error);
      return res.status(500).json({ 
        error: 'Failed to fetch user purchases',
        details: error.message
      });
    }

    res.json({
      purchases: purchases || []
    });
  } catch (error) {
    console.error('Get user purchases error:', error);
    res.status(500).json({ 
      error: 'Internal server error',
      message: error.message
    });
  }
});

export default router;
export {
  authenticateToken,
  processCardPayment
};