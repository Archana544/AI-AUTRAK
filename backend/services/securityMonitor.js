export class SecurityMonitor {
  constructor(secureApp) {
    this.secureApp = secureApp;
    this.requestLog = [];
    this.securityEvents = [];
  }

  logRequest(req) {
    const logEntry = {
      timestamp: new Date().toISOString(),
      method: req.method,
      path: req.path,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      userId: req.user?.id
    };

    this.requestLog.push(logEntry);
    
    // Keep only last 1000 entries
    if (this.requestLog.length > 1000) {
      this.requestLog = this.requestLog.slice(-1000);
    }
  }

  logSecurityEvent(eventType, details = {}) {
    const event = {
      timestamp: new Date().toISOString(),
      event: eventType,
      ...details
    };

    this.securityEvents.push(event);
    console.log(`🔒 Security Event: ${eventType}`, details);
    
    // Keep only last 500 events
    if (this.securityEvents.length > 500) {
      this.securityEvents = this.securityEvents.slice(-500);
    }
  }

  logAgentExecution(agentId, prompt, result) {
    this.logSecurityEvent('AGENT_EXECUTION', {
      agentId,
      promptLength: prompt.length,
      toolsUsed: result.toolResults?.length || 0,
      tokensUsed: result.usage?.totalTokens || 0
    });
  }

  getSecurityReport() {
    const recentEvents = this.securityEvents.slice(-100);
    const recentRequests = this.requestLog.slice(-100);

    return {
      timestamp: new Date().toISOString(),
      events: {
        total: this.securityEvents.length,
        recent: recentEvents
      },
      requests: {
        total: this.requestLog.length,
        recent: recentRequests
      },
      securityStatus: this.secureApp ? this.secureApp.getSecurityStatus() : null
    };
  }

  // Monitor for suspicious activity
  detectSuspiciousActivity() {
    const recentRequests = this.requestLog.filter(req => 
      Date.now() - new Date(req.timestamp).getTime() < 5 * 60 * 1000 // Last 5 minutes
    );

    const failedAuthAttempts = recentRequests.filter(req => 
      req.path.includes('/api/secure') && !req.userId
    ).length;

    if (failedAuthAttempts > 10) {
      this.logSecurityEvent('SUSPICIOUS_AUTH_ATTEMPTS', {
        attempts: failedAuthAttempts,
        timeframe: '5 minutes'
      });
      return true;
    }

    return false;
  }
}