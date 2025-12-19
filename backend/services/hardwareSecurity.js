import crypto from 'crypto';
import os from 'os';
import { execSync } from 'child_process';
import { SECURITY_CONFIG } from '../config/security.js';

export class HardwareSecurityService {
  constructor() {
    this.installationId = null;
    this.hardwareKey = null;
  }

  async initialize() {
    this.installationId = await this.generateInstallationId();
    this.hardwareKey = await this.deriveHardwareKey();
    return this.verifyHardwareBinding();
  }

  async generateInstallationId() {
    const hardwareFactors = [
      await this.getMachineId(),
      await this.getCPUSerial(),
      await this.getDiskSerial(),
      os.platform(),
      os.arch(),
      SECURITY_CONFIG.INSTALLATION_SALT
    ].join('|');

    return crypto.createHash('sha512').update(hardwareFactors).digest('hex');
  }

  async deriveHardwareKey() {
    const hardwareInfo = {
      machineId: await this.getMachineId(),
      cpuSerial: await this.getCPUSerial(),
      platform: os.platform(),
      arch: os.arch(),
      salt: SECURITY_CONFIG.INSTALLATION_SALT
    };

    const keyMaterial = JSON.stringify(hardwareInfo);
    return crypto.pbkdf2Sync(
      keyMaterial, 
      SECURITY_CONFIG.INSTALLATION_SALT, 
      SECURITY_CONFIG.KEY_DERIVATION_ITERATIONS, 
      32, 
      'sha512'
    );
  }

  async getMachineId() {
    try {
      switch (process.platform) {
        case 'win32':
          return execSync('wmic csproduct get uuid').toString().split('\n')[1].trim();
        case 'darwin':
          return execSync('ioreg -rd1 -c IOPlatformExpertDevice | grep IOPlatformUUID').toString().split('=')[1].trim().replace(/"/g, '');
        case 'linux':
          return execSync('cat /var/lib/dbus/machine-id 2>/dev/null || cat /etc/machine-id 2>/dev/null').toString().trim();
        default:
          return crypto.randomBytes(16).toString('hex');
      }
    } catch (error) {
      return crypto.randomBytes(16).toString('hex');
    }
  }

  async getCPUSerial() {
    try {
      switch (process.platform) {
        case 'win32':
          return execSync('wmic cpu get processorid').toString().split('\n')[1].trim();
        case 'darwin':
        case 'linux':
          const result = execSync('cat /proc/cpuinfo 2>/dev/null | grep serial | head -1').toString();
          return result.split(':')[1]?.trim() || 'unknown';
        default:
          return 'unknown';
      }
    } catch (error) {
      return 'unknown';
    }
  }

  async getDiskSerial() {
    try {
      switch (process.platform) {
        case 'win32':
          return execSync('wmic diskdrive get serialnumber').toString().split('\n')[1].trim();
        case 'darwin':
          return execSync('system_profiler SPSerialATADataType | grep "Serial Number"').toString().split(':')[1]?.trim() || 'unknown';
        case 'linux':
          return execSync('lsblk -o SERIAL -n /dev/sda 2>/dev/null').toString().trim();
        default:
          return 'unknown';
      }
    } catch (error) {
      return 'unknown';
    }
  }

  async verifyHardwareBinding() {
    const currentInstallationId = await this.generateInstallationId();
    return currentInstallationId === this.installationId;
  }

  getHardwareKey() {
    return this.hardwareKey;
  }

  getInstallationId() {
    return this.installationId;
  }

  getHardwareInfo() {
    return {
      installationId: this.installationId,
      platform: os.platform(),
      arch: os.arch(),
      cpus: os.cpus().length,
      memory: os.totalmem(),
      machineId: this.getMachineId()
    };
  }
}