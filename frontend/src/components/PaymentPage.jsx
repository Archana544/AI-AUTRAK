// components/PaymentPage.js
import React, { useState,useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { marketplaceAPI } from '../services/marketplace';
import { useAuth } from '../context/AuthContext';
import '../css/PaymentPage.css';

const PaymentPage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  
  const { purchase, agent } = location.state || {};
  const [cardDetails, setCardDetails] = useState({
    cardNumber: '',
    expiryDate: '',
    cvv: '',
    name: ''
  });
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');

   useEffect(() => {
      document.body.classList.add('no-navbar');
      return () => {
        document.body.classList.remove('no-navbar');
      };
    }, []);

  if (!purchase || !agent) {
    return (
      <div className="payment-page">
        <div className="error-state">
          <h2>Invalid Purchase</h2>
          <p>No purchase information found. Please try again.</p>
          <button onClick={() => navigate('/')}>Back to Home</button>
        </div>
      </div>
    );
  }

  const handleCardInputChange = (e) => {
    const { name, value } = e.target;
    
    if (name === 'cardNumber') {
      const formattedValue = value.replace(/\s/g, '').replace(/(\d{4})/g, '$1 ').trim();
      setCardDetails(prev => ({ ...prev, [name]: formattedValue }));
    } else if (name === 'expiryDate') {
      const formattedValue = value.replace(/\D/g, '').replace(/(\d{2})(\d)/, '$1/$2');
      setCardDetails(prev => ({ ...prev, [name]: formattedValue }));
    } else {
      setCardDetails(prev => ({ ...prev, [name]: value }));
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
    
    setError('');
    return true;
  };

  const handlePayment = async (e) => {
    e.preventDefault();
    
    if (!validateCardDetails()) {
      return;
    }

    try {
      setProcessing(true);
      setError('');

      // Process the payment
      const paymentResult = await marketplaceAPI.processCardPayment(
        purchase.id,
        cardDetails
      );

      if (paymentResult.success) {
        // Install the agent after successful payment
        await marketplaceAPI.installAgent(purchase.id);
        
        alert('Payment successful! Agent installed. 🎉');
        navigate('/agents'); // Navigate to user's agents page
      }
    } catch (error) {
      console.error('Payment failed:', error);
      setError(error.message);
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="payment-page">
      <div className="payment-container">
        <div className="payment-header">
          <h1>Complete Your Purchase</h1>
        </div>

        <div className="purchase-summary">
          <h3>Purchase Summary</h3>
          <div className="agent-info">
            <h4>{agent.name}</h4>
            <p>{agent.description}</p>
            <div className="price">Total: ${agent.price}</div>
          </div>
        </div>

        <div className="payment-form-container">
          <h3>Payment Details</h3>
          
          {error && (
            <div className="error-message">
              {error}
            </div>
          )}

          <form onSubmit={handlePayment} className="payment-form">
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
            
            <button 
              type="submit" 
              className="pay-button"
              disabled={processing}
            >
              {processing ? 'Processing Payment...' : `Pay $${agent.price}`}
            </button>
          </form>
        </div>

        <div className="security-notice">
          <p>🔒 Your payment information is secure and encrypted</p>
        </div>
      </div>
    </div>
  );
};

export default PaymentPage;