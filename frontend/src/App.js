import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import MyAgents from './components/MyAgents';
import Agent from './components/Agent';
import TopNavBar from './components/TopNavBar';
import Footer from './components/Footer';
import AgentCard from './components/AgentCard';
import AgentInstallation from './components/AgentInstallation';
import PaymentPage from './components/PaymentPage'; // ADD THIS IMPORT
import { AuthProvider, useAuth } from './context/AuthContext';
import { marketplaceAPI, validateToken } from './services/marketplace';
import useDebounce from './hooks/useDebounce';
import './css/App.css';
import SignIn from './pages/SignIn';
import SignUp from './pages/SignUp';

function Home() {
  const [agents, setAgents] = useState([]);
  const [recommendedAgents, setRecommendedAgents] = useState([]);
  const [ownedAgents, setOwnedAgents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [category, setCategory] = useState('all');
  const [sortBy, setSortBy] = useState('rating');
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [error, setError] = useState('');
  const [purchaseLoading, setPurchaseLoading] = useState(null);
  const [installLoading, setInstallLoading] = useState(null);
  const [executeLoading, setExecuteLoading] = useState(null);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [pagination, setPagination] = useState({
    totalPages: 1,
    currentPage: 1,
    total: 0
  });

  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // Debounce search term
  const debouncedSearchTerm = useDebounce(searchInput, 300);

  // Update search term when debounced value changes
  useEffect(() => {
    setSearchTerm(debouncedSearchTerm);
  }, [debouncedSearchTerm]);

  useEffect(() => {
    const searchParams = new URLSearchParams(location.search);
    const urlSearch = searchParams.get('search') || '';
    const urlCategory = searchParams.get('category') || 'all';

    setSearchInput(urlSearch);
    setCategory(urlCategory);
  }, [location.search]);

  // Fetch data when filters change
  useEffect(() => {
    fetchAgentsData();
  }, [searchTerm, category, sortBy]);

  // Update recommended agents when agents change
  useEffect(() => {
    if (agents.length > 0) {
      setRecommendedAgents(agents.slice(0, 6));
    }
  }, [agents]);

  // Helper function to determine pricing type
  const getPricingType = (agent) => {
    return agent.price === 0 || agent.price === 0.00 ? 'free' : 'paid';
  };

  const fetchAgentsData = async () => {
    try {
      setLoading(true);
      setError('');

      // Fetch agents from backend
      const agentsResponse = await marketplaceAPI.getAgents({
        search: searchTerm,
        category: category !== 'all' ? category : undefined,
        sortBy: sortBy,
        limit: 100
      });

      let agents = agentsResponse.agents || [];

      // Add pricing_type to each agent based on price
      agents = agents.map(agent => ({
        ...agent,
        pricing_type: getPricingType(agent)
      }));

      // Update pagination info from backend
      setPagination({
        totalPages: agentsResponse.totalPages || 1,
        currentPage: agentsResponse.currentPage || 1,
        total: agentsResponse.total || agents.length
      });

      // If user is logged in, also fetch their purchases to show owned status
      if (user) {
        try {
          const purchasesResponse = await marketplaceAPI.getUserPurchases();
          const ownedAgentIds = purchasesResponse.purchases?.map(purchase => purchase.agent_id) || [];
          setOwnedAgents(ownedAgentIds);
        } catch (purchaseError) {
          console.error('Error fetching user purchases:', purchaseError);
        }
      } else {
        setOwnedAgents([]);
      }

      setAgents(agents);
      setCurrentSlide(0);
    } catch (error) {
      console.error('Error fetching agents data:', error);
      setError('Failed to load agents data');
      setAgents([]);
      setRecommendedAgents([]);
    } finally {
      setLoading(false);
    }
  };

  const handleNextSlide = () => {
    const totalSlides = Math.ceil(agents.length / 3);
    setCurrentSlide(prev => (prev + 1) % totalSlides);
  };

  const handlePrevSlide = () => {
    const totalSlides = Math.ceil(agents.length / 3);
    setCurrentSlide(prev => (prev - 1 + totalSlides) % totalSlides);
  };

  const getCurrentSlideAgents = () => {
    const startIndex = currentSlide * 3;
    return agents.slice(startIndex, startIndex + 3);
  };

  // UPDATED: handlePurchase function with PaymentPage navigation
 // In your App.js - Updated handlePurchase function
const handlePurchase = async (agent) => {
  if (!user) {
    navigate('/signin', { state: { from: `/agents/${agent.id}` } });
    return;
  }

  setPurchaseLoading(agent.id);
  try {
    console.log('🛒 Starting purchase for agent:', agent.id);

    const result = await marketplaceAPI.createPurchase(agent.id);

    // If it's a paid agent and purchase was created successfully, navigate to payment page
    if (agent.price > 0 && result.purchase) {
      navigate('/payment', {
        state: {
          purchase: result.purchase,
          agent: agent
        }
      });
      return;
    }

    // For free agents, navigate to installation page
    if (agent.price === 0 && result.purchase) {
      navigate(`/agents/${agent.id}/install`, {
        state: {
          purchase: result.purchase,
          agent: agent,
          isFree: true
        }
      });
      return;
    }

  } catch (error) {
    console.error('❌ Purchase failed:', error);
    
    // Handle "already owned" error specifically - navigate to installation page
    if (error.message.includes('You already own this agent') && agent.price === 0) {
      // Try to find the existing purchase and navigate to installation
      try {
        const purchasesResponse = await marketplaceAPI.getUserPurchases();
        const existingPurchase = purchasesResponse.purchases?.find(
          p => p.agent_id === agent.id
        );
        
        if (existingPurchase) {
          navigate(`/agents/${agent.id}/install`, {
            state: {
              purchase: existingPurchase,
              agent: agent,
              isFree: true,
              alreadyOwned: true
            }
          });
        } else {
          // If no purchase found but agent is owned, create a new purchase and navigate
          const newPurchase = await marketplaceAPI.createPurchase(agent.id);
          navigate(`/agents/${agent.id}/install`, {
            state: {
              purchase: newPurchase.purchase,
              agent: agent,
              isFree: true
            }
          });
        }
      } catch (installError) {
        console.error('Navigation failed:', installError);
        alert('Failed to proceed with installation. Please try again.');
      }
    } else {
      alert(`Purchase failed: ${error.message}`);
    }
  } finally {
    setPurchaseLoading(null);
  }
};

  const handleInstall = async (agent) => {
    if (!user) {
      setShowAuthModal(true);
      return;
    }

    try {
      setInstallLoading(agent.id);
      setError('');

      const installResponse = await marketplaceAPI.installSecureAgent(agent.id);

      if (installResponse.success) {
        alert('Agent installed securely! You can now execute it.');
        await fetchAgentsData();
      } else {
        throw new Error('Installation failed');
      }
    } catch (error) {
      console.error('Installation error:', error);
      setError('Installation failed. Please try again.');
    } finally {
      setInstallLoading(null);
    }
  };

  const handleExecute = async (agent) => {
    if (!user) {
      setShowAuthModal(true);
      return;
    }

    try {
      setExecuteLoading(agent.id);
      setError('');

      const prompt = window.prompt('Enter a prompt for the agent:');
      if (!prompt) return;

      const executeResponse = await marketplaceAPI.executeSecureAgent(agent.id, prompt);

      if (executeResponse.success) {
        alert(`Agent executed successfully!\n\nResult: ${executeResponse.result}`);
      } else {
        throw new Error('Execution failed');
      }
    } catch (error) {
      console.error('Execution error:', error);
      setError('Execution failed. Please try again.');
    } finally {
      setExecuteLoading(null);
    }
  };

  const handleAgentSelect = (agent) => {
    navigate(`/agents/${agent.id}`);
  };

  const currentAgents = getCurrentSlideAgents();
  const totalSlides = Math.ceil(agents.length / 3);

  return (
    <div className="home-container">
      {/* Full Width Hero Section */}
      <section className="hero-section full-width">
        <div className="hero-content full-width-content">
          <h1>Discover Powerful AI Agents</h1>
          <p>Enhance your business with our curated collection of intelligent AI agents. From customer service to data analysis, find the perfect solution.</p>
        </div>
      </section>

      {/* Agents Carousel Section */}
      <section className="agents-carousel-section">
        <div className="section-header">
          <h2>Featured Agents</h2>
          {totalSlides > 1 && (
            <div className="slide-counter">
              {currentSlide + 1} / {totalSlides}
            </div>
          )}
        </div>

        {loading ? (
          <div className="loading-state">
            <div className="loading-spinner"></div>
            <p>Loading agents...</p>
          </div>
        ) : agents.length > 0 ? (
          <div className="carousel-container">
            {totalSlides > 1 && (
              <button
                className="carousel-arrow carousel-prev"
                onClick={handlePrevSlide}
                aria-label="Previous agents"
              >
                ‹
              </button>
            )}

            <div className="carousel-track">
              {currentAgents.map(agent => (
                <div key={agent.id} className="compact-agent-card">
                  <div className="compact-agent-header">
                    <h3 className="compact-agent-name">{agent.name}</h3>
                    <span className={`price-tag ${getPricingType(agent)}`}>
                      {getPricingType(agent).toUpperCase()}
                    </span>
                  </div>
                  <p className="compact-agent-description">
                    {agent.description && agent.description.length > 120
                      ? `${agent.description.substring(0, 120)}...`
                      : agent.description}
                  </p>
                  <div className="compact-agent-actions">
                    <button
                      className="view-details-btn"
                      onClick={() => handleAgentSelect(agent)}
                    >
                      View Details
                    </button>
                    {user && (
                      <button
                        className={`action-btn ${ownedAgents.includes(agent.id) ? 'owned' : 'purchase'}`}
                        onClick={() => ownedAgents.includes(agent.id) ? handleInstall(agent) : handlePurchase(agent)}
                        disabled={purchaseLoading === agent.id || installLoading === agent.id}
                      >
                        {purchaseLoading === agent.id || installLoading === agent.id ? (
                          'Loading...'
                        ) : ownedAgents.includes(agent.id) ? (
                          'Install'
                        ) : (
                          getPricingType(agent) === 'free' ? 'Get Free' : 'Get Agent'
                        )}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {totalSlides > 1 && (
              <button
                className="carousel-arrow carousel-next"
                onClick={handleNextSlide}
                aria-label="Next agents"
              >
                ›
              </button>
            )}
          </div>
        ) : (
          <div className="no-results">
            <h3>No agents found</h3>
            <p>Try adjusting your search or filters</p>
            <button
              className="clear-filters-btn"
              onClick={() => {
                setSearchInput('');
                setCategory('all');
                setSortBy('rating');
              }}
            >
              Clear All Filters
            </button>
          </div>
        )}
      </section>

      {/* Recommendations Section */}
      {recommendedAgents.length > 0 && (
        <section className="recommendations-section">
          <div className="recommendations-header">
            <h2>Recommendations</h2>
          </div>
          <div className="recommendations-grid">
            {recommendedAgents.slice(0, 3).map(agent => (
              <div key={agent.id} className="recommendation-card">
                <div className="recommendation-header">
                  <h4 className="recommendation-name">{agent.name}</h4>
                  <span className={`recommendation-price ${getPricingType(agent)}`}>
                    {getPricingType(agent).toUpperCase()}
                  </span>
                </div>
                <p className="recommendation-description">
                  {agent.description && agent.description.length > 100
                    ? `${agent.description.substring(0, 100)}...`
                    : agent.description}
                </p>
                <div className="recommendation-actions">
                  <button
                    className="view-details-btn small"
                    onClick={() => handleAgentSelect(agent)}
                  >
                    Details
                  </button>
                  {user && !ownedAgents.includes(agent.id) && (
                    <button
                      className="get-agent-btn small"
                      onClick={() => handlePurchase(agent)}
                      disabled={purchaseLoading === agent.id}
                    >
                      {purchaseLoading === agent.id ? '...' : (getPricingType(agent) === 'free' ? 'Get Free' : 'Get')}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

// Placeholder components for other routes
function Explore() {
  return (
    <div className="page-container">
      <h1>Explore</h1>
      <p>Discover amazing content and features.</p>
    </div>
  );
}

function About() {
  return (
    <div className="page-container">
      <h1>About</h1>
      <p>Learn more about our platform and mission.</p>
    </div>
  );
}

function Help() {
  return (
    <div className="page-container">
      <h1>Help & Support</h1>
      <p>Get assistance and find answers to your questions.</p>
    </div>
  );
}

// Main app content with routing
function AppContent() {
  const [showAuthModal, setShowAuthModal] = useState(false);
  const { user } = useAuth();

  return (
    <div className="app">
      <TopNavBar onShowAuthModal={() => setShowAuthModal(true)} />

      <div className="main-content">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/explore" element={<Explore />} />
          <Route
            path="/agents"
            element={
              user ? (
                <MyAgents
                  user={user}
                  onShowAuthModal={() => setShowAuthModal(true)}
                />
              ) : (
                <div className="page-container">
                  <h1>My Agents</h1>
                  <div className="auth-required-message">
                    <p>Please sign in to view your agents.</p>
                    <button
                      className="btn-primary"
                      onClick={() => setShowAuthModal(true)}
                    >
                      Sign In
                    </button>
                  </div>
                </div>
              )
            }
          />
          <Route
            path="/agents/:agentId"
            element={<Agent user={user} />}
          />
          <Route path="/about" element={<About />} />
          <Route path="/help" element={<Help />} />
          <Route path="/signin" element={<SignIn />} />
          <Route path="/signup" element={<SignUp />} />
          <Route path="/agents/:agentId/install" element={<AgentInstallation />} />
          <Route path="/payment" element={<PaymentPage />} /> {/* ADD THIS ROUTE */}
        </Routes>
      </div>

      {/* Footer */}
      <Footer />
    </div>
  );
}

function App() {
  return (
    <AuthProvider>
      <Router>
        <AppContent />
      </Router>
    </AuthProvider>
  );
}

export default App;