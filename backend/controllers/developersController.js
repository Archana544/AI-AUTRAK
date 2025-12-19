import supabaseService from '../services/supabaseService.js';
import supabase from '../config/database.js';

export const getDeveloperStats = async (req, res) => {
  try {
    const { user } = req;
    if (!user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    // Get developer profile
    const { data: developer, error } = await supabase
      .from('developers')
      .select('id')
      .eq('user_id', user.id)
      .single();

    if (error || !developer) {
      return res.status(403).json({ error: 'Developer profile required' });
    }

    const stats = await supabaseService.getDeveloperStats(developer.id);

    // Get recent sales
    const { data: recentSales } = await supabase
      .from('purchases')
      .select(`
        *,
        agents(name),
        users(name, email)
      `)
      .in('agent_id', 
        (await supabase.from('agents').select('id').eq('developer_id', developer.id)).data.map(a => a.id)
      )
      .eq('status', 'completed')
      .order('created_at', { ascending: false })
      .limit(10);

    res.json({
      stats,
      recentSales: recentSales || []
    });
  } catch (error) {
    console.error('Error fetching developer stats:', error);
    res.status(500).json({ error: 'Error fetching developer stats' });
  }
};