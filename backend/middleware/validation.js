export const validateAgent = (req, res, next) => {
  const { name, description, price, category } = req.body;
  
  if (!name || name.length < 2) {
    return res.status(400).json({ error: 'Name is required and must be at least 2 characters' });
  }
  
  if (!description || description.length < 10) {
    return res.status(400).json({ error: 'Description is required and must be at least 10 characters' });
  }
  
  if (price === undefined || price < 0) {
    return res.status(400).json({ error: 'Price is required and must be non-negative' });
  }
  
  if (!category) {
    return res.status(400).json({ error: 'Category is required' });
  }
  
  next();
};

export const validateReview = (req, res, next) => {
  const { rating, agent_id } = req.body;
  
  if (!rating || rating < 1 || rating > 5) {
    return res.status(400).json({ error: 'Rating is required and must be between 1 and 5' });
  }
  
  if (!agent_id) {
    return res.status(400).json({ error: 'Agent ID is required' });
  }
  
  next();
};