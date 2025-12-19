import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  throw new Error(
    'Missing Supabase environment variables. Please check SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.'
  );
}

// Create Supabase client with service role key
const supabaseService = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

// Agent service methods
export const agentService = {
  // Get agents with filters and pagination
  getAgents: async (filters) => {
    try {
      let query = supabaseService
        .from('agents')
        .select(`
          *,
          reviews (*),
          agent_permissions (*),
          developers (*)
        `, { count: 'exact' });

      // Apply filters
      if (filters.search) {
        query = query.or(`name.ilike.%${filters.search}%,description.ilike.%${filters.search}%`);
      }

      if (filters.category && filters.category !== 'all') {
        console.log('🔍 Filtering by category:', filters.category);
        // Use ilike for case-insensitive partial matching
        query = query.ilike('category', `%${filters.category}%`);
      }


      // Apply sorting
      switch (filters.sortBy) {

        case 'name':
          query = query.order('name', { ascending: true });
          break;
        case 'rating':
        default:
          query = query.order('created_at', { ascending: false });
          break;
      }

      // Apply pagination
      const from = (filters.page - 1) * filters.limit;
      const to = from + filters.limit - 1;
      
      query = query.range(from, to);

      const { data, error, count } = await query;

      if (error) throw error;

      console.log(`🎯 Category filter "${filters.category}" returned ${data?.length || 0} agents`);
      if (filters.category && data) {
        const uniqueCategories = [...new Set(data.map(agent => agent.category))];
        console.log('📊 Found categories in results:', uniqueCategories);
      }

      return { data, count };
    } catch (error) {
      console.error('Error in getAgents service:', error);
      throw error;
    }
  },

  // Get single agent by ID
  getAgentById: async (id) => {
    try {
      const { data, error } = await supabaseService
        .from('agents')
        .select(`
          *,
          reviews (*),
          agent_permissions (*),
          developers (*)
        `)
        .eq('id', id)
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Error in getAgentById service:', error);
      throw error;
    }
  },

  // Create new agent
  createAgent: async (agentData) => {
    try {
      const { data, error } = await supabaseService
        .from('agents')
        .insert([agentData])
        .select(`
          *,
          developers (*)
        `)
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Error in createAgent service:', error);
      throw error;
    }
  },

  // Update agent
  updateAgent: async (id, updateData) => {
    try {
      const { data, error } = await supabaseService
        .from('agents')
        .update(updateData)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Error in updateAgent service:', error);
      throw error;
    }
  },

  // Increment download count
  incrementDownloadCount: async (id) => {
    try {
      // First get current count
      const { data: agent } = await supabaseService
        .from('agents')
        .select('download_count')
        .eq('id', id)
        .single();

      const newCount = (agent.download_count || 0) + 1;

      const { data, error } = await supabaseService
        .from('agents')
        .update({ download_count: newCount })
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Error in incrementDownloadCount service:', error);
      throw error;
    }
  },

  // Get agent reviews
  getAgentReviews: async (agentId) => {
    try {
      const { data, error } = await supabaseService
        .from('reviews')
        .select('*')
        .eq('agent_id', agentId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Error in getAgentReviews service:', error);
      throw error;
    }
  },

  // Add review to agent
  addReview: async (reviewData) => {
    try {
      const { data, error } = await supabaseService
        .from('reviews')
        .insert([reviewData])
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Error in addReview service:', error);
      throw error;
    }
  },

  // Get developer by user ID
  getDeveloperByUserId: async (userId) => {
    try {
      const { data, error } = await supabaseService
        .from('developers')
        .select('*')
        .eq('user_id', userId)
        .single();

      if (error && error.code !== 'PGRST116') throw error; // PGRST116 = no rows
      return data;
    } catch (error) {
      console.error('Error in getDeveloperByUserId service:', error);
      throw error;
    }
  },

  // Check if user purchased agent
  checkUserPurchase: async (agentId, userId) => {
    try {
      const { data, error } = await supabaseService
        .from('purchases')
        .select('id')
        .eq('agent_id', agentId)
        .eq('user_id', userId)
        .single();

      if (error && error.code !== 'PGRST116') throw error;
      return data;
    } catch (error) {
      console.error('Error in checkUserPurchase service:', error);
      throw error;
    }
  }
};

export default agentService;