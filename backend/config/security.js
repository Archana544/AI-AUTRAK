
export const SECURITY_CONFIG = {
  // Installation Security
  INSTALLATION_SALT: process.env.INSTALLATION_SALT || 'secure-install-salt',
  HARDWARE_BINDING: true,
  
  // Crypto Settings
  ENCRYPTION_ALGORITHM: 'aes-256-gcm',
  KEY_DERIVATION_ITERATIONS: 100000,
  
  // Token Security
  TOKEN_EXPIRY: 15 * 60 * 1000,
  MAX_DOWNLOADS_PER_HOUR: 10,
  
  // Ollama 3.2 1B Configuration
  OLLAMA_HOST: process.env.OLLAMA_HOST || 'http://localhost:11434',
  OLLAMA_MODEL: 'llama3.2:1b',
  MAX_TOKENS: 512,
  MAX_TOOL_ROUNDTRIPS: 3,
  TEMPERATURE: 0.3,
  
  // Langflow Integration
  LANGFLOW_ENABLED: process.env.LANGFLOW_ENABLED === 'true',
  LANGFLOW_HOST: 'http://localhost:7860',
  LANGFLOW_PROTOTYPING_MODE: true,
  
  // TEE Configuration
  TEE_ENABLED: process.env.TEE_ENABLED === 'false'
};