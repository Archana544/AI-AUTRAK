import agentService from '../services/supabaseService.js';
import supabase from '../config/database.js'; // Regular supabase client for user-specific operations
import { getSecureApp } from '../app/secureAppManager.js';

let secureApp;

// Initialize secure app when controller loads
async function initializeSecureApp() {
  try {
    secureApp = await getSecureApp();

    // ✅ Ensure agents are preloaded into memory
    if (secureApp.agentDistribution) {
      await secureApp.agentDistribution.loadAvailableAgents();
      console.log('✅ Agents preloaded from Supabase');
    }

    console.log('✅ Secure app initialized in agents controller');
  } catch (error) {
    console.warn('⚠️ Secure app not available in agents controller:', error.message);
  }
}


initializeSecureApp();

export const getAgents = async (req, res) => {
  try {
    const filters = {
      search: req.query.search,
      category: req.query.category,
      sortBy: req.query.sortBy || 'rating',
      minPrice: req.query.minPrice,
      maxPrice: req.query.maxPrice,
      page: parseInt(req.query.page) || 1,
      limit: parseInt(req.query.limit) || 12
    };

    console.log('🔍 Backend received filters:', {
      category: filters.category,
      search: filters.search,
      page: filters.page,
      limit: filters.limit
    });

    // Use agentService instead of supabaseService
    const { data: agents, count } = await agentService.getAgents(filters);

    // Enhance with security information if available
    const agentsWithRatings = await Promise.all(
      agents.map(async (agent) => {
        const ratings = agent.reviews || [];
        const averageRating = ratings.length > 0 
          ? (ratings.reduce((sum, review) => sum + review.rating, 0) / ratings.length).toFixed(1)
          : 0;

        const enabledPermissions = agent.agent_permissions?.filter(ap => ap.enabled).length || 0;

        // Add security information if secure app is available
        let securityInfo = {};
        if (secureApp?.agentDistribution) {
          try {
            // Make sure agents are loaded first
            if (secureApp.agentDistribution.availableAgents.size === 0) {
              await secureApp.agentDistribution.loadAvailableAgents();
            }
            const secureDetails = await secureApp.agentDistribution.getAgentDetails(agent.id);
            securityInfo = {
              isInstalled: secureDetails?.isInstalled || false,
              securityLevel: secureDetails?.securityLevel || 'unknown',
              complexity: secureDetails?.complexity || 1
            };
          } catch (error) {
            // Agent not in secure registry, that's fine
            securityInfo = {
              isInstalled: false,
              securityLevel: 'unknown',
              complexity: 1
            };
          }
        }

        // FIX: Return rating as a NUMBER, not an object
        // Calculate the numeric rating value
        const ratingValue = parseFloat(averageRating) || 0;
        const ratingCount = ratings.length;

        return {
          id: agent.id,
          name: agent.name,
          description: agent.description,
          version: agent.version,
          price: agent.price,
          category: agent.category,
          developer: agent.developers,
          // FIXED: Return rating as a simple numeric value
          rating: ratingValue, // This is now a number, not an object
          rating_count: ratingCount, // Separate property for count if needed
          usage_count: agent.usage_count,
          download_count: agent.download_count,
          enabled_permissions: enabledPermissions,
          capabilities: agent.capabilities,
          created_at: agent.created_at,
          // Security information
          security: securityInfo,
          // Installation actions
          actions: {
            canInstall: !securityInfo.isInstalled,
            canExecute: securityInfo.isInstalled,
            requiresSecurity: true
          }
        };
      })
    );

    res.json({
      agents: agentsWithRatings,
      totalPages: Math.ceil(count / filters.limit),
      currentPage: filters.page,
      total: count,
      security: {
        available: !!secureApp,
        installedCount: secureApp ? Object.keys(secureApp.agentRegistry || {}).length : 0
      }
    });
  } catch (error) {
    console.error('Error fetching agents:', error);
    res.status(500).json({ error: 'Error fetching agents' });
  }
};

export const getAgent = async (req, res) => {
  try {
    const agentId = req.params.id;

    // Fetch agent from the service
    const agent = await agentService.getAgentById(agentId);
    if (!agent) {
      return res.status(404).json({ error: 'Agent not found' });
    }

    // Increment usage count (view or access count)
    await agentService.updateAgent(agentId, {
      usage_count: (agent.usage_count || 0) + 1
    });

    // Calculate average rating from reviews
    const ratings = agent.reviews || [];
    const averageRating =
      ratings.length > 0
        ? (
            ratings.reduce((sum, review) => sum + review.rating, 0) /
            ratings.length
          ).toFixed(1)
        : 0;

    // --- Get security details safely ---
    let securityDetails = {
      isInstalled: false,
      installationStatus: 'available'
    };

    if (secureApp?.agentDistribution) {
      try {
        const details = await secureApp.agentDistribution.getAgentDetails(agentId);
        if (details) {
          securityDetails = details;
        }
      } catch (err) {
        console.info(`SecureApp: Agent ${agentId} not found in registry.`);
      }
    }

    // FIXED: Return rating as a number, not an object
    const ratingValue = parseFloat(averageRating) || 0;

    // --- Construct response payload ---
    const response = {
      ...agent,
      // FIXED: Simple numeric rating
      rating: ratingValue,
      rating_count: ratings.length,
      security: securityDetails,
      actions: {
        install: !securityDetails.isInstalled,
        execute: securityDetails.isInstalled,
        prototype:
          securityDetails.isInstalled &&
          secureApp?.getPrototypingStatus?.().enabled
      }
    };

    // Send successful response
    res.json({ agent: response });

  } catch (error) {
    console.error('Error fetching agent:', error);
    res.status(500).json({ error: 'Error fetching agent' });
  }
};



export const createAgent = async (req, res) => {
  try {
    const { user } = req;
    if (!user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const { name, description, price, category, capabilities, permissions, code } = req.body;

    // Check if user is a developer using agentService
    const developer = await agentService.getDeveloperByUserId(user.id);

    if (!developer) {
      return res.status(403).json({ error: 'Developer profile required' });
    }

    const agentData = {
      name,
      description,
      price: price || 0,
      category,
      capabilities: capabilities || [],
      developer_id: developer.id,
      version: '1.0.0',
      is_public: false,
      is_approved: false,
      code: code || '' // Store agent code for secure execution
    };

    // Create agent using agentService
    const agent = await agentService.createAgent(agentData);

    // Create permissions if provided
    if (permissions && permissions.length > 0) {
      const agentPermissions = permissions.map(permission => ({
        agent_id: agent.id,
        permission_id: permission.permission_id,
        enabled: permission.enabled,
        description: permission.description
      }));

      await supabase
        .from('agent_permissions')
        .insert(agentPermissions);
    }

    // Auto-install in secure environment if code is provided
    if (code && secureApp) {
      try {
        const secureAgentPackage = {
          id: agent.id,
          name: agent.name,
          description: agent.description,
          version: agent.version,
          permissions: permissions?.filter(p => p.enabled).map(p => p.permission_id) || [],
          allowedAPIs: capabilities || [],
          complexity: 1, // Default complexity
          code: code,
          tools: [] // Can be extended based on capabilities
        };

        await secureApp.installAgent(secureAgentPackage, `dev-signature-${developer.id}`);
        console.log(`✅ Agent ${agent.id} auto-installed in secure environment`);
      } catch (error) {
        console.warn('⚠️ Could not auto-install agent in secure environment:', error.message);
      }
    }

    res.status(201).json({
      message: 'Agent created successfully',
      agent,
      secureInstallation: !!code && !!secureApp
    });
  } catch (error) {
    console.error('Error creating agent:', error);
    res.status(500).json({ error: 'Error creating agent' });
  }
};

// New method: Install agent in secure environment
export const installSecureAgent = async (req, res) => {
  try {
    const { user } = req;
    const { agentId } = req.params;

    if (!user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    if (!secureApp) {
      return res.status(503).json({ error: 'Secure environment not available' });
    }

    // Get agent from agentService
    const agent = await agentService.getAgentById(agentId);
    if (!agent) {
      return res.status(404).json({ error: 'Agent not found' });
    }

    // Check if user has purchased the agent using agentService
    const purchase = await agentService.checkUserPurchase(agentId, user.id);

    if (!purchase && agent.price > 0) {
      return res.status(403).json({ error: 'Agent purchase required' });
    }

    // Increment download count
    await agentService.incrementDownloadCount(agentId);

    // Create secure agent package
    const secureAgentPackage = {
      id: agent.id,
      name: agent.name,
      description: agent.description,
      version: agent.version,
      permissions: agent.agent_permissions?.filter(ap => ap.enabled).map(ap => ap.permission_id) || [],
      allowedAPIs: agent.capabilities || [],
      complexity: 1,
      code: agent.code || '',
      tools: agent.capabilities || []
    };

    // Install in secure environment
    const result = await secureApp.downloadAgent(agentId, {
      agentPackage: secureAgentPackage,
      signature: `secure-install-${agent.id}`
    });

    res.json({
      success: true,
      message: 'Agent installed in secure environment',
      agent: result.agent
    });

  } catch (error) {
    console.error('Error installing secure agent:', error);
    res.status(500).json({ 
      error: 'Error installing agent in secure environment',
      details: error.message 
    });
  }
};

// New method: Execute agent securely
export const executeSecureAgent = async (req, res) => {
  try {
    const { user } = req;
    const { agentId } = req.params;
    const { prompt, options } = req.body;

    if (!user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    if (!secureApp) {
      return res.status(503).json({ error: 'Secure environment not available' });
    }

    // Verify agent is installed for this user
    const installedAgents = secureApp.getInstalledAgents();
    const isInstalled = installedAgents.some(agent => agent.id === agentId);
    
    if (!isInstalled) {
      return res.status(404).json({ error: 'Agent not installed in secure environment' });
    }

    // Execute agent
    const result = await secureApp.executeAgentTask(agentId, prompt, options);

    res.json({
      success: true,
      result: result.text,
      toolsUsed: result.toolResults?.length || 0,
      usage: result.usage
    });

  } catch (error) {
    console.error('Error executing secure agent:', error);
    res.status(500).json({ 
      error: 'Error executing agent',
      details: error.message 
    });
  }
};