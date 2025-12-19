import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import 'dotenv/config';

// Import routes
import agentsRoutes from './routes/agents.js';
import purchasesRoutes from './routes/purchases.js';
import reviewsRoutes from './routes/reviews.js';
import developersRoutes from './routes/developers.js';
import downloadsRoutes from './routes/downloads.js';

// Import security services
import { getSecureApp } from './app/secureAppManager.js';
import { SecurityMonitor } from './services/securityMonitor.js';

const app = express();
let secureApp = null;
let securityMonitor = null;
let securityInitialized = false; // ✅ Use let so it can be reassigned

// Security Middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
  crossOriginEmbedderPolicy: false
}));

app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: { error: 'Too many requests from this IP, please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use(limiter);

// Security monitor logging middleware
app.use((req, res, next) => {
  if (securityMonitor) {
    securityMonitor.logRequest(req);
  }
  next();
});

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Routes
app.use('/agents', agentsRoutes);
app.use('/api/purchases', purchasesRoutes);
app.use('/api/reviews', reviewsRoutes);
app.use('/api/developers', developersRoutes);
app.use('/api/downloads', downloadsRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    message: 'Server is running properly!',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development'
  });
});

// Initialize security services
async function initializeSecurity() {
  try {
    console.log('🔒 Initializing security services...');
    secureApp = await getSecureApp(); // Initialize SecureAppManager
    securityMonitor = new SecurityMonitor(); // Start your monitor if needed
    securityInitialized = true;
    console.log('✅ Security services initialized');
  } catch (err) {
    console.error('❌ Security initialization failed:', err);
    securityInitialized = false;
  }
}

// Secure routes creation
async function createSecureRoutes() {
  const router = express.Router();

  // Browse agents
  router.get('/agents', async (req, res) => {
    try {
      const filters = {
        category: req.query.category,
        complexity: req.query.complexity ? parseInt(req.query.complexity) : undefined,
        securityLevel: req.query.securityLevel
      };
      const result = await secureApp.browseAgents(filters);
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Search agents
  router.get('/agents/search', async (req, res) => {
    try {
      const { q, ...filters } = req.query;
      const result = await secureApp.searchAgents(q, filters);
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Installed agents
  router.get('/agents/installed', (req, res) => {
    try {
      const agents = secureApp.getInstalledAgents();
      res.json({ agents });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  return router;
}

// Use secure routes
(async () => {
  const secureRoutes = await createSecureRoutes();
  app.use('/api/secure', secureRoutes);
})();

// Server start
const PORT = process.env.PORT || 5000;
async function startServer() {
 try {
    secureApp = await getSecureApp();
    securityInitialized = true;
    console.log('✅ Security services initialized');
  } catch (err) {
    console.error('❌ Security initialization failed:', err);
    securityInitialized = false;
  }

  // Start Express server
  app.listen(PORT, async () => {
    console.log(`🚀 Marketplace backend running on port ${PORT}`);
    console.log(`📊 Environment: ${process.env.NODE_ENV || 'development'}`);
    console.log(`🔒 Security: ${securityInitialized ? '✅ Enabled' : '❌ Disabled'}`);

    if (securityInitialized && secureApp) {
      try {
        const langflowStatus = await secureApp.getPrototypingStatus();
        if (langflowStatus.enabled && langflowStatus.running) {
          console.log(`🎨 Langflow prototyping: http://localhost:7860`);
        }
      } catch (err) {
        console.warn('⚠️ Failed to get Langflow status:', err.message);
      }
    }
  });
}

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('\n🛑 Shutting down server...');
  if (secureApp) await secureApp.shutdown();
  process.exit(0);
});
process.on('SIGTERM', async () => {
  console.log('\n🛑 Received SIGTERM, shutting down...');
  if (secureApp) await secureApp.shutdown();
  process.exit(0);
});

startServer().catch(console.error);

export default app;
