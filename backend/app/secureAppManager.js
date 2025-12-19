import { InstallationManager } from '../services/installationManager.js';
import { AgentSecurityService } from '../services/agentSecurity.js';
import { LLMSecurityService } from '../services/llmSecurity.js';
import { LangflowManager } from '../services/langflowManager.js';
import { AgentDistributionService } from '../services/agentDistribution.js';
import { SECURITY_CONFIG } from '../config/security.js';
import RetrieveNotesAgent from '../agents/RetrieveNotesAgent/index.js';

export class SecureAppManager {
  constructor() {
    this.installationManager = new InstallationManager();
    this.agentSecurity = null;
    this.llmSecurity = null;
    this.langflowManager = null;
    this.agentDistribution = null;
    this.initialized = false;

    // Local agents stored manually
    this.localAgents = [RetrieveNotesAgent];
  }

  async initialize() {
    try {
      console.log('🚀 Initializing Secure Agent Host with Distribution...');

      await this.installationManager.initializeInstallation();

      this.agentSecurity = new AgentSecurityService(this.installationManager);
      this.llmSecurity = new LLMSecurityService(this.installationManager, this.agentSecurity);
      this.agentDistribution = new AgentDistributionService(this.installationManager, this.agentSecurity);

      // 1️⃣ Load Supabase agents
      await this.agentDistribution.loadAvailableAgents();

      // 2️⃣ Register local agents separately
      this.registerLocalAgents();

      // 3️⃣ Optional Langflow prototyping
      if (SECURITY_CONFIG.LANGFLOW_ENABLED) {
        this.langflowManager = new LangflowManager(
          this.installationManager,
          this.agentSecurity,
          this.llmSecurity
        );
        try {
          await this.langflowManager.startLangflow();
          console.log('🎨 Langflow prototyping environment enabled');
        } catch (error) {
          console.warn('⚠️ Langflow not available, continuing without prototyping:', error.message);
        }
      }

      this.initialized = true;
      console.log('✅ Secure Agent Host with Distribution initialized successfully');
      return true;

    } catch (error) {
      console.error('❌ Initialization failed:', error);
      throw error;
    }
  }

  // ✅ Register local agents safely
  registerLocalAgents() {
    if (!this.agentDistribution) return;

    this.localAgents.forEach(agent => {
      try {
        if (!agent.manifest) throw new Error(`Agent ${agent.name} has no manifest`);

        const metadata = agent.manifest;

        // Directly add to agentRegistry (avoiding recursive calls)
        this.agentDistribution.agentRegistry.set(agent.agentId, {
          ...metadata,
          installedAt: Date.now(),
          permissions: metadata.permissions,
          complexity: metadata.complexity,
        });

        console.log(`📦 Local agent registered: ${agent.name}`);
      } catch (err) {
        console.warn(`⚠️ Failed to register local agent ${agent.name}:`, err.message);
      }
    });
  }

  // --- Agent execution methods ---
  async retrieveNotes(input) {
    if (!this.initialized) throw new Error('Application not initialized');

    const agentId = 'reor-retrieve-notes';
    const agent = this.agentDistribution.agentRegistry.get(agentId);
    if (!agent) throw new Error('RetrieveNotesAgent is not installed');

    return await this.llmSecurity.executeSecurePrompt(input, agentId);
  }

  async browseAgents(filters = {}) {
    if (!this.initialized) throw new Error('Application not initialized');
    return await this.agentDistribution.getAvailableAgents(filters);
  }

  async searchAgents(query, filters = {}) {
    if (!this.initialized) throw new Error('Application not initialized');
    return await this.agentDistribution.searchAgents(query, filters);
  }

  async getAgentDetails(agentId) {
    if (!this.initialized) throw new Error('Application not initialized');
    return await this.agentDistribution.getAgentDetails(agentId);
  }

  async downloadAgent(agentId, options = {}) {
    if (!this.initialized) throw new Error('Application not initialized');
    return await this.agentDistribution.downloadAndInstallAgent(agentId, options);
  }

  async uninstallAgent(agentId) {
    if (!this.initialized) throw new Error('Application not initialized');
    return await this.agentDistribution.uninstallAgent(agentId);
  }

  async updateAgent(agentId) {
    if (!this.initialized) throw new Error('Application not initialized');
    return await this.agentDistribution.updateAgent(agentId);
  }

  getInstalledAgents() {
    if (!this.agentSecurity) return [];
    return Array.from(this.agentSecurity.trustedAgents.entries()).map(([id, agent]) => ({
      id,
      name: agent.manifest.name,
      permissions: agent.permissions,
      complexity: agent.complexity,
    }));
  }

  async installAgent(agentPackage, signature, options = {}) {
    if (!this.initialized) throw new Error('Application not initialized');

    const agent = await this.agentSecurity.installAgent(agentPackage, signature);

    if (this.langflowManager?.isRunning && options.exportToPrototyping !== false) {
      try {
        await this.langflowManager.exportAgentForPrototyping(agent.agentId);
        console.log(`📤 Agent ${agent.agentId} exported for prototyping`);
      } catch (error) {
        console.warn('⚠️ Failed to export agent to prototyping:', error.message);
      }
    }

    return agent;
  }

  async executeAgentTask(agentId, input, options = {}) {
    if (!this.initialized) throw new Error('Application not initialized');
    return await this.llmSecurity.executeSecurePrompt(input, agentId, options);
  }

  async getPrototypingStatus() {
    if (!this.langflowManager) {
      return { enabled: false, reason: 'LANGFLOW_ENABLED setting is false' };
    }

    const status = this.langflowManager.getStatus();
    const availability = await this.langflowManager.checkLangflowAvailability();

    return {
      enabled: true,
      running: status.isRunning,
      url: status.url,
      langflowAvailable: availability.available,
      ...status
    };
  }

  async shutdown() {
    console.log('🛑 Shutting down Secure Agent Host...');
    if (this.langflowManager) await this.langflowManager.stopLangflow();
    this.initialized = false;
    console.log('✅ Secure Agent Host shutdown complete');
  }

  getCryptoUtils() {
    if (!this.installationManager) throw new Error('Installation manager not initialized');
    return this.installationManager.cryptoUtils;
  }

  getHardwareSecurity() {
    if (!this.installationManager) throw new Error('Installation manager not initialized');
    return this.installationManager.hardwareSecurity;
  }
}

// Singleton instance
let secureAppInstance = null;
export const getSecureApp = async () => {
  if (!secureAppInstance) {
    secureAppInstance = new SecureAppManager();
    await secureAppInstance.initialize();
  }
  return secureAppInstance;
};

export default SecureAppManager;
