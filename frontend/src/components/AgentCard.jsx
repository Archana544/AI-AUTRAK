import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom'; // ADD THIS IMPORT
import { useAuth } from '../context/AuthContext';
import { marketplaceAPI } from '../services/marketplace';
import '../css/AgentCard.css';

// Purchase button component with card details form
const AgentPurchaseButton = ({ 
  agent, 
  isOwned, 
  onPurchaseComplete,
  isLoading 
}) => {
  const navigate = useNavigate(); // ADD THIS HOOK
  const [purchaseState, setPurchaseState] = useState(isOwned ? 'completed' : 'idle');
  const [showCardForm, setShowCardForm] = useState(false);
  const [error, setError] = useState(null);
  const [cardDetails, setCardDetails] = useState({
    cardNumber: '',
    expiryDate: '',
    cvv: '',
    name: ''
  });

  const { user } = useAuth();

  const handlePurchase = async () => {
    if (!user) {
      alert('Please sign in to purchase agents');
      return;
    }

    try {
      setError(null);
      
      if (agent.price === 0) {
        // Free agent - navigate to installation page
        navigate(`/agents/${agent.id}/install`, {
          state: {
            agent: agent,
            isFree: true
          }
        });
        return; // ADD RETURN TO STOP EXECUTION
      } else {
        // Paid agent - show card form
        setShowCardForm(true);
        setPurchaseState('payment');
      }
    } catch (error) {
      console.error('Purchase failed:', error);
      setError(error.message);
      setPurchaseState('idle');
    }
  };

  // REMOVE THIS FUNCTION - It's no longer needed since we navigate to installation page
  // const handleFreeAgentInstall = async (purchaseId) => {
  //   ... 
  // };

  const handleCardPayment = async (e) => {
    e.preventDefault();
    
    if (!validateCardDetails()) {
      return;
    }

    try {
      setError(null);
      setPurchaseState('processing');

      // Create purchase first
      const result = await marketplaceAPI.createPurchase(agent.id);
      
      // Process payment with card details
      const paymentResult = await marketplaceAPI.processCardPayment(
        result.purchase.id,
        cardDetails
      );

      if (paymentResult.success) {
        // Install the agent after successful payment
        setPurchaseState('installing');
        await marketplaceAPI.installAgent(result.purchase.id);
        
        setPurchaseState('completed');
        setShowCardForm(false);
        
        // Navigate to success page or show success message
        navigate(`/agents/${agent.id}/install`, {
          state: {
            agent: agent,
            purchase: result.purchase,
            isPaid: true
          }
        });
        
        if (onPurchaseComplete) {
          onPurchaseComplete(result.purchase);
        }
      } else {
        throw new Error(paymentResult.error || 'Payment failed');
      }
    } catch (error) {
      console.error('Payment failed:', error);
      setError(error.message);
      setPurchaseState('payment');
    }
  };

  const validateCardDetails = () => {
    const { cardNumber, expiryDate, cvv, name } = cardDetails;
    
    if (!cardNumber || cardNumber.replace(/\s/g, '').length !== 16) {
      setError('Please enter a valid 16-digit card number');
      return false;
    }
    
    if (!expiryDate || !expiryDate.match(/^(0[1-9]|1[0-2])\/([0-9]{2})$/)) {
      setError('Please enter a valid expiry date (MM/YY)');
      return false;
    }
    
    if (!cvv || cvv.length !== 3) {
      setError('Please enter a valid 3-digit CVV');
      return false;
    }
    
    if (!name) {
      setError('Please enter the name on card');
      return false;
    }
    
    setError(null);
    return true;
  };

  const handleCardInputChange = (e) => {
    const { name, value } = e.target;
    
    // Format card number with spaces
    if (name === 'cardNumber') {
      const formattedValue = value.replace(/\s/g, '').replace(/(\d{4})/g, '$1 ').trim();
      setCardDetails(prev => ({
        ...prev,
        [name]: formattedValue
      }));
    }
    // Format expiry date
    else if (name === 'expiryDate') {
      const formattedValue = value.replace(/\D/g, '').replace(/(\d{2})(\d)/, '$1/$2');
      setCardDetails(prev => ({
        ...prev,
        [name]: formattedValue
      }));
    }
    else {
      setCardDetails(prev => ({
        ...prev,
        [name]: value
      }));
    }
  };

  const getButtonText = () => {
    if (isOwned) return 'Owned ✅';

    switch (purchaseState) {
      case 'purchasing':
        return 'Processing...';
      case 'payment':
        return 'Proceed to Payment';
      case 'processing':
        return 'Processing Payment...';
      case 'installing':
        return agent.price === 0 ? 'Installing... 🎁' : 'Installing...';
      case 'completed':
        return 'Installed ✅';
      default:
        return agent.price === 0 ? 'Install Free' : `Purchase - $${agent.price}`;
    }
  };

  const isButtonDisabled = () => {
    return isOwned || ['purchasing', 'processing', 'installing', 'completed'].includes(purchaseState);
  };

  // If already owned, show simple owned state
  if (isOwned) {
    return (
      <button
        className="btn-owned"
        disabled={true}
      >
        {getButtonText()}
      </button>
    );
  }

  return (
    <div className="purchase-container">
      {error && (
        <div className="error-message">
          {error}
        </div>
      )}

      {showCardForm && (
        <div className="card-form">
          <h4>Payment Details</h4>
          <form onSubmit={handleCardPayment}>
            <div className="form-group">
              <label>Name on Card</label>
              <input
                type="text"
                name="name"
                value={cardDetails.name}
                onChange={handleCardInputChange}
                placeholder="John Doe"
                required
              />
            </div>
            
            <div className="form-group">
              <label>Card Number</label>
              <input
                type="text"
                name="cardNumber"
                value={cardDetails.cardNumber}
                onChange={handleCardInputChange}
                placeholder="1234 5678 9012 3456"
                maxLength="19"
                required
              />
            </div>
            
            <div className="form-row">
              <div className="form-group">
                <label>Expiry Date</label>
                <input
                  type="text"
                  name="expiryDate"
                  value={cardDetails.expiryDate}
                  onChange={handleCardInputChange}
                  placeholder="MM/YY"
                  maxLength="5"
                  required
                />
              </div>
              
              <div className="form-group">
                <label>CVV</label>
                <input
                  type="text"
                  name="cvv"
                  value={cardDetails.cvv}
                  onChange={handleCardInputChange}
                  placeholder="123"
                  maxLength="3"
                  required
                />
              </div>
            </div>
            
            <div className="form-actions">
              <button 
                type="button" 
                className="btn-cancel"
                onClick={() => {
                  setShowCardForm(false);
                  setPurchaseState('idle');
                }}
              >
                Cancel
              </button>
              <button 
                type="submit" 
                className="btn-pay"
                disabled={purchaseState === 'processing'}
              >
                {purchaseState === 'processing' ? 'Processing...' : `Pay $${agent.price}`}
              </button>
            </div>
          </form>
        </div>
      )}

      {purchaseState === 'installing' && (
        <div className="installing-overlay">
          <div className="spinner"></div>
          <p>Installing {agent.name}...</p>
        </div>
      )}

      {!showCardForm && purchaseState !== 'installing' && (
        <button
          onClick={handlePurchase}
          disabled={isButtonDisabled()}
          className={`purchase-btn ${purchaseState} ${agent.price === 0 ? 'free' : 'paid'}`}
        >
          {getButtonText()}
        </button>
      )}
    </div>
  );
};

// Main AgentCard component
const AgentCard = ({
  agent,
  isOwned,
  onPurchaseComplete,
  onViewDetails,
  onInstall,
  onExecute,
  isLoading,
}) => {
  const navigate = useNavigate();
  const { user: authUser } = useAuth();

  const handleCardClick = () => {
    if (onViewDetails) {
      onViewDetails(agent);
    } else {
      navigate(`/agents/${agent.id}`);
    }
  };

  const handleInstallClick = (e) => {
    e.stopPropagation();
    onInstall && onInstall(agent);
  };

  const handleExecuteClick = (e) => {
    e.stopPropagation();
    onExecute && onExecute(agent);
  };

  const handleViewDetailsClick = (e) => {
    e.stopPropagation();
    onViewDetails ? onViewDetails(agent) : navigate(`/agents/${agent.id}`);
  };

  // Handle rating safely
  const averageRating = typeof agent.rating === 'number' ? agent.rating : 0;
  const ratingCount = agent.rating_count || 0;

  const enabledPermissions = agent.enabled_permissions || 0;
  const capabilitiesCount = agent.capabilities?.length || 0;
  const securityInfo = agent.security || {};

  return (
    <div className="agent-card" onClick={handleCardClick}>
      <div className="agent-card-header">
        <h3>{agent.name}</h3>
        <div className="agent-badges">
          <span className="agent-version">v{agent.version || '1.0.0'}</span>
          {agent.category && <span className="agent-category">{agent.category}</span>}
          {agent.price === 0 && <span className="free-badge">FREE</span>}
          {securityInfo.isInstalled && (
            <span className="security-badge installed">🔒 Installed</span>
          )}
        </div>
      </div>

      <p className="agent-description">{agent.description}</p>

      <div className="agent-developer">
        By {agent.developer || 'Unknown Developer'}
      </div>

      <div className="agent-stats">
        <div className="agent-rating">
          ⭐ {averageRating} {ratingCount > 0 && `(${ratingCount})`}
        </div>
        <div className="agent-usage">👥 {agent.usage_count || 0} users</div>
      </div>

      <div className="agent-features">
        <div className="feature">Permissions: {enabledPermissions}</div>
        <div className="feature">Capabilities: {capabilitiesCount}</div>
        {securityInfo.securityLevel && securityInfo.securityLevel !== 'unknown' && (
          <div className="feature">Security: {securityInfo.securityLevel}</div>
        )}
      </div>

      {agent.capabilities && agent.capabilities.length > 0 && (
        <div className="agent-tags">
          {agent.capabilities.slice(0, 3).map((cap, i) => (
            <span key={i} className="agent-tag">
              {cap}
            </span>
          ))}
          {agent.capabilities.length > 3 && (
            <span className="agent-tag-more">+{agent.capabilities.length - 3} more</span>
          )}
        </div>
      )}

      <div className="agent-price-section">
        <div className={`agent-price ${agent.price === 0 ? 'free-price' : 'paid-price'}`}>
          {agent.price === 0 ? 'FREE' : `$${agent.price}`}
        </div>
        <div className="agent-actions">
          <button className="btn-primary" onClick={handleViewDetailsClick}>
            View Details
          </button>

          {/* New Purchase Flow */}
          {authUser ? (
            <AgentPurchaseButton 
              agent={agent}
              isOwned={isOwned}
              onPurchaseComplete={onPurchaseComplete}
              isLoading={isLoading}
            />
          ) : (
            <button 
              className={`${agent.price === 0 ? 'btn-free' : 'btn-secondary'}`}
              onClick={(e) => {
                e.stopPropagation();
                navigate('/signin');
              }}
            >
              {agent.price === 0 ? 'Get Free' : 'Purchase'}
            </button>
          )}
        </div>
      </div>

      {isOwned && (
        <div className="owned-badge">
          ✓ Already purchased
        </div>
      )}
    </div>
  );
};

export default AgentCard;