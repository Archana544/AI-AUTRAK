
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { HardwareSecurityService } from './hardwareSecurity.js';
import { AdvancedCryptoUtils } from '../utils/crypto-utils.js';
import SecureAppManager from '../app/secureAppManager.js';
import { SECURITY_CONFIG } from '../config/security.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export class InstallationManager {
  constructor() {
    this.hardwareSecurity = new HardwareSecurityService();
    this.cryptoUtils = null;
    this.installationVerified = false;
  }

  async initializeInstallation() {
    console.log('🔒 Initializing secure installation...');
    
    // 1. Initialize hardware security
    await this.hardwareSecurity.initialize();
    
    // 2. Initialize crypto with hardware key
    this.cryptoUtils = new AdvancedCryptoUtils(
      this.hardwareSecurity.getHardwareKey()
    );

    // 3. Verify installation integrity
    this.installationVerified = await this.verifyInstallationIntegrity();
    
    // 4. Generate installation certificate
    await this.generateInstallationCertificate();

    console.log('✅ Secure installation initialized');
    return this.installationVerified;
  }

  async verifyInstallationIntegrity() {
    // For now, we'll do a basic check
    // In production, you'd verify file hashes and signatures
    try {
      const criticalFiles = [
        'package.json',
        'app/secureAppManager.js'
      ];

      for (const file of criticalFiles) {
        const filePath = path.join(process.cwd(), file);
        if (!fs.existsSync(filePath)) {
          console.warn(`⚠️ Critical file missing: ${file}`);
          return false;
        }
      }

      return true;
    } catch (error) {
      console.error('Installation integrity check failed:', error);
      return false;
    }
  }

  async generateInstallationCertificate() {
    const installationData = {
      installationId: this.hardwareSecurity.getInstallationId(),
      timestamp: Date.now(),
      platform: process.platform,
      version: process.env.npm_package_version || '1.0.0'
    };

    try {
      const certificate = await this.cryptoUtils.encrypt(installationData);
      
      // Store certificate securely
      const configDir = this.getConfigDirectory();
      await fs.promises.writeFile(
        path.join(configDir, 'installation.cert'),
        JSON.stringify(certificate)
      );

      return certificate;
    } catch (error) {
      console.warn('Could not generate installation certificate:', error.message);
      return null;
    }
  }

  getConfigDirectory() {
    const configDir = path.join(process.cwd(), '.secure-agent-config');
    
    if (!fs.existsSync(configDir)) {
      fs.mkdirSync(configDir, { recursive: true, mode: 0o700 });
    }
    
    return configDir;
  }

  isInstallationVerified() {
    return this.installationVerified;
  }

  getCryptoUtils() {
    if (!this.cryptoUtils) {
      throw new Error('Crypto utils not initialized. Call initializeInstallation() first.');
    }
    return this.cryptoUtils;
  }

  // ADD THIS METHOD - it was missing
  getHardwareSecurity() {
    return this.hardwareSecurity;
  }
}