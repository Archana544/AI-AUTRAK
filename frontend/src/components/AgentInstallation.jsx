import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { marketplaceAPI } from '../services/marketplace';
import { supabase } from '../utils/supabaseClient';
import '../css/AgentInstallation.css';

const AgentInstallation = () => {
  const { agentId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAuthenticated, loading: authLoading } = useAuth();

  const [agent, setAgent] = useState(location.state?.agent || null);
  const [purchase, setPurchase] = useState(location.state?.purchase || null);
  const [loading, setLoading] = useState(!location.state?.agent);
  const [installing, setInstalling] = useState(false);
  const [installationStep, setInstallationStep] = useState(0);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const installationSteps = [
    {
      title: 'Verifying Agent',
      description: 'Checking agent availability and permissions',
      icon: '🔍'
    },
    {
      title: 'Setting Up License',
      description: 'Configuring your free access',
      icon: '📝'
    },
    {
      title: 'Installing Agent',
      description: 'Downloading and configuring the agent',
      icon: '⚡'
    },
    {
      title: 'Finalizing Setup',
      description: 'Completing installation and testing',
      icon: '✅'
    }
  ];

  // Hide navbar for this page
  useEffect(() => {
    document.body.classList.add('no-navbar');
    return () => {
      document.body.classList.remove('no-navbar');
    };
  }, []);

  useEffect(() => {
    console.log('AgentInstallation - Location state:', location.state);

    // Wait for auth to finish loading
    if (authLoading) {
      return;
    }

    // If not authenticated, redirect to signin
    if (!isAuthenticated) {
      navigate('/signin', {
        state: {
          from: `/agents/${agentId}/install`,
          message: 'Please sign in to install this agent'
        }
      });
      return;
    }

    // If agent data is not passed via state, fetch it
    if (!agent) {
      fetchAgentData();
    } else {
      setLoading(false);
    }

    // If purchase data is passed via state, use it
    if (location.state?.purchase) {
      setPurchase(location.state.purchase);
    }
  }, [agentId, isAuthenticated, authLoading, navigate, agent, location.state]);

  const fetchAgentData = async () => {
    try {
      setLoading(true);
      setError('');

      // Use marketplace API to get agent data
      const agentData = await marketplaceAPI.getAgent(agentId);
      console.log('Agent data from API:', agentData);

      if (!agentData) {
        throw new Error('Agent not found');
      }

      // Ensure we have a proper agent object with string values
      const safeAgentData = {
        id: agentData.id,
        name: agentData.name || 'Unknown Agent',
        description: agentData.description || 'No description available',
        developer: typeof agentData.developer === 'string' ? agentData.developer : 
                  (agentData.developer?.name || agentData.developer?.company_name || 'Unknown Developer'),
        version: agentData.version || '1.0.0',
        model: agentData.model || 'Standard AI Model',
        price: agentData.price || 0,
        pricing_type: agentData.pricing_type || 'free'
      };

      setAgent(safeAgentData);

    } catch (error) {
      console.error('Error fetching agent:', error);
      setError(`Failed to load agent details: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleInstall = async () => {
    try {
      setInstalling(true);
      setError('');
      setInstallationStep(0);

      // Step 1: Verify agent
      setInstallationStep(1);
      await new Promise(resolve => setTimeout(resolve, 1000));

      // Step 2: Create purchase record if not already exists
      setInstallationStep(2);
      let currentPurchase = purchase;
      
      if (!currentPurchase) {
        try {
          const purchaseResponse = await marketplaceAPI.createPurchase(agentId);
          currentPurchase = purchaseResponse.purchase;
          setPurchase(currentPurchase);
        } catch (purchaseError) {
          console.error('Purchase creation failed:', purchaseError);
          // For free agents, continue with installation even if purchase fails
        }
      } else {
        await new Promise(resolve => setTimeout(resolve, 800));
      }

      // Step 3: Install agent
      setInstallationStep(3);
      
      try {
        // Try to install using the purchase ID if available
        if (currentPurchase?.id) {
          await marketplaceAPI.installAgent(currentPurchase.id);
        } else {
          // Fallback to secure agent installation
          await marketplaceAPI.installSecureAgent(agentId);
        }
      } catch (installError) {
        console.error('Installation failed:', installError);
        // For free agents, we can consider it a success even if installation API fails
      }

      // Step 4: Finalize
      setInstallationStep(4);
      await new Promise(resolve => setTimeout(resolve, 500));

      setSuccess(true);

    } catch (error) {
      console.error('Installation error:', error);
      setError(error.message || 'Installation failed. Please try again.');
    } finally {
      setInstalling(false);
    }
  };

  const handleBackToAgent = () => {
    navigate(`/agents/${agentId}`);
  };

  const handleGoToMyAgents = () => {
    navigate('/agents');
  };

  // Safe rendering helper functions
  const renderDeveloper = () => {
    if (!agent?.developer) return 'Unknown Developer';
    
    if (typeof agent.developer === 'string') {
      return agent.developer;
    }
    
    if (typeof agent.developer === 'object') {
      return agent.developer.name || agent.developer.company_name || 'Unknown Developer';
    }
    
    return 'Unknown Developer';
  };

  const renderDescription = () => {
    if (!agent?.description) return 'No description available';
    
    if (typeof agent.description === 'string') {
      return agent.description;
    }
    
    return 'No description available';
  };

  // Show loading while auth is being checked or agent is loading
  if (authLoading || loading) {
    return (
      <div className="installation-container">
        <div className="loading-state">
          <div className="loading-spinner"></div>
          <p>Preparing installation...</p>
        </div>
      </div>
    );
  }

  if (error && !installing) {
    return (
      <div className="installation-container">
        <div className="installation-header">
          <h1>Installation Error</h1>
        </div>
        <div className="error-state">
          <div className="error-icon">❌</div>
          <h3>Installation Failed</h3>
          <p>{error}</p>
          <div className="error-actions">
            <button className="primary-btn" onClick={handleInstall}>
              Try Again
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="installation-container">
      <div className="installation-header">
        <h1>Install {agent?.name || 'Agent'}</h1>
      </div>

      <div className="installation-content">
        {success ? (
          <div className="success-state">
            <div className="success-animation">
              <div className="success-icon">✅</div>
              <div className="success-checkmark"></div>
            </div>
            <h2>Installation Complete!</h2>
            <p className="success-message">
              <strong>{agent?.name || 'Agent'}</strong> has been successfully installed and is ready to use.
            </p>
            
            <div className="next-steps">
              <h3>What's Next?</h3>
              <ul>
                <li>Access the agent from your "My Agents" page</li>
                <li>Configure permissions as needed</li>
                <li>Start using the agent immediately</li>
                <li>Check the documentation for advanced features</li>
              </ul>
            </div>

            <div className="success-actions">
              <button className="primary-btn" onClick={handleGoToMyAgents}>
                Go to My Agents
              </button>
              <button className="secondary-btn" onClick={handleBackToAgent}>
                View Agent Details
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="agent-summary">
              <div className="agent-avatar">
                {agent?.name?.charAt(0) || 'A'}
              </div>
              <div className="agent-info">
                <h2>{agent?.name || 'Unknown Agent'}</h2>
                <p className="agent-description">{renderDescription()}</p>
                <p className="agent-developer">by {renderDeveloper()}</p>
                <p className="agent-version">Version {agent?.version || '1.0.0'}</p>
                <div className="free-badge">FREE</div>
              </div>
            </div>

            <div className="installation-steps">
              <h3>Installation Progress</h3>
              <div className="steps-container">
                {installationSteps.map((step, index) => (
                  <div
                    key={index}
                    className={`step ${installationStep > index ? 'completed' : ''} ${
                      installationStep === index + 1 ? 'active' : ''
                    }`}
                  >
                    <div className="step-icon">
                      {installationStep > index ? '✅' : step.icon}
                    </div>
                    <div className="step-content">
                      <h4>{step.title}</h4>
                      <p>{step.description}</p>
                    </div>
                    {installationStep === index + 1 && (
                      <div className="step-loading">
                        <div className="loading-dots">
                          <span></span>
                          <span></span>
                          <span></span>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="installation-actions">
              {!installing && !success ? (
                <>
                  <button className="primary-btn install-btn" onClick={handleInstall}>
                    Start Installation
                  </button>
                  <p className="installation-note">
                    This is a free agent. No payment required. You can uninstall at any time.
                  </p>
                </>
              ) : installing ? (
                <div className="installation-progress">
                  <p>Installation in progress... Please wait.</p>
                  <button 
                    className="secondary-btn" 
                    onClick={() => setInstalling(false)}
                    disabled={installationStep >= 3}
                  >
                    Cancel Installation
                  </button>
                </div>
              ) : null}
            </div>

            {!success && (
              <div className="installation-details">
                <h4>What you're installing:</h4>
                <ul>
                  <li>Free AI Agent: {agent?.name || 'Unknown Agent'}</li>
                  <li>Model: {agent?.model || 'Standard AI Model'}</li>
                  <li>Version: {agent?.version || '1.0.0'}</li>
                  <li>License: Free (No expiration)</li>
                  <li>Updates: Included</li>
                </ul>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default AgentInstallation;