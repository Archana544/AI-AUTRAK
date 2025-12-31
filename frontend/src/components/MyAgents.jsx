import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { marketplaceAPI } from '../services/marketplace';
import '../css/MyAgents.css';

const MyAgents = ({ onAgentSelect }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [categories, setCategories] = useState([]);
  const [agents, setAgents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [permissions, setPermissions] = useState([]);
  const navigate = useNavigate();
  const location = useLocation();

  const defaultPermissions = [
    { id: 'notifications', name: 'Notifications', description: 'Send and receive notifications' },
    { id: 'calendar', name: 'Calendar', description: 'Access and manage calendar events' },
    { id: 'mails', name: 'Email', description: 'Read and send emails' },
    { id: 'files', name: 'File System', description: 'Access local files and documents' },
    { id: 'contacts', name: 'Contacts', description: 'Access contact information' },
    { id: 'location', name: 'Location', description: 'Access device location' },
    { id: 'camera', name: 'Camera', description: 'Access camera and take photos' },
    { id: 'microphone', name: 'Microphone', description: 'Access microphone for voice input' }
  ];

  useEffect(() => {
    const searchParams = new URLSearchParams(location.search);
    const urlSearch = searchParams.get('search') || '';
    const urlCategory = searchParams.get('category') || 'all';

    setSearchTerm(urlSearch);
    setSelectedCategory(urlCategory);
  }, [location.search]);

  useEffect(() => {
    fetchAllAgents();
    fetchPermissions();
  }, []);

  useEffect(() => {
    if (!loading) {
      console.log('Filters changed - search:', searchTerm, 'category:', selectedCategory);
    }
  }, [searchTerm, selectedCategory, loading]);

  const fetchPermissions = async () => {
    setPermissions(defaultPermissions);
  };

  const fetchAllAgents = async () => {
    try {
      setLoading(true);
      console.log('Fetching all agents from marketplace...');

      const agentsResponse = await marketplaceAPI.getAgents({
        limit: 100
      });

      console.log('All agents data:', agentsResponse);

      if (!agentsResponse.agents || agentsResponse.agents.length === 0) {
        console.log('No agents found in marketplace');
        setAgents([]);
        setLoading(false);
        return;
      }

      // Transform the data to match our component structure
      const transformedAgents = agentsResponse.agents.map(agent => {
        const permissionsObj = {};
        defaultPermissions.forEach(perm => {
          permissionsObj[perm.id] = agent.security?.isInstalled || false;
        });

        // Handle rating properly - ensure it's a number, not an object
        const rating = agent.rating || {};
        const averageRating = typeof rating === 'object' ? rating.average : rating;
        const ratingCount = typeof rating === 'object' ? rating.count : 0;

        return {
          id: agent.id,
          name: agent.name,
          description: agent.description || 'No description available',
          status: 'available',
          model: 'AI Model',
          capabilities: agent.capabilities || ['General Assistance'],
          usage: agent.usage_count ? `${agent.usage_count} uses` : '0 uses',
          permissions: permissionsObj,
          created_at: agent.created_at,
          version: agent.version,
          category: agent.category || 'Uncategorized',
          rating: averageRating, // Now this is always a number
          ratingCount: ratingCount, // Separate property for count
          developer: agent.developer,
          security: agent.security || { isInstalled: false },
          price: agent.price || 0,
          download_count: agent.download_count,
          enabled_permissions: agent.enabled_permissions,
          actions: agent.actions,
          usage_count: agent.usage_count // Make sure this is included
        };
      });

      console.log('Transformed all agents:', transformedAgents);
      setAgents(transformedAgents);

      // Extract unique categories from agents
      const uniqueCategories = [...new Set(transformedAgents
        .map(agent => agent.category)
        .filter(category => category && category !== 'Uncategorized')
      )].sort();

      setCategories(uniqueCategories);
      console.log('Available categories:', uniqueCategories);

    } catch (error) {
      console.error('Error fetching all agents:', error);
      setAgents([]);
      setCategories([]);
    } finally {
      setLoading(false);
    }
  };

  // Enhanced filter function with category support
  const filteredAgents = agents.filter(agent => {
    // If a specific category is selected, filter by category first
    if (selectedCategory !== 'all' && agent.category !== selectedCategory) {
      return false;
    }

    // Then apply search term filter
    if (searchTerm) {
      const searchLower = searchTerm.toLowerCase();
      return (
        agent.name.toLowerCase().includes(searchLower) ||
        agent.description.toLowerCase().includes(searchLower) ||
        (agent.capabilities && agent.capabilities.some(cap =>
          cap.toLowerCase().includes(searchLower)
        )) ||
        (agent.developer?.company_name && agent.developer.company_name.toLowerCase().includes(searchLower)) ||
        (agent.category && agent.category.toLowerCase().includes(searchLower))
      );
    }

    return true;
  });

  const handleAgentClick = (agent) => {
    navigate(`/agents/${agent.id}`);
    if (onAgentSelect) {
      onAgentSelect(agent);
    }
  };

  const handleCategoryChange = (category) => {
    setSelectedCategory(category);
  };

  const clearFilters = () => {
    setSearchTerm('');
    setSelectedCategory('all');
  };

  const getEnabledPermissionsCount = (agentPermissions) => {
    if (!agentPermissions) return 0;
    return Object.values(agentPermissions).filter(Boolean).length;
  };

  const getPermissionName = (permissionId) => {
    const permission = permissions.find(p => p.id === permissionId);
    return permission ? permission.name : permissionId;
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'Unknown date';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const handleInstallAgent = async (agent, e) => {
    e.stopPropagation();
    alert(`To install ${agent.name}, please sign in. Installation will make this agent available for execution.`);
  };

  const handleExecuteAgent = async (agent, e) => {
    e.stopPropagation();

    if (agent.security?.isInstalled) {
      const prompt = window.prompt(`Enter a prompt for ${agent.name}:`);
      if (prompt) {
        alert(`Executing ${agent.name} with prompt: "${prompt}"\n\nThis would run the agent in a secure environment.`);
      }
    } else {
      alert(`Please install ${agent.name} first to execute it.`);
    }
  };

  return (
    <div className="chat-area">
      <div className="chat-header">
        <div className="header-left">
          <button
            className="back-button"
            onClick={() => navigate('/')}
            title="Back to Home"
          >
            ←
          </button>
          <div className="tab-title">
            <h2>All AI Agents</h2>
            <span className="subtitle">Browse and discover all available AI assistants</span>
          </div>
        </div>
      </div>

      <div className="main-content-scrollable">
        <div className="tab-content-full">
          <div className="tab-sections">
            {/* Search and Filter Section */}
            <div className="tab-section">
              <div className="search-filter-container">
                {/* Search Input */}
                <div className="search-container">
                  <input
                    type="text"
                    placeholder="Search agents by name, description, capabilities, developer, or category..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="search-input-large"
                  />
                </div>

                {/* Category Filter */}
                <div className="category-filter-container">
                  <label htmlFor="category-select" className="filter-label">Filter by Category:</label>
                  <select
                    id="category-select"
                    value={selectedCategory}
                    onChange={(e) => handleCategoryChange(e.target.value)}
                    className="category-select"
                  >
                    <option value="all">All Categories</option>
                    {categories.map(category => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Filter Stats and Controls */}
                <div className="filter-controls">
                  <div className="search-stats">
                    <span>
                      {filteredAgents.length} of {agents.length} agents
                      {selectedCategory !== 'all' && ` in "${selectedCategory}"`}
                      {searchTerm && ` matching "${searchTerm}"`}
                    </span>
                  </div>

                  <div className="filter-buttons">
                    {(searchTerm || selectedCategory !== 'all') && (
                      <button
                        className="clear-filters-btn"
                        onClick={clearFilters}
                        title="Clear all filters"
                      >
                        ✕ Clear Filters
                      </button>
                    )}
                    <button
                      className="refresh-button"
                      onClick={fetchAllAgents}
                      title="Refresh agents"
                    >
                      ↻ Refresh
                    </button>
                  </div>
                </div>
              </div>

              {/* Active Filters Display */}
              {(searchTerm || selectedCategory !== 'all') && (
                <div className="active-filters">
                  <span className="active-filters-label">Active filters:</span>
                  {selectedCategory !== 'all' && (
                    <span className="filter-tag">
                      Category: {selectedCategory}
                      <button onClick={() => setSelectedCategory('all')}>×</button>
                    </span>
                  )}
                  {searchTerm && (
                    <span className="filter-tag">
                      Search: "{searchTerm}"
                      <button onClick={() => setSearchTerm('')}>×</button>
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Agents Grid */}
            <div className="tab-section">
              {loading ? (
                <div className="loading-state">
                  <div className="loading-spinner"></div>
                  <p>Loading agents...</p>
                </div>
              ) : agents.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-state-icon">🤖</div>
                  <h3>No agents available</h3>
                  <p>Check back later or try refreshing the page</p>
                  <button
                    className="browse-marketplace-btn"
                    onClick={fetchAllAgents}
                  >
                    Try Again
                  </button>
                </div>
              ) : (
                <div className="agents-grid">
                  {filteredAgents.map(agent => (
                    <div
                      key={agent.id}
                      className="agent-card clickable"
                      onClick={() => handleAgentClick(agent)}
                    >
                      <div className="agent-header">
                        <h3>{agent.name}</h3>
                        <div className="agent-badges">
                          <div className={`agent-badge category-badge ${agent.category?.toLowerCase().replace(/\s+/g, '-')}`}>
                            {agent.category}
                          </div>
                          <div className={`agent-badge ${agent.status}`}>
                            {agent.status || 'Available'}
                          </div>
                          {agent.security?.isInstalled && (
                            <div className="agent-badge installed">
                              Installed
                            </div>
                          )}
                          {agent.price === 0 ? (
                            <div className="agent-badge free">
                              Free
                            </div>
                          ) : (
                            <div className="agent-badge paid">
                              ${agent.price}
                            </div>
                          )}
                        </div>
                      </div>

                      <p className="agent-description">{agent.description}</p>

                      {/* Developer Info */}
                      <div className="agent-developer">
                        By {agent.developer?.company_name || agent.developer?.name || 'Unknown Developer'}
                      </div>

                      {/* Agent Stats - FIXED: Now using rating (number) and ratingCount */}
                      <div className="agent-stats">
                        <div className="agent-rating">
                          ⭐ {agent.rating || 0} {agent.ratingCount > 0 && `(${agent.ratingCount})`}
                        </div>
                        <div className="agent-usage">
                          👥 {agent.usage_count || 0} users
                        </div>
                        {agent.download_count > 0 && (
                          <div className="agent-downloads">
                            📥 {agent.download_count} downloads
                          </div>
                        )}
                      </div>

                      {/* Category - More prominent now */}
                      {agent.category && (
                        <div className="agent-category-display">
                          <strong>Category:</strong>
                          <span
                            className="category-link"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleCategoryChange(agent.category);
                            }}
                            title={`Show all ${agent.category} agents`}
                          >
                            {agent.category}
                          </span>
                        </div>
                      )}

                      <div className="agent-capabilities">
                        <h4>Capabilities:</h4>
                        <div className="capabilities-list">
                          {agent.capabilities && agent.capabilities.map((capability, index) => (
                            <span key={index} className="capability-tag">
                              {capability}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="agent-permissions-summary">
                        <div className="permissions-header">
                          <h4>Permissions:</h4>
                          <span className="permissions-count">
                            {agent.enabled_permissions || 0} enabled
                          </span>
                        </div>
                        <div className="permissions-preview">
                          {agent.enabled_permissions > 0 ? (
                            <span className="permission-tag">
                              {agent.enabled_permissions} permissions enabled
                            </span>
                          ) : (
                            <span className="no-permissions">No permissions required</span>
                          )}
                        </div>
                      </div>

                      <div className="agent-footer">
                        <div className="agent-meta">
                          <span className="agent-version">v{agent.version || '1.0.0'}</span>
                          <span className="agent-date">
                            Added: {formatDate(agent.created_at)}
                          </span>
                        </div>
                        <div className="agent-actions">
                          {agent.security?.isInstalled ? (
                            <button
                              className="execute-btn"
                              onClick={(e) => handleExecuteAgent(agent, e)}
                            >
                              Execute
                            </button>
                          ) : (
                            <button
                              className="install-btn"
                              onClick={(e) => handleInstallAgent(agent, e)}
                            >
                              Install
                            </button>
                          )}
                          <button
                            className="details-btn"
                            onClick={() => handleAgentClick(agent)}
                          >
                            Details →
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* No Results Message */}
            {!loading && agents.length > 0 && filteredAgents.length === 0 && (
              <div className="tab-section">
                <div className="empty-state">
                  <h3>No agents match your filters</h3>
                  <p>
                    {selectedCategory !== 'all' && searchTerm
                      ? `No agents found in "${selectedCategory}" category matching "${searchTerm}"`
                      : selectedCategory !== 'all'
                        ? `No agents found in "${selectedCategory}" category`
                        : `No agents found matching "${searchTerm}"`
                    }
                  </p>
                  <button
                    className="browse-marketplace-btn"
                    onClick={clearFilters}
                  >
                    Clear Filters & Show All Agents
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default MyAgents;