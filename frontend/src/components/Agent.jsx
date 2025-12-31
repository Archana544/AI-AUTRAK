import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { supabase } from '../utils/supabaseClient';
import { marketplaceAPI,  validateToken } from '../services/marketplace';
import { useAuth } from '../context/AuthContext';
import AgentSidebar from './AgentSidebar';
import '../css/Agent.css';

const Agent = () => {
  const [agent, setAgent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeSection, setActiveSection] = useState('description');
  const [purchaseLoading, setPurchaseLoading] = useState(false);
  
  const navigate = useNavigate();
  const { agentId } = useParams();
  const { user, isAuthenticated } = useAuth();

  const sectionRefs = useRef({});
  const contentRef = useRef(null);

  const sections = [
    { id: 'description', name: 'Description', icon: '📝' },
    { id: 'capabilities', name: 'Capabilities', icon: '⚡' },
    { id: 'permissions', name: 'Permissions', icon: '🔐' },
    { id: 'technical', name: 'Technical Details', icon: '🔧' },
    { id: 'get-started', name: 'Get Started', icon: '🚀' }
  ];

  // Available permissions that this agent can use
  const availablePermissions = [
    { id: 'notifications', name: 'Notifications', description: 'Send and receive notifications', icon: '🔔' },
    { id: 'calendar', name: 'Calendar', description: 'Access and manage calendar events', icon: '📅' },
    { id: 'mails', name: 'Email', description: 'Read and send emails', icon: '📧' },
    { id: 'files', name: 'File System', description: 'Access local files and documents', icon: '📁' },
    { id: 'contacts', name: 'Contacts', description: 'Access contact information', icon: '👥' },
    { id: 'location', name: 'Location', description: 'Access device location', icon: '📍' },
    { id: 'camera', name: 'Camera', description: 'Access camera and take photos', icon: '📷' },
    { id: 'microphone', name: 'Microphone', description: 'Access microphone for voice input', icon: '🎤' }
  ];

  useEffect(() => {
    fetchAgentData();
    setupScrollObserver();
  }, [agentId]);

  const setupScrollObserver = () => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setActiveSection(entry.target.id);
          }
        });
      },
      {
        root: null,
        rootMargin: '-20% 0px -60% 0px',
        threshold: 0.1
      }
    );

    // Observe all sections
    Object.values(sectionRefs.current).forEach((section) => {
      if (section) {
        observer.observe(section);
      }
    });

    return () => observer.disconnect();
  };

  // Helper function to determine if agent is free
  const isAgentFree = () => {
    return agent && (agent.price === 0 || agent.price === 0.00 || agent.pricing_type === 'free');
  };

  // Handle Use Agent button click - MODIFIED FOR PAYMENT REDIRECT
  const handleUseAgent = async () => {
    if (!isAuthenticated) {
      navigate('/signin', { 
        state: { 
          from: `/agents/${agentId}`,
          message: 'Please sign in to use this AI agent'
        }
      });
      return;
    }

    // For free agents, redirect to installation
    if (isAgentFree()) {
      navigate(`/agents/${agentId}/install`);
      return;
    }

    // For paid agents, create purchase and redirect to payment page
    setPurchaseLoading(true);
    try {
      console.log('🛒 Starting purchase for paid agent:', agentId);
      
      // Debug token sources first
      
      // Validate token
      const isValid = await validateToken();
      if (!isValid) {
        alert('Please sign in again.');
        return;
      }

      // Create purchase record
      const result = await marketplaceAPI.createPurchase(agentId);
      console.log('✅ Purchase initiated:', result);
      
      if (result.redirectToPayment) {
        // Redirect to payment page with purchase and agent details
        navigate('/payment', { 
          state: { 
            purchase: result.purchase,
            agent: result.agent
          }
        });
      } else {
        // This shouldn't happen for paid agents, but handle just in case
        alert(result.message || 'Agent purchase completed!');
      }
    } catch (error) {
      console.error('❌ Purchase failed:', error);
      alert(`Purchase failed: ${error.message}`);
    } finally {
      setPurchaseLoading(false);
    }
  };

  // Handle Activate Agent button click - MODIFIED FOR PAYMENT REDIRECT
  const handleActivateAgent = async () => {
    if (!isAuthenticated) {
      navigate('/signin', { 
        state: { 
          from: `/agents/${agentId}`,
          message: 'Please sign in to activate this AI agent'
        }
      });
      return;
    }

    // For free agents, redirect to installation
    if (isAgentFree()) {
      navigate(`/agents/${agentId}/install`);
      return;
    }

    // For paid agents, create purchase and redirect to payment page
    setPurchaseLoading(true);
    try {
      console.log('🛒 Starting purchase for paid agent:', agentId);
      
      // Debug token sources firs
      
      // Validate token
      const isValid = await validateToken();
      if (!isValid) {
        alert('Please sign in again.');
        return;
      }

      // Create purchase record
      const result = await marketplaceAPI.createPurchase(agentId);
      console.log('✅ Purchase initiated:', result);
      
      if (result.redirectToPayment) {
        // Redirect to payment page with purchase and agent details
        navigate('/payment', { 
          state: { 
            purchase: result.purchase,
            agent: result.agent
          }
        });
      } else {
        // This shouldn't happen for paid agents, but handle just in case
        alert(result.message || 'Agent purchase completed!');
      }
    } catch (error) {
      console.error('❌ Purchase failed:', error);
      alert(`Purchase failed: ${error.message}`);
    } finally {
      setPurchaseLoading(false);
    }
  };

  // Handle Add to Favorites
  const handleAddToFavorites = () => {
    if (!isAuthenticated) {
      navigate('/signin', { 
        state: { 
          from: `/agents/${agentId}`,
          message: 'Please sign in to add agents to favorites'
        }
      });
      return;
    }
    console.log('Adding to favorites:', agentId);
    alert(`Added "${agent?.name}" to favorites!`);
  };

  const fetchAgentData = async () => {
    try {
      setLoading(true);

      try {
        const agentResponse = await marketplaceAPI.getAgent(agentId);
        if (agentResponse.agent) {
          setAgent(agentResponse.agent);
          return;
        }
      } catch (backendError) {
        console.log('Backend unavailable, using direct Supabase...');
      }

      const { data: agentData, error: agentError } = await supabase
        .from('agents')
        .select(`
          *,
          agent_permissions (
            permission_id,
            enabled
          ),
          developers (company_name)
        `)
        .eq('id', agentId)
        .single();

      if (agentError) {
        console.error('Error fetching agent:', agentError);
        return;
      }

      if (!agentData) {
        console.log('Agent not found');
        return;
      }

      const transformedAgent = {
        id: agentData.id,
        name: agentData.name,
        description: agentData.description || 'No description available',
        status: agentData.status || 'available',
        model: agentData.model || 'unknown',
        capabilities: agentData.capabilities || ['General Assistance'],
        usage: agentData.usage_count ? `${agentData.usage_count} uses` : '0 uses',
        company: agentData.developers?.company_name || 'Unknown Developer',
        rating: typeof agentData.rating === 'object' ? agentData.rating.average : agentData.rating || 4.5,
        ratingCount: typeof agentData.rating === 'object' ? agentData.rating.count : 0,
        downloads: agentData.download_count || 0,
        lastUpdated: agentData.updated_at || agentData.created_at,
        version: agentData.version || '1.0.0',
        category: agentData.category || 'General',
        price: agentData.price || 0,
        pricing_type: agentData.price === 0 ? 'free' : 'paid',
        // Determine enabled permissions for display
        enabledPermissions: agentData.agent_permissions 
          ? agentData.agent_permissions.filter(ap => ap.enabled).map(ap => ap.permission_id)
          : []
      };

      setAgent(transformedAgent);
    } catch (error) {
      console.error('Error fetching agent:', error);
    } finally {
      setLoading(false);
    }
  };

  const setSectionRef = (sectionId, element) => {
    sectionRefs.current[sectionId] = element;
  };

  const scrollToSection = (sectionId) => {
    const section = sectionRefs.current[sectionId];
    if (section) {
      section.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
      });
    }
  };

  if (loading) {
    return (
      <div className="agent-container">
        <div className="agent-header">
          <div className="header-actions">
            <button className="primary-btn" disabled>
              Loading...
            </button>
          </div>
        </div>
        <div className="loading-state">
          <div className="loading-spinner"></div>
          <p>Loading agent details...</p>
        </div>
      </div>
    );
  }

  if (!agent) {
    return (
      <div className="agent-container">
        <div className="agent-header">
          <div className="header-actions">
            <button className="primary-btn" onClick={() => navigate('/agents')}>
              Back to Agents
            </button>
          </div>
        </div>
        <div className="error-state">
          <p>Agent not found. Please try again.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="agent-container">
      <div className="agent-header">
        <div className="header-actions">
          <button 
            className="primary-btn" 
            onClick={handleUseAgent}
            disabled={purchaseLoading}
          >
            {purchaseLoading ? 'Processing...' : (isAgentFree() ? 'Install Free Agent' : 'Use Agent')}
          </button>
          <button 
            className="secondary-btn"
            onClick={handleAddToFavorites}
          >
            ⭐ Favorite
          </button>
        </div>
      </div>

      <div className="agent-layout">
        {/* Dynamic Sidebar on LEFT */}
        <AgentSidebar
          sections={sections}
          activeSection={activeSection}
          onSectionChange={scrollToSection}
          agent={agent}
        />

        <div className="agent-content" ref={contentRef}>
          {/* Description Section */}
          <section
            id="description"
            ref={(el) => setSectionRef('description', el)}
            className="content-section"
          >
            <div className="section-card">
              <div className="agent-hero">
                <div className="agent-basic-info">
                  <h1 className="agent-title">{agent.name}</h1>
                  <p className="agent-subtitle">by {agent.company}</p>
                  <div className="agent-meta">
                    <span className="agent-category">{agent.category}</span>
                    <span className="agent-rating">⭐ {agent.rating}/5 ({agent.ratingCount})</span>
                    <span className="agent-version">v{agent.version}</span>
                    <span className={`pricing-badge ${isAgentFree() ? 'free' : 'paid'}`}>
                      {isAgentFree() ? 'FREE' : `$${agent.price}`}
                    </span>
                  </div>
                </div>
              </div>
              
              <div className="description-content">
                <h2>About This Agent</h2>
                <p className="agent-description">{agent.description}</p>
              </div>
            </div>
          </section>

          {/* Capabilities Section */}
          <section
            id="capabilities"
            ref={(el) => setSectionRef('capabilities', el)}
            className="content-section"
          >
            <div className="section-card">
              <h2>Capabilities</h2>
              <div className="capabilities-grid">
                {agent.capabilities.map((capability, index) => (
                  <div key={index} className="capability-card">
                    <div className="capability-icon">⚡</div>
                    <div className="capability-content">
                      <h4>{capability}</h4>
                      <p>Expert in {capability.toLowerCase()} tasks and operations</p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="usage-stats">
                <h3>Performance Metrics</h3>
                <div className="stats-grid">
                  <div className="stat-card">
                    <div className="stat-value">{agent.usage}</div>
                    <div className="stat-label">Total Uses</div>
                  </div>
                  <div className="stat-card">
                    <div className="stat-value">{agent.downloads}</div>
                    <div className="stat-label">Downloads</div>
                  </div>
                  <div className="stat-card">
                    <div className="stat-value">
                      {agent.rating}/5 {agent.ratingCount > 0 && `(${agent.ratingCount})`}
                    </div>
                    <div className="stat-label">User Rating</div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Permissions Section - Simplified Display Only */}
          <section
            id="permissions"
            ref={(el) => setSectionRef('permissions', el)}
            className="content-section"
          >
            <div className="section-card">
              <h2>Permissions</h2>
              <div className="permissions-description">
                <p>This agent requires the following permissions to function effectively:</p>
              </div>

              <div className="permissions-display">
                {availablePermissions
                  .filter(perm => agent.enabledPermissions?.includes(perm.id))
                  .map(permission => (
                    <div key={permission.id} className="permission-item">
                      <div className="permission-icon">{permission.icon}</div>
                      <div className="permission-info">
                        <h4>{permission.name}</h4>
                        <p>{permission.description}</p>
                      </div>
                    </div>
                  ))
                }
              </div>

              {agent.enabledPermissions?.length === 0 && (
                <div className="no-permissions">
                  <p>This agent doesn't require any special permissions.</p>
                </div>
              )}
            </div>
          </section>

          {/* Technical Details Section */}
          <section
            id="technical"
            ref={(el) => setSectionRef('technical', el)}
            className="content-section"
          >
            <div className="section-card">
              <h2>Technical Details</h2>
              <div className="tech-specs-grid">
                <div className="spec-card">
                  <h3>Agent Information</h3>
                  <div className="spec-list">
                    <div className="spec-item">
                      <label>Agent ID</label>
                      <span>{agent.id}</span>
                    </div>
                    <div className="spec-item">
                      <label>Model</label>
                      <span>{agent.model}</span>
                    </div>
                    <div className="spec-item">
                      <label>Version</label>
                      <span>{agent.version}</span>
                    </div>
                    <div className="spec-item">
                      <label>Status</label>
                      <span className="status-available">Available</span>
                    </div>
                    <div className="spec-item">
                      <label>Pricing</label>
                      <span className={isAgentFree() ? 'text-green-600 font-semibold' : 'text-blue-600 font-semibold'}>
                        {isAgentFree() ? 'Free' : `$${agent.price}`}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="spec-card">
                  <h3>Performance</h3>
                  <div className="spec-list">
                    <div className="spec-item">
                      <label>Total Usage</label>
                      <span>{agent.usage}</span>
                    </div>
                    <div className="spec-item">
                      <label>Download Count</label>
                      <span>{agent.downloads}</span>
                    </div>
                    <div className="spec-item">
                      <label>User Rating</label>
                      <span>{agent.rating}/5 ⭐</span>
                    </div>
                    <div className="spec-item">
                      <label>Last Updated</label>
                      <span>{new Date(agent.lastUpdated).toLocaleDateString()}</span>
                    </div>
                  </div>
                </div>

                <div className="spec-card">
                  <h3>Compatibility</h3>
                  <div className="spec-list">
                    <div className="spec-item">
                      <label>Platform</label>
                      <span>Web & Mobile</span>
                    </div>
                    <div className="spec-item">
                      <label>API Version</label>
                      <span>v1.0+</span>
                    </div>
                    <div className="spec-item">
                      <label>Security Level</label>
                      <span>Standard</span>
                    </div>
                    <div className="spec-item">
                      <label>Requirements</label>
                      <span>None</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Get Started Section */}
          <section
            id="get-started"
            ref={(el) => setSectionRef('get-started', el)}
            className="content-section"
          >
            <div className="section-card">
              <h2>Get Started</h2>
              <div className="get-started-cards">
                <div className="action-card">
                  <div className="action-icon">🚀</div>
                  <h3>{isAgentFree() ? 'Install Free Agent' : 'Use This Agent'}</h3>
                  <p>
                    {isAgentFree() 
                      ? 'Install this free agent immediately. No payment required!'
                      : `Purchase this agent for $${agent.price} and start using it immediately.`
                    }
                  </p>
                  <button 
                    className="primary-btn action-btn"
                    onClick={handleActivateAgent}
                    disabled={purchaseLoading}
                  >
                    {purchaseLoading ? 'Processing...' : (isAgentFree() ? 'Install Now' : `Purchase for $${agent.price}`)}
                  </button>
                </div>

                <div className="action-card">
                  <div className="action-icon">⭐</div>
                  <h3>Add to Favorites</h3>
                  <p>Save this agent to your favorites for quick access later.</p>
                  <button 
                    className="secondary-btn action-btn"
                    onClick={handleAddToFavorites}
                  >
                    Add to Favorites
                  </button>
                </div>

                <div className="action-card">
                  <div className="action-icon">📋</div>
                  <h3>Integration Guide</h3>
                  <p>Learn how to integrate this agent with your existing tools and workflows.</p>
                  <button className="secondary-btn action-btn">
                    View Documentation
                  </button>
                </div>
              </div>

              <div className="quick-tips">
                <h3>Quick Tips</h3>
                <ul className="tips-list">
                  <li>Make sure to review permissions before first use</li>
                  <li>This agent works best when given clear, specific instructions</li>
                  <li>Check back regularly for agent updates and new features</li>
                  {isAgentFree() && (
                    <li>This is a free agent - no payment or subscription required</li>
                  )}
                  {!isAgentFree() && (
                    <li>One-time payment of ${agent.price} - no recurring fees</li>
                  )}
                </ul>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

export default Agent;