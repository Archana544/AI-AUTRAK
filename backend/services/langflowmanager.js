import { spawn, execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export class LangflowManager {
  constructor(installationManager, agentSecurity, llmSecurity) {
    this.installationManager = installationManager;
    this.agentSecurity = agentSecurity;
    this.llmSecurity = llmSecurity;
    this.langflowProcess = null;
    this.isRunning = false;
  }

  async checkLangflowAvailability() {
    try {
      execSync('langflow --version', { stdio: 'pipe' });
      return { available: true, version: 'detected' };
    } catch (error) {
      return { 
        available: false, 
        error: 'Langflow not found. Install with: pip install langflow' 
      };
    }
  }

  async startLangflow() {
    const availability = await this.checkLangflowAvailability();
    if (!availability.available) {
      throw new Error(`Langflow not available: ${availability.error}`);
    }

    console.log('🚀 Starting Langflow for agent prototyping...');
    
    try {
      this.langflowProcess = spawn('langflow', [
        'run', 
        '--host', '127.0.0.1', 
        '--port', '7860',
        '--no-browser'
      ], {
        stdio: ['pipe', 'pipe', 'pipe'],
        env: { ...process.env, PYTHONUNBUFFERED: '1' }
      });

      this.langflowProcess.stdout.on('data', (data) => {
        const message = data.toString().trim();
        console.log(`[Langflow] ${message}`);
        
        if (message.includes('Application startup complete')) {
          this.isRunning = true;
          console.log('✅ Langflow ready at: http://localhost:7860');
          this.onLangflowReady();
        }
      });

      this.langflowProcess.stderr.on('data', (data) => {
        console.error(`[Langflow Error] ${data.toString().trim()}`);
      });

      this.langflowProcess.on('close', (code) => {
        this.isRunning = false;
        console.log(`[Langflow] Process exited with code ${code}`);
      });

      await this.waitForStartup(30000);
      return true;
      
    } catch (error) {
      console.error('❌ Failed to start Langflow:', error);
      return false;
    }
  }

  async waitForStartup(timeoutMs) {
    return new Promise((resolve, reject) => {
      const checkInterval = setInterval(() => {
        if (this.isRunning) {
          clearInterval(checkInterval);
          resolve(true);
        }
      }, 1000);

      setTimeout(() => {
        clearInterval(checkInterval);
        reject(new Error('Langflow startup timeout'));
      }, timeoutMs);
    });
  }

  async onLangflowReady() {
    await this.loadPrototypingTemplates();
    console.log('🎨 Langflow prototyping environment ready');
  }

  async stopLangflow() {
    if (this.langflowProcess) {
      this.langflowProcess.kill();
      this.isRunning = false;
      console.log('🛑 Langflow stopped');
    }
  }

  async exportAgentForPrototyping(agentId) {
    const agent = this.agentSecurity.trustedAgents.get(agentId);
    if (!agent) {
      throw new Error(`Agent ${agentId} not found`);
    }

    const langflowFlow = {
      "description": `Prototype for: ${agent.manifest.name}`,
      "name": `proto_${agentId}_${Date.now()}`,
      "data": {
        "nodes": [
          {
            "id": "input-node",
            "type": "InputNode",
            "data": {
              "node": {
                "template": {
                  "input_value": {
                    "value": "",
                    "required": true,
                    "show": true,
                    "multiline": true
                  }
                }
              }
            },
            "position": { "x": 0, "y": 0 }
          },
          {
            "id": "ollama-node",
            "type": "OllamaNode", 
            "data": {
              "node": {
                "template": {
                  "model": {
                    "value": "llama3.2:1b",
                    "required": true,
                    "show": true
                  },
                  "temperature": {
                    "value": 0.3,
                    "required": false,
                    "show": true
                  }
                }
              }
            },
            "position": { "x": 300, "y": 0 }
          },
          {
            "id": "output-node",
            "type": "OutputNode",
            "data": {
              "node": {
                "template": {
                  "output_type": {
                    "value": "str",
                    "required": false,
                    "show": false
                  }
                }
              }
            },
            "position": { "x": 600, "y": 0 }
          }
        ],
        "edges": [
          {
            "source": "input-node",
            "target": "ollama-node",
            "sourceHandle": "output",
            "targetHandle": "input"
          },
          {
            "source": "ollama-node", 
            "target": "output-node",
            "sourceHandle": "output",
            "targetHandle": "input"
          }
        ]
      }
    };

    const flowPath = path.join(this.getPrototypingDir(), `${agentId}_prototype.json`);
    await fs.promises.writeFile(flowPath, JSON.stringify(langflowFlow, null, 2));
    
    console.log(`📤 Agent ${agentId} exported for prototyping: ${flowPath}`);
    return { flowPath, flow: langflowFlow };
  }

  async importPrototypeToProduction(flowId, agentName, securityLevel = 'production') {
    try {
      const flow = await this.fetchFlowFromLangflow(flowId);
      const agentManifest = this.convertFlowToAgent(flow, agentName, securityLevel);
      
      if (securityLevel === 'production') {
        await this.validateProductionSecurity(agentManifest);
      }
      
      const agent = await this.agentSecurity.installAgent(
        agentManifest, 
        this.generatePrototypeSignature(agentManifest)
      );
      
      console.log(`✅ Prototype imported as production agent: ${agent.agentId}`);
      return agent;
      
    } catch (error) {
      console.error('❌ Failed to import prototype:', error);
      throw error;
    }
  }

  convertFlowToAgent(flow, agentName, securityLevel) {
    const nodes = flow.data?.nodes || [];
    const promptTemplates = this.extractPromptTemplates(nodes);
    const tools = this.extractTools(nodes);
    
    const agentManifest = {
      id: `prod_${Date.now()}`,
      name: agentName,
      description: `Production agent from Langflow prototype`,
      securityLevel: securityLevel,
      permissions: this.determinePermissions(tools),
      allowedAPIs: this.determineAllowedAPIs(tools),
      complexity: this.calculateComplexity(nodes),
      tools: tools,
      promptTemplates: promptTemplates,
      code: this.generateProductionCode(nodes, tools, securityLevel)
    };

    return agentManifest;
  }

  generateProductionCode(nodes, tools, securityLevel) {
    if (securityLevel === 'production') {
      return `
        function execute(args) {
          console.log('[PRODUCTION] Executing with security level: ${securityLevel}');
          if (!validateInput(args.input)) {
            throw new Error('Invalid input detected');
          }
          return processSecurely(args);
        }
        
        function validateInput(input) {
          return typeof input === 'string' && input.length > 0 && input.length < 1000;
        }
        
        function processSecurely(args) {
          return {
            result: 'Processed securely',
            securityLevel: '${securityLevel}',
            timestamp: Date.now()
          };
        }
      `;
    } else {
      return `
        function execute(args) {
          console.log('[PROTOTYPE] Executing prototype code');
          return { result: 'Prototype result', args: args };
        }
      `;
    }
  }

  async validateProductionSecurity(agentManifest) {
    const issues = [];

    if (JSON.stringify(agentManifest).includes('password') || 
        JSON.stringify(agentManifest).includes('secret')) {
      issues.push('Potential hardcoded secrets detected');
    }

    if (agentManifest.complexity > 2) {
      issues.push('Agent too complex for 1B model');
    }

    if (agentManifest.permissions.includes('*')) {
      issues.push('Wildcard permissions not allowed in production');
    }

    if (issues.length > 0) {
      throw new Error(`Production security validation failed: ${issues.join(', ')}`);
    }
  }

  async loadPrototypingTemplates() {
    const templates = {
      "secure_agent_template": {
        "name": "Secure Agent Template",
        "description": "Template for secure agent prototyping"
      }
    };

    console.log('📁 Loaded prototyping templates');
    return templates;
  }

  getPrototypingDir() {
    const protoDir = path.join(process.cwd(), 'langflow_prototypes');
    if (!fs.existsSync(protoDir)) {
      fs.mkdirSync(protoDir, { recursive: true });
    }
    return protoDir;
  }

  extractPromptTemplates(nodes) {
    return nodes
      .filter(node => node.type.includes('Prompt') || node.type.includes('Input'))
      .map(node => ({
        nodeId: node.id,
        template: node.data?.node?.template?.input_value?.value || ''
      }));
  }

  extractTools(nodes) {
    return nodes
      .filter(node => node.type.includes('Tool') || node.type.includes('Function'))
      .map(node => ({
        name: node.data?.node?.display_name || node.id,
        type: node.type
      }));
  }

  determinePermissions(tools) {
    const basePermissions = ['use_llm', 'basic_processing'];
    if (tools.length > 0) {
      basePermissions.push('use_tools');
    }
    return basePermissions;
  }

  determineAllowedAPIs(tools) {
    const apis = ['crypto'];
    if (tools.some(tool => tool.type.includes('File'))) {
      apis.push('fs');
    }
    return apis;
  }

  calculateComplexity(nodes) {
    const toolCount = nodes.filter(n => n.type.includes('Tool')).length;
    if (toolCount >= 3) return 3;
    if (toolCount >= 2) return 2;
    return 1;
  }

  async fetchFlowFromLangflow(flowId) {
    const response = await fetch(`http://localhost:7860/api/v1/flows/${flowId}`);
    if (!response.ok) {
      throw new Error(`Failed to fetch flow: ${response.statusText}`);
    }
    return await response.json();
  }

  generatePrototypeSignature(agentManifest) {
    const sign = require('crypto').createSign('SHA256');
    sign.update(JSON.stringify(agentManifest));
    return sign.sign(this.installationManager.hardwareSecurity.getHardwareKey(), 'base64');
  }

  getStatus() {
    return {
      isRunning: this.isRunning,
      url: 'http://localhost:7860',
      prototypingMode: true
    };
  }
}