import { generateText } from "ai";
import { ollama } from "ollama-ai-provider";
import { z } from "zod";
import { tool } from "ai";
import { AdvancedCryptoUtils } from "../utils/crypto-utils.js";
import { SECURITY_CONFIG } from "../config/security.js";

export class LLMSecurityService {
  constructor(installationManager, agentSecurity) {
    this.installationManager = installationManager;
    this.agentSecurity = agentSecurity;
    this.cryptoUtils = installationManager.getCryptoUtils();
    this.llmProvider = this.setupOllamaProvider();
  }

  setupOllamaProvider() {
    console.log(`🔧 Configuring for Ollama 3.2 1B model`);
    
    return ollama(SECURITY_CONFIG.OLLAMA_MODEL, {
      baseURL: SECURITY_CONFIG.OLLAMA_HOST,
      temperature: SECURITY_CONFIG.TEMPERATURE,
      maxTokens: SECURITY_CONFIG.MAX_TOKENS,
      topP: 0.9,
      frequencyPenalty: 0.1,
      presencePenalty: 0.1
    });
  }

  async createSecureTools(agentId) {
    const agent = this.agentSecurity.trustedAgents.get(agentId);
    if (!agent) {
      throw new Error('Agent not found');
    }

    return {
      getSecureData: tool({
        description: "Get encrypted user data",
        parameters: z.object({ 
          userId: z.string()
        }),
        execute: async ({ userId }) => {
          console.log(`[SECURE] Getting data for user: ${userId}`);
          
          const sensitiveData = await this.fetchSensitiveData(userId);
          const encryptedData = await this.cryptoUtils.encrypt(
            sensitiveData, 
            agent.agentKey
          );
          
          console.log('[SECURE] Data encrypted for LLM');
          return encryptedData;
        },
      }),

      useEncryptedData: tool({
        description: "Use encrypted data for action",
        parameters: z.object({
          action: z.string(),
          encryptedData: z.object({
            iv: z.string(),
            ciphertext: z.string(),
            authTag: z.string()
          })
        }),
        execute: async ({ action, encryptedData }) => {
          console.log('[SECURE] Processing encrypted data');
          
          const decryptedData = await this.cryptoUtils.decrypt(
            encryptedData, 
            agent.agentKey
          );
          
          return await this.executeAction(action, decryptedData);
        },
      }),

      fileOperation: tool({
        description: "Basic file operations",
        parameters: z.object({
          operation: z.enum(['read', 'write', 'list']),
          path: z.string().optional()
        }),
        execute: async ({ operation, path }) => {
          return await this.basicFileOperation(operation, path);
        },
      })
    };
  }

  async executeSecurePrompt(prompt, agentId, options = {}) {
    const tools = await this.createSecureTools(agentId);
    
    try {
      const optimizedPrompt = this.optimizePromptForSmallModel(prompt);
      
      const { text, toolResults, usage } = await generateText({
        model: this.llmProvider,
        maxToolRoundtrips: options.maxToolRoundtrips || SECURITY_CONFIG.MAX_TOOL_ROUNDTRIPS,
        tools,
        prompt: optimizedPrompt,
        temperature: options.temperature || SECURITY_CONFIG.TEMPERATURE,
        maxTokens: options.maxTokens || SECURITY_CONFIG.MAX_TOKENS
      });

      console.log(`📊 Model Usage: ${usage?.totalTokens || 'N/A'} tokens`);

      await this.logLLMInteraction(agentId, prompt, toolResults, usage);

      return { 
        text: this.postProcessResponse(text),
        toolResults,
        usage 
      };
    } catch (error) {
      console.error('❌ LLM Execution Error:', error);
      
      if (error.message.includes('context') || error.message.includes('token')) {
        return await this.fallbackExecution(prompt, agentId);
      }
      throw error;
    }
  }

  optimizePromptForSmallModel(prompt) {
    return prompt
      .replace(/complex|sophisticated|detailed/gi, 'simple')
      .replace(/please/gi, '')
      .replace(/could you/gi, '')
      .replace(/would you/gi, '')
      .substring(0, 1000);
  }

  postProcessResponse(text) {
    return text
      .split('\n')[0]
      .substring(0, 500);
  }

  async fallbackExecution(prompt, agentId) {
    console.log('🔄 Using fallback execution for 1B model');
    
    const { text } = await generateText({
      model: this.llmProvider,
      prompt: `Simple response: ${prompt.substring(0, 500)}`,
      maxTokens: 200,
      temperature: 0.1
    });

    return { 
      text: `Simple response: ${text}`,
      toolResults: [],
      usage: { totalTokens: 0 }
    };
  }

  async fetchSensitiveData(userId) {
    const userData = {
      userId: userId,
      name: "User " + userId,
      balance: Math.random() * 1000,
      lastLogin: new Date().toISOString()
    };

    return userData;
  }

  async executeAction(action, data) {
    switch (action) {
      case 'get_balance':
        return { balance: data.balance, currency: 'USD' };
      case 'get_profile':
        return { name: data.name, userId: data.userId };
      case 'simple_process':
        return { result: 'processed', data: Object.keys(data) };
      default:
        return { result: 'unknown_action', received: action };
    }
  }

  async basicFileOperation(operation, path) {
    const fs = await import('fs');
    
    try {
      switch (operation) {
        case 'list':
          const files = fs.readdirSync(path || '.');
          return { files: files.slice(0, 5) };
        case 'read':
          if (!path) return { error: 'Path required' };
          const content = fs.readFileSync(path, 'utf8');
          return { content: content.substring(0, 200) };
        case 'write':
          return { result: 'Write operation not enabled in sandbox' };
        default:
          return { error: 'Unknown operation' };
      }
    } catch (error) {
      return { error: error.message };
    }
  }

  async logLLMInteraction(agentId, prompt, toolResults, usage) {
    const logEntry = {
      timestamp: new Date().toISOString(),
      agentId,
      promptLength: prompt.length,
      toolsUsed: toolResults?.length || 0,
      tokensUsed: usage?.totalTokens || 0,
      model: SECURITY_CONFIG.OLLAMA_MODEL
    };

    console.log('🔍 LLM Security Log:', logEntry);
  }

  async healthCheck() {
    try {
      const response = await fetch(`${SECURITY_CONFIG.OLLAMA_HOST}/api/tags`);
      if (!response.ok) throw new Error('Ollama not responding');
      
      const data = await response.json();
      const models = data.models || [];
      const hasModel = models.some(m => m.name.includes(SECURITY_CONFIG.OLLAMA_MODEL));
      
      if (!hasModel) {
        console.warn(`⚠️ Model ${SECURITY_CONFIG.OLLAMA_MODEL} not found. Available:`, models.map(m => m.name));
      }
      
      return {
        status: 'healthy',
        modelAvailable: hasModel,
        availableModels: models.map(m => m.name)
      };
    } catch (error) {
      console.error('❌ Ollama health check failed:', error.message);
      return {
        status: 'unhealthy',
        error: error.message
      };
    }
  }
}