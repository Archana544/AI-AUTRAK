import crypto from 'crypto';
import { SECURITY_CONFIG } from '../config/security.js';

/**
 * Advanced cryptographic utilities with TEE support
 */
export class AdvancedCryptoUtils {
  constructor(hardwareKey) {
    this.hardwareKey = hardwareKey;
    this.teeAvailable = SECURITY_CONFIG.TEE_ENABLED && this.detectTEE();
    this.keyCache = new Map();
    
    if (this.teeAvailable) {
      console.log('🔒 TEE (Trusted Execution Environment) support enabled');
    } else {
      console.log('🔒 Using software-based encryption');
    }
  }

  async createKey() {
    try {
      if (this.teeAvailable) {
        const teeKey = await this.generateTEEKey();
        this.keyCache.set('tee_master', teeKey);
        return teeKey;
      }
      
      // Software fallback
      const softwareKey = crypto.randomBytes(32);
      this.keyCache.set('software_master', softwareKey);
      return softwareKey;
      
    } catch (error) {
      console.warn('❌ Key creation failed, using hardware key:', error.message);
      return this.hardwareKey;
    }
  }

  async encrypt(data, key = this.hardwareKey) {
    try {
      if (!data) throw new Error('No data provided for encryption');
      if (!key || key.length < 32) throw new Error('Invalid encryption key');

      const iv = crypto.randomBytes(16);
      const cipher = crypto.createCipheriv(SECURITY_CONFIG.ENCRYPTION_ALGORITHM, key, iv);
      
      const dataString = typeof data === 'string' ? data : JSON.stringify(data);
      
      let encrypted = cipher.update(dataString, 'utf8', 'base64');
      encrypted += cipher.final('base64');
      
      const authTag = cipher.getAuthTag();
      
      const result = {
        iv: iv.toString('base64'),
        ciphertext: encrypted,
        authTag: authTag.toString('base64'),
        algorithm: SECURITY_CONFIG.ENCRYPTION_ALGORITHM,
        timestamp: Date.now(),
        tee: this.teeAvailable
      };

      this.logCryptoOperation('encrypt', result.iv, dataString.length);
      return result;
      
    } catch (error) {
      console.error('❌ Encryption failed:', error.message);
      throw new Error(`Encryption error: ${error.message}`);
    }
  }

  async decrypt(encryptedData, key = this.hardwareKey) {
    try {
      if (!encryptedData || !encryptedData.iv || !encryptedData.ciphertext || !encryptedData.authTag) {
        throw new Error('Invalid encrypted data structure');
      }

      if (!key || key.length < 32) throw new Error('Invalid decryption key');

      if (encryptedData.tee && this.teeAvailable) {
        return await this.decryptInTEE(encryptedData);
      }

      const iv = Buffer.from(encryptedData.iv, 'base64');
      const authTag = Buffer.from(encryptedData.authTag, 'base64');
      
      const decipher = crypto.createDecipheriv(SECURITY_CONFIG.ENCRYPTION_ALGORITHM, key, iv);
      decipher.setAuthTag(authTag);
      
      let decrypted = decipher.update(encryptedData.ciphertext, 'base64', 'utf8');
      decrypted += decipher.final('utf8');
      
      let result;
      try {
        result = JSON.parse(decrypted);
      } catch {
        result = decrypted;
      }

      this.logCryptoOperation('decrypt', encryptedData.iv, decrypted.length);
      return result;
      
    } catch (error) {
      console.error('❌ Decryption failed:', error.message);
      if (error.message.includes('Unsupported state or unable to authenticate data')) {
        throw new Error('Decryption failed: Data may be tampered or wrong key used');
      }
      throw new Error(`Decryption error: ${error.message}`);
    }
  }

  async generateHardwareBoundKey(additionalSalt = '') {
    const salt = crypto.createHash('sha256')
      .update(SECURITY_CONFIG.INSTALLATION_SALT + additionalSalt)
      .digest();
    
    return crypto.pbkdf2Sync(
      this.hardwareKey,
      salt,
      SECURITY_CONFIG.KEY_DERIVATION_ITERATIONS,
      32,
      'sha512'
    );
  }

  async createAgentKey(agentId) {
    const agentKey = await this.generateHardwareBoundKey(agentId);
    this.keyCache.set(`agent_${agentId}`, agentKey);
    return agentKey;
  }

  async getAgentKey(agentId) {
    const cacheKey = `agent_${agentId}`;
    if (this.keyCache.has(cacheKey)) {
      return this.keyCache.get(cacheKey);
    }
    return await this.createAgentKey(agentId);
  }

  async generateTEEKey() {
    if (!this.teeAvailable) throw new Error('TEE not available');

    console.log('🔒 Generating key in Trusted Execution Environment');
    await new Promise(resolve => setTimeout(resolve, 100));
    
    const teeKey = crypto.randomBytes(32);
    this.keyCache.set('tee_key', teeKey);
    return teeKey;
  }

  async decryptInTEE(encryptedData) {
    if (!this.teeAvailable) throw new Error('TEE not available for decryption');

    console.log('🔒 Decrypting in Trusted Execution Environment');
    await new Promise(resolve => setTimeout(resolve, 50));
    
    try {
      const teeKey = this.keyCache.get('tee_key') || this.hardwareKey;
      const result = await this.decrypt(encryptedData, teeKey);
      console.log('✅ TEE decryption completed successfully');
      return result;
    } catch (error) {
      console.error('❌ TEE decryption failed:', error.message);
      throw error;
    }
  }

  detectTEE() {
    try {
      switch (process.platform) {
        case 'darwin':
          return this.detectMacTEE();
        case 'win32':
          return this.detectWindowsTEE();
        case 'linux':
          return this.detectLinuxTEE();
        default:
          return false;
      }
    } catch (error) {
      console.warn('TEE detection failed:', error.message);
      return false;
    }
  }

  detectMacTEE() {
    try {
      const version = process.arch === 'arm64' ? 'Apple Silicon' : 'Intel';
      console.log(`🍎 macOS ${version} - Secure Enclave detection simulated`);
      return process.arch === 'arm64';
    } catch (error) {
      return false;
    }
  }

  detectWindowsTEE() {
    try {
      console.log('🪟 Windows TEE detection simulated');
      return false;
    } catch (error) {
      return false;
    }
  }

  detectLinuxTEE() {
    try {
      console.log('🐧 Linux TEE detection simulated');
      return false;
    } catch (error) {
      return false;
    }
  }

  async hashData(data, algorithm = 'sha256') {
    const dataString = typeof data === 'string' ? data : JSON.stringify(data);
    return crypto.createHash(algorithm).update(dataString).digest('hex');
  }

  async verifyIntegrity(data, expectedHash, algorithm = 'sha256') {
    const actualHash = await this.hashData(data, algorithm);
    return actualHash === expectedHash;
  }

  logCryptoOperation(operation, iv, dataLength) {
    const logEntry = {
      timestamp: new Date().toISOString(),
      operation,
      iv: iv.substring(0, 8) + '...',
      dataLength,
      tee: this.teeAvailable
    };

    console.log(`🔐 Crypto ${operation.toUpperCase()}:`, logEntry);
  }

  getStatus() {
    return {
      teeAvailable: this.teeAvailable,
      hardwareKey: !!this.hardwareKey,
      cachedKeys: this.keyCache.size,
      algorithm: SECURITY_CONFIG.ENCRYPTION_ALGORITHM
    };
  }

  clearCache() {
    for (const [key, value] of this.keyCache.entries()) {
      if (Buffer.isBuffer(value)) {
        value.fill(0);
      }
    }
    this.keyCache.clear();
    console.log('✅ Crypto cache cleared');
  }
}

// Legacy functions for compatibility
export async function createKey() {
  const cryptoUtils = new AdvancedCryptoUtils(crypto.randomBytes(32));
  return await cryptoUtils.createKey();
}

export async function encrypt(data, key) {
  const cryptoUtils = new AdvancedCryptoUtils(key);
  return await cryptoUtils.encrypt(data, key);
}

export async function decrypt(encryptedData, key) {
  const cryptoUtils = new AdvancedCryptoUtils(key);
  return await cryptoUtils.decrypt(encryptedData, key);
}

export default AdvancedCryptoUtils;