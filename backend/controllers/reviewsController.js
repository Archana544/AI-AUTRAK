import supabaseService from '../services/supabaseService.js';
import supabase from '../config/database.js';

export const createReview = async (req, res) => {
  try {
    const { user } = req;
    if (!user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const { agent_id, rating, title, comment } = req.body;

    // Check if user already reviewed this agent
    const existingReview = await supabaseService.checkExistingReview(user.id, agent_id);
    if (existingReview) {
      return res.status(400).json({ error: 'You have already reviewed this agent' });
    }

    // Check if user owns the agent
    const purchases = await supabaseService.getUserPurchases(user.id);
    const ownsAgent = purchases.some(purchase => 
      purchase.agent_id === agent_id && purchase.status === 'completed'
    );

    const reviewData = {
      user_id: user.id,
      agent_id: agent_id,
      rating: rating,
      title: title,
      comment: comment,
      is_verified_purchase: ownsAgent
    };

    const review = await supabaseService.createReview(reviewData);

    res.status(201).json({
      message: 'Review submitted successfully',
      review
    });
  } catch (error) {
    console.error('Error submitting review:', error);
    res.status(500).json({ error: 'Error submitting review' });
  }
};

export const getAgentReviews = async (req, res) => {
  try {
    const { agentId } = req.params;
    const { page = 1, limit = 10, sortBy = 'recent' } = req.query;

    const { data: reviews, count } = await supabaseService.getAgentReviews(agentId, {
      page: parseInt(page),
      limit: parseInt(limit),
      sortBy: sortBy
    });

    res.json({
      reviews,
      totalPages: Math.ceil(count / limit),
      currentPage: parseInt(page),
      total: count
    });
  } catch (error) {
    console.error('Error fetching reviews:', error);
    res.status(500).json({ error: 'Error fetching reviews' });
  }
};