import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { marketplaceAPI } from '../services/marketplace';
import AgentCard from './AgentCard'; // Import the fixed AgentCard
import '../css/Marketplace.css';

// Custom debounce hook
const useDebounce = (value, delay) => {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);

  return debouncedValue;
};

const Marketplace = () => {
  const [agents, setAgents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [category, setCategory] = useState('all');
  const [sortBy, setSortBy] = useState('created_at_desc');
  const [error, setError] = useState('');

  const navigate = useNavigate();

  // Debounce search term - 300ms delay
  const debouncedSearchTerm = useDebounce(searchInput, 300);

  // Update the actual search term when debounced value changes
  useEffect(() => {
    setSearchTerm(debouncedSearchTerm);
  }, [debouncedSearchTerm]);

  // Fetch data when filters change
  useEffect(() => {
    fetchMarketplaceData();
  }, [searchTerm, category, sortBy]);

  const fetchMarketplaceData = async () => {
    try {
      setLoading(true);
      setError('');

      console.log('Fetching with search:', searchTerm, 'category:', category);

      const agentsResponse = await marketplaceAPI.getAgents({
        search: searchTerm,
        limit: 100
      });

      let agents = agentsResponse.agents || [];

      // Apply category filter client-side
      if (category !== 'all') {
        agents = agents.filter(agent => agent.category === category);
      }

      // Apply sorting client-side
      agents = sortAgents(agents, sortBy);

      setAgents(agents);
    } catch (error) {
      console.error('Error fetching marketplace data:', error);
      setError('Failed to load marketplace data');
    } finally {
      setLoading(false);
    }
  };

  const sortAgents = (agents, sortBy) => {
    if (!agents || !sortBy) return agents;

    const sortedAgents = [...agents];

    // Helper function to get rating for sorting
    const getRating = (agent) => {
      const rating = agent.rating;
      if (!rating) return 0;
      if (typeof rating === 'object') return rating.average || 0;
      return Number(rating) || 0;
    };

    switch (sortBy) {
      case 'name_asc':
        return sortedAgents.sort((a, b) => (a.name || '').localeCompare(b.name || ''));

      case 'name_desc':
        return sortedAgents.sort((a, b) => (b.name || '').localeCompare(a.name || ''));

      case 'created_at_desc':
        return sortedAgents.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

      case 'created_at_asc':
        return sortedAgents.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));

      case 'rating':
        return sortedAgents.sort((a, b) => getRating(b) - getRating(a));

      default:
        return sortedAgents;
    }
  };

  const handleInstallAgent = async (agent) => {
    alert(`To install ${agent.name}, please sign in. Installation will make this agent available for execution.`);
  };

  const handleExecuteAgent = async (agent) => {
    if (agent.security?.isInstalled) {
      const prompt = window.prompt(`Enter a prompt for ${agent.name}:`);
      if (prompt) {
        alert(`Executing ${agent.name} with prompt: "${prompt}"\n\nThis would run the agent in a secure environment.`);
      }
    } else {
      alert(`Please install ${agent.name} first to execute it.`);
    }
  };

  const handleViewDetails = (agent) => {
    navigate(`/agents/${agent.id}`);
  };

  const handleRefresh = () => {
    fetchMarketplaceData();
  };

  if (loading) {
    return (
      <div className="marketplace">
        <div className="loading-state">
          <div className="loading-spinner"></div>
          <p>Loading marketplace...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="marketplace-page">
      <div className="marketplace-header">
        <div className="header-left">
          <button
            className="back-button"
            onClick={() => navigate('/')}
            title="Back to Home"
          >
            ← Back
          </button>
          <div className="header-title">
            <h1>AI Agents Marketplace</h1>
            <p>Discover and explore powerful AI agents</p>
          </div>
        </div>

        <div className="marketplace-stats">
          <span className="agents-count">{agents.length} agents available</span>
          <button
            className="refresh-btn"
            onClick={handleRefresh}
            title="Refresh marketplace"
          >
            ↻ Refresh
          </button>
        </div>
      </div>

      <div className="marketplace-content">
        {error && (
          <div className="error-message">
            {error}
            <button onClick={() => setError('')} className="dismiss-error">×</button>
          </div>
        )}

        <div className="marketplace-filters">
          <input
            type="text"
            placeholder="Search agents by name, description, or capabilities..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="search-input"
          />

          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="all">All Categories</option>
            <option value="productivity">Productivity</option>
            <option value="development">Development</option>
            <option value="creative">Creative</option>
            <option value="business">Business</option>
            <option value="education">Education</option>
            <option value="customer-service">Customer Service</option>
            <option value="sales">Sales</option>
            <option value="marketing">Marketing</option>
            <option value="analytics">Analytics</option>
            <option value="finance">Finance</option>
            <option value="hr">HR</option>
          </select>

          <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
            <option value="rating">Highest Rated</option>
            <option value="created_at_desc">Newest First</option>
            <option value="created_at_asc">Oldest First</option>
            <option value="name_asc">Name A-Z</option>
            <option value="name_desc">Name Z-A</option>
          </select>
        </div>

        <div className="agents-grid">
          {agents.length > 0 ? (
            agents.map(agent => (
              <AgentCard
                key={agent.id}
                agent={agent}
                onInstall={handleInstallAgent}
                onExecute={handleExecuteAgent}
                onViewDetails={handleViewDetails}
              />
            ))
          ) : (
            <div className="no-results">
              <h3>No agents found</h3>
              <p>Try adjusting your search or filters</p>
              <button
                className="clear-filters-btn"
                onClick={() => {
                  setSearchInput('');
                  setCategory('all');
                }}
              >
                Clear Filters
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Marketplace;