import React from 'react';
import { useNavigate } from 'react-router-dom';
import '../css/Footer.css';

const Footer = () => {
  const navigate = useNavigate();

  return (
    <footer className="footer">
      <div className="footer-content">
        <div className="footer-section">
          <h3>AI Agent Marketplace</h3>
          <p>Discover the best AI agents for your business needs. Powered by cutting-edge artificial intelligence.</p>
        </div>
        
        <div className="footer-section">
          <h4>Quick Links</h4>
          <ul>
            <li><button onClick={() => navigate('/')}>Home</button></li>
            <li><button onClick={() => navigate('/explore')}>Explore</button></li>
            <li><button onClick={() => navigate('/agents')}>My Agents</button></li>
            <li><button onClick={() => navigate('/help')}>Help</button></li>
          </ul>
        </div>
        
        <div className="footer-section">
          <h4>Categories</h4>
          <ul>
            <li><button onClick={() => navigate('/?category=customer-service')}>Customer Service</button></li>
            <li><button onClick={() => navigate('/?category=sales')}>Sales</button></li>
            <li><button onClick={() => navigate('/?category=marketing')}>Marketing</button></li>
            <li><button onClick={() => navigate('/?category=analytics')}>Analytics</button></li>
          </ul>
        </div>
        
        <div className="footer-section">
          <h4>Connect With Us</h4>
          <div className="social-links">
            <a href="#" aria-label="Twitter">Twitter</a>
            <a href="#" aria-label="LinkedIn">LinkedIn</a>
            <a href="#" aria-label="GitHub">GitHub</a>
          </div>
          <p>contact@aiagents.com</p>
          <p>+1 (555) 123-4567</p>
        </div>
      </div>
      
      <div className="footer-bottom">
        <p>&copy; 2024 AI Agent Marketplace. All rights reserved.</p>
      </div>
    </footer>
  );
};

export default Footer;