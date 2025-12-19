import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { AdvancedCryptoUtils } from '../utils/crypto-utils.js';
import { SECURITY_CONFIG } from '../config/security.js';
import supabase from '../config/database.js';

export class AgentDistributionService {
  constructor() {
    this.availableAgents = new Map();
    this.agentRegistry = new Map();
  }

  async loadAvailableAgents() {
    try {
      console.log('📦 Loading agents from Supabase...');
      
      const { data: agents, error } = await supabase
        .from('agents')
        .select(`
          id,
          name,
          description,
          version,
          price,
          category,
          developer_id,
          capabilities,
          is_public,
          is_approved,
          usage_count,
          created_at,
          updated_at,
          developers (
            id,
            name,
            email
          ),
          agent_permissions (
            permission_id,
            enabled,
            permissions (
              name,
              description
            )
          ),
          reviews (
            rating,
            comment,
            user_id
          )
        `)
        .eq('is_public', true)
        .eq('is_approved', true)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('❌ Failed to load agents from Supabase:', error);
        return;
      }

      console.log(`📥 Found ${agents?.length || 0} agents in Supabase`);

      this.availableAgents.clear();
      
      if (agents && agents.length > 0) {
        agents.forEach(agent => {
          const transformedAgent = this.transformSupabaseAgent(agent);
          this.availableAgents.set(transformedAgent.id, transformedAgent);
        });
        console.log(`✅ Loaded ${this.availableAgents.size} agents from Supabase`);
      } else {
        console.log('ℹ️ No public agents found in Supabase');
      }
      
    } catch (error) {
      console.error('❌ Error loading agents from Supabase:', error);
    }
  }

  

  transformSupabaseAgent(supabaseAgent) {
    const ratings = supabaseAgent.reviews || [];
    const averageRating = ratings.length > 0 
      ? (ratings.reduce((sum, review) => sum + review.rating, 0) / ratings.length).toFixed(1)
      : 0;

    const permissions = (supabaseAgent.agent_permissions || [])
      .filter(ap => ap.enabled)
      .map(ap => ap.permissions?.name)
      .filter(Boolean);

    const signatureData = {
      id: supabaseAgent.id,
      name: supabaseAgent.name,
      version: supabaseAgent.version,
      updated_at: supabaseAgent.updated_at
    };
    
    const signatureHash = crypto.createHash('sha256')
      .update(JSON.stringify(signatureData))
      .digest('hex');

    return {
      id: supabaseAgent.id,
      name: supabaseAgent.name,
      description: supabaseAgent.description,
      version: supabaseAgent.version,
      price: supabaseAgent.price || 0,
      category: supabaseAgent.category,
      developer: supabaseAgent.developers?.name || 'Unknown Developer',
      developerId: supabaseAgent.developer_id,
      permissions: permissions,
      capabilities: supabaseAgent.capabilities || [],
      securityLevel: supabaseAgent.security_level || 'production',
      rating: parseFloat(averageRating),
      reviewCount: ratings.length,
      downloadCount: supabaseAgent.download_count || 0,
      usageCount: supabaseAgent.usage_count || 0,
      fileSize: supabaseAgent.file_size || 0,
      complexity: this.calculateComplexity(supabaseAgent),
      signature: `supabase-sig-${signatureHash.substring(0, 16)}`,
      downloadUrl: `/api/secure/agents/download/${supabaseAgent.id}`,
      isPublic: supabaseAgent.is_public,
      isApproved: supabaseAgent.is_approved,
      createdAt: supabaseAgent.created_at,
      updatedAt: supabaseAgent.updated_at
    };
  }

  calculateComplexity(agent) {
    let complexity = 1;
    
    if (agent.capabilities && agent.capabilities.length > 2) complexity++;
    if (agent.capabilities && agent.capabilities.length > 5) complexity++;
    
    const permissionCount = (agent.agent_permissions || []).filter(ap => ap.enabled).length;
    if (permissionCount > 3) complexity++;
    
    if (agent.price > 0) complexity++;
    
    return Math.min(complexity, 3);
  }

  


  async getAvailableAgents(filters = {}) {
    await agentDistributionService.loadAvailableAgents(); // Make sure this runs first
    try {
      let agents = Array.from(this.availableAgents.values());
      
      if (filters.category) {
        agents = agents.filter(agent => 
          agent.category.toLowerCase().includes(filters.category.toLowerCase())
        );
      }
      
      if (filters.complexity) {
        agents = agents.filter(agent => agent.complexity <= filters.complexity);
      }
      
      if (filters.securityLevel) {
        agents = agents.filter(agent => agent.securityLevel === filters.securityLevel);
      }
      
      if (filters.minRating) {
        agents = agents.filter(agent => agent.rating >= filters.minRating);
      }
      
      if (filters.maxPrice !== undefined) {
        agents = agents.filter(agent => agent.price <= filters.maxPrice);
      }
      
      if (filters.developer) {
        agents = agents.filter(agent => 
          agent.developer.toLowerCase().includes(filters.developer.toLowerCase())
        );
      }

      if (filters.sortBy) {
        switch (filters.sortBy) {
          case 'rating':
            agents.sort((a, b) => b.rating - a.rating);
            break;
          case 'downloads':
            agents.sort((a, b) => b.downloadCount - a.downloadCount);
            break;
          case 'price_low':
            agents.sort((a, b) => a.price - b.price);
            break;
          case 'price_high':
            agents.sort((a, b) => b.price - a.price);
            break;
          case 'newest':
            agents.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
            break;
        }
      }

      const page = filters.page || 1;
      const limit = filters.limit || 12;
      const startIndex = (page - 1) * limit;
      const endIndex = startIndex + limit;
      const paginatedAgents = agents.slice(startIndex, endIndex);

      return {
        agents: paginatedAgents,
        pagination: {
          currentPage: page,
          totalPages: Math.ceil(agents.length / limit),
          totalAgents: agents.length,
          hasNext: endIndex < agents.length,
          hasPrev: startIndex > 0
        }
      };
      
    } catch (error) {
      console.error('Error getting available agents:', error);
      return { 
        agents: [], 
        pagination: {
          currentPage: 1,
          totalPages: 0,
          totalAgents: 0,
          hasNext: false,
          hasPrev: false
        }
      };
    }
  }

  async getAgentDetails(agentId) {
    try {
      // FIXED: Changed from this.getavailableAgents to this.availableAgents
      const agentInfo = this.availableAgents.get(agentId);
      if (!agentInfo) {
        throw new Error(`Agent not found: ${agentId}`);
      }

      const registryInfo = this.agentRegistry.get(agentId);
      const isInstalled = this.agentSecurity?.trustedAgents?.has(agentId) || false;

      return {
        ...agentInfo,
        isInstalled,
        registryInfo,
        installationStatus: isInstalled ? 'installed' : 'available',
        canInstall: !isInstalled,
        canExecute: isInstalled
      };
    } catch (error) {
      console.warn(`Agent ${agentId} not found in secure app registry`);
      return null;
    }
  }

  async downloadAndInstallAgent(agentId, userId = null) {
    try {
      console.log(`📥 Downloading agent: ${agentId}`);
      
      const agentInfo = this.availableAgents.get(agentId);
      if (!agentInfo) {
        throw new Error(`Agent not found: ${agentId}`);
      }

      await this.verifyAgentAvailability(agentId);
      await this.verifyCompatibility(agentInfo);

      if (agentInfo.price > 0 && userId) {
        const hasAccess = await this.verifyUserAccess(agentId, userId);
        if (!hasAccess) {
          throw new Error('Agent purchase required');
        }
      }

      const agentPackage = await this.downloadAgentPackage(agentId);
      const signatureValid = await this.verifyAgentSignature(agentPackage, agentInfo.signature);
      
      if (!signatureValid) {
        throw new Error('Agent signature verification failed');
      }

      const installedAgent = await this.agentSecurity.installAgent(
        agentPackage, 
        agentInfo.signature
      );

      await this.registerAgent(agentId, installedAgent, agentInfo, userId);
      await this.updateDownloadStats(agentId, userId);

      console.log(`✅ Agent ${agentId} installed successfully`);
      
      return {
        success: true,
        agent: installedAgent,
        metadata: agentInfo
      };

    } catch (error) {
      console.error(`❌ Agent installation failed: ${error.message}`);
      throw error;
    }
  }

  async verifyAgentAvailability(agentId) {
    const { data: agent, error } = await supabase
      .from('agents')
      .select('id, is_public, is_approved')
      .eq('id', agentId)
      .single();

    if (error || !agent) {
      throw new Error('Agent not found in database');
    }

    if (!agent.is_public || !agent.is_approved) {
      throw new Error('Agent is not available for download');
    }

    return true;
  }

  async downloadAgentPackage(agentId) {
    console.log(`⬇️ Fetching agent package: ${agentId}`);
    
    try {
      const { data: agent, error } = await supabase
        .from('agents')
        .select(`
          *,
          developers (name, email),
          agent_permissions (permission_id, enabled, permissions (name, description))
        `)
        .eq('id', agentId)
        .single();

      if (error || !agent) {
        throw new Error(`Failed to fetch agent: ${error?.message || 'Not found'}`);
      }

      return this.generateAgentPackageFromSupabase(agent);
      
    } catch (error) {
      console.error('Failed to download agent package:', error);
      throw error;
    }
  }

  generateAgentPackageFromSupabase(supabaseAgent) {
    const permissions = (supabaseAgent.agent_permissions || [])
      .filter(ap => ap.enabled)
      .map(ap => ap.permissions?.name)
      .filter(Boolean);

    return {
      id: supabaseAgent.id,
      name: supabaseAgent.name,
      description: supabaseAgent.description,
      version: supabaseAgent.version,
      timestamp: new Date().toISOString(),
      securityVersion: '1.0',
      permissions: permissions,
      allowedAPIs: supabaseAgent.capabilities || ['crypto'],
      complexity: this.calculateComplexity(supabaseAgent),
      price: supabaseAgent.price || 0,
      category: supabaseAgent.category,
      developer: supabaseAgent.developers?.name || 'Unknown Developer',
      developerId: supabaseAgent.developer_id,
      code: supabaseAgent.code || this.generateFallbackCode(supabaseAgent),
      tools: this.extractToolsFromCapabilities(supabaseAgent.capabilities)
    };
  }

  extractToolsFromCapabilities(capabilities = []) {
    const toolMap = {
      'financial': ['process_payment', 'validate_transaction', 'check_balance'],
      'analytics': ['analyze_data', 'generate_report', 'export_data'],
      'files': ['read_file', 'write_file', 'organize_files'],
      'communication': ['send_message', 'receive_message', 'format_content'],
      'data_processing': ['transform_data', 'filter_data', 'aggregate_data'],
      'web': ['fetch_url', 'parse_html', 'extract_content']
    };

    const tools = ['basic_processing'];
    
    capabilities.forEach(capability => {
      const capabilityKey = capability.toLowerCase().replace(/\s+/g, '_');
      if (toolMap[capabilityKey]) {
        tools.push(...toolMap[capabilityKey]);
      }
    });

    return [...new Set(tools)];
  }

  generateFallbackCode(supabaseAgent) {
    const capabilities = supabaseAgent.capabilities || [];
    
    return `
      function execute(args) {
        console.log('[AGENT] ${supabaseAgent.name} executing with args:', args);
        
        if (!args || typeof args !== 'object') {
          return { error: 'Invalid arguments provided' };
        }
        
        try {
          ${this.generateCapabilityCode(capabilities)}
          
          return {
            success: true,
            agent: '${supabaseAgent.name}',
            version: '${supabaseAgent.version}',
            processedAt: new Date().toISOString(),
            input: args
          };
        } catch (error) {
          return {
            error: 'Execution failed',
            message: error.message
          };
        }
      }
    `;
  }

  generateCapabilityCode(capabilities) {
    if (capabilities.includes('financial')) {
      return `
        if (args.transaction) {
          console.log('Processing financial transaction:', args.transaction);
        }
      `;
    }
    
    if (capabilities.includes('analytics')) {
      return `
        if (args.data) {
          console.log('Analyzing dataset with', args.data.length, 'items');
        }
      `;
    }
    
    return '';
  }

  async verifyCompatibility(agentInfo) {
    const issues = [];

    if (agentInfo.complexity > 2) {
      issues.push('Agent too complex for Ollama 3.2 1B model');
    }

    if (agentInfo.securityLevel === 'experimental') {
      issues.push('Experimental agents require additional permissions');
    }

    if (agentInfo.securityLevel === 'tee_required' && !this.installationManager?.cryptoUtils?.teeAvailable) {
      issues.push('Agent requires TEE but not available');
    }

    if (issues.length > 0) {
      throw new Error(`Compatibility issues: ${issues.join(', ')}`);
    }

    return true;
  }

  async verifyUserAccess(agentId, userId) {
    if (!userId) return false;

    try {
      const { data: purchase, error } = await supabase
        .from('purchases')
        .select('id, status')
        .eq('agent_id', agentId)
        .eq('user_id', userId)
        .eq('status', 'completed')
        .single();

      return !error && purchase;
    } catch (error) {
      console.error('Error verifying user access:', error);
      return false;
    }
  }

  async verifyAgentSignature(agentPackage, expectedSignature) {
    const packageHash = crypto.createHash('sha256')
      .update(JSON.stringify({
        id: agentPackage.id,
        name: agentPackage.name,
        version: agentPackage.version,
        timestamp: agentPackage.timestamp
      }))
      .digest('hex');
    
    const calculatedSignature = `supabase-sig-${packageHash.substring(0, 16)}`;
    return calculatedSignature === expectedSignature;
  }

  async registerAgent(agentId, installedAgent, metadata, userId = null) {
    const registryEntry = {
      id: agentId,
      installedAt: Date.now(),
      version: metadata.version,
      developer: metadata.developer,
      developerId: metadata.developerId,
      securityLevel: metadata.securityLevel,
      permissions: installedAgent.permissions,
      complexity: metadata.complexity,
      price: metadata.price,
      category: metadata.category,
      lastUsed: null,
      usageCount: 0,
      installedBy: userId
    };

    this.agentRegistry.set(agentId, registryEntry);
    await this.saveAgentRegistry();
    
    return registryEntry;
  }

  async updateDownloadStats(agentId, userId = null) {
    try {
      const { error } = await supabase
        .from('agents')
        .update({ 
          download_count: supabase.raw('download_count + 1'),
          last_downloaded: new Date().toISOString()
        })
        .eq('id', agentId);

      if (error) {
        console.error('Failed to update download stats:', error);
      }

      if (userId) {
        await this.recordDownload(agentId, userId);
      }

      const agentInfo = this.availableAgents.get(agentId);
      if (agentInfo) {
        agentInfo.downloadCount = (agentInfo.downloadCount || 0) + 1;
      }
    } catch (error) {
      console.error('Error updating download stats:', error);
    }
  }

  async recordDownload(agentId, userId) {
    try {
      const { error } = await supabase
        .from('downloads')
        .insert({
          agent_id: agentId,
          user_id: userId,
          downloaded_at: new Date().toISOString()
        });

      if (error) {
        console.error('Failed to record download:', error);
      }
    } catch (error) {
      console.error('Error recording download:', error);
    }
  }

  async saveAgentRegistry() {
    const registryPath = path.join(this.getAgentsDir(), 'registry.json');
    const registryData = {
      timestamp: Date.now(),
      version: '1.0',
      agents: Object.fromEntries(this.agentRegistry)
    };
    
    await fs.promises.writeFile(registryPath, JSON.stringify(registryData, null, 2));
  }

  async loadAgentRegistry() {
    const registryPath = path.join(this.getAgentsDir(), 'registry.json');
    
    try {
      if (fs.existsSync(registryPath)) {
        const registryData = JSON.parse(await fs.promises.readFile(registryPath, 'utf8'));
        Object.entries(registryData.agents || {}).forEach(([agentId, data]) => {
          this.agentRegistry.set(agentId, data);
        });
        console.log(`📚 Loaded ${this.agentRegistry.size} agents from local registry`);
      }
    } catch (error) {
      console.warn('Could not load agent registry:', error.message);
    }
  }

  getAgentsDir() {
    const agentsDir = path.join(process.cwd(), 'data', 'agents');
    if (!fs.existsSync(agentsDir)) {
      fs.mkdirSync(agentsDir, { recursive: true, mode: 0o755 });
    }
    return agentsDir;
  }
}