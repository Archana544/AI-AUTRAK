import crypto from 'crypto';
import { AdvancedCryptoUtils } from '../utils/crypto-utils.js';
import { SECURITY_CONFIG } from '../config/security.js';

export class AgentSecurityService {
  constructor(installationManager) {
    this.installationManager = installationManager;
    this.cryptoUtils = installationManager.getCryptoUtils();
    this.trustedAgents = new Map();
    this.agentSandboxes = new Map();
  }

  async installAgent(agentPackage, signature) {
    // Simplified verification for development
    const isValid = await this.verifyAgentSignature(agentPackage, signature);
    if (!isValid) {
      throw new Error('Agent signature verification failed');
    }

    const manifest = this.extractAgentManifest(agentPackage);
    
    // Validate agent complexity for 1B model
    if (manifest.complexity && manifest.complexity > 2) {
      throw new Error('Agent too complex for 1B model. Reduce tool usage or complexity.');
    }

    const sandbox = await this.createAgentSandbox(manifest);
    const agentKey = await this.cryptoUtils.createKey();
    
    this.trustedAgents.set(manifest.id, {
      manifest,
      sandbox,
      agentKey,
      permissions: manifest.permissions || [],
      complexity: manifest.complexity || 1
    });

    console.log(`✅ Agent ${manifest.id} installed (Complexity: ${manifest.complexity || 1})`);

    return {
      agentId: manifest.id,
      sandbox: sandbox.config,
      permissions: manifest.permissions,
      complexity: manifest.complexity || 1
    };
  }

  async createAgentSandbox(manifest) {
    const sandbox = {
      id: crypto.randomBytes(8).toString('hex'),
      config: {
        allowedAPIs: (manifest.allowedAPIs || []).slice(0, 3),
        resourceLimits: {
          maxMemory: '64MB',
          maxExecutionTime: 30000
        },
        networkAccess: manifest.networkAccess || false,
        fileSystemAccess: (manifest.fileSystemAccess || []).slice(0, 2)
      },
      context: {}
    };

    this.agentSandboxes.set(sandbox.id, sandbox);
    return sandbox;
  }

  async executeAgent(agentId, action, parameters) {
    const agent = this.trustedAgents.get(agentId);
    if (!agent) {
      throw new Error(`Agent not found: ${agentId}`);
    }

    if (!this.hasPermission(agent, action)) {
      throw new Error(`Agent lacks permission for: ${action}`);
    }

    if (agent.complexity > 2 && this.isComplexAction(action)) {
      throw new Error(`Action too complex for agent with complexity ${agent.complexity}`);
    }

    return await this.executeInSandbox(agent, action, parameters);
  }

  hasPermission(agent, action) {
    return agent.permissions.includes(action) || 
           agent.permissions.includes('*') ||
           agent.permissions.includes('basic');
  }

  isComplexAction(action) {
    const complexActions = ['chain_calls', 'recursive', 'multi_step'];
    return complexActions.some(complex => action.includes(complex));
  }

  async executeInSandbox(agent, action, parameters) {
    const sandbox = this.agentSandboxes.get(agent.sandbox.id);
    
    const sandboxContext = {
      console: {
        log: (...args) => console.log(`[Agent ${agent.manifest.id}]`, ...args)
      },
      Date: {
        now: () => Date.now()
      },
      JSON: {
        parse: JSON.parse,
        stringify: JSON.stringify
      },
      Math: {
        random: Math.random,
        floor: Math.floor
      }
    };

    try {
      const result = await Promise.race([
        this.runInSimpleSandbox(agent.manifest.code, sandboxContext, {
          action,
          parameters: this.simplifyParameters(parameters)
        }),
        new Promise((_, reject) => 
          setTimeout(() => reject(new Error('Agent execution timeout')), 10000)
        )
      ]);
      
      return result;
    } catch (error) {
      throw new Error(`Agent execution failed: ${error.message}`);
    }
  }

  simplifyParameters(parameters) {
    if (typeof parameters === 'object') {
      const simple = {};
      for (const [key, value] of Object.entries(parameters)) {
        if (typeof value === 'string' && value.length > 100) {
          simple[key] = value.substring(0, 100) + '...';
        } else {
          simple[key] = value;
        }
      }
      return simple;
    }
    return parameters;
  }

  async runInSimpleSandbox(code, context, args) {
    const wrappedCode = `
      try {
        ${code}
        if (typeof execute === 'function') {
          const result = execute(${JSON.stringify(args)});
          return { success: true, data: result };
        } else {
          return { success: false, error: 'No execute function' };
        }
      } catch (error) {
        return { success: false, error: error.message };
      }
    `;
    
    const func = new Function(...Object.keys(context), wrappedCode);
    const result = func(...Object.values(context));
    
    if (!result.success) {
      throw new Error(result.error);
    }
    
    return result.data;
  }

  async verifyAgentSignature(agentPackage, expectedSignature) {
    // For development - use proper cryptographic verification in production
    const packageHash = crypto.createHash('sha256')
      .update(JSON.stringify(agentPackage))
      .digest('hex');
    
    const calculatedSignature = `trusted-signature-${packageHash.substring(0, 8)}`;
    return calculatedSignature === expectedSignature;
  }

  extractAgentManifest(agentPackage) {
    return {
      id: agentPackage.id,
      name: agentPackage.name,
      description: agentPackage.description,
      permissions: agentPackage.permissions || [],
      allowedAPIs: agentPackage.allowedAPIs || [],
      complexity: agentPackage.complexity || 1,
      code: agentPackage.code || '',
      tools: agentPackage.tools || []
    };
  }

  getAgent(agentId) {
    return this.trustedAgents.get(agentId);
  }

  listAgents() {
    return Array.from(this.trustedAgents.entries()).map(([id, agent]) => ({
      id,
      name: agent.manifest.name,
      permissions: agent.permissions,
      complexity: agent.complexity
    }));
  }

  uninstallAgent(agentId) {
    const agent = this.trustedAgents.get(agentId);
    if (agent) {
      this.trustedAgents.delete(agentId);
      this.agentSandboxes.delete(agent.sandbox.id);
      console.log(`🗑️ Agent ${agentId} uninstalled`);
      return true;
    }
    return false;
  }
}