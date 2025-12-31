import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import '../css/Auth.css';

const SignUp = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const { signUp, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  
  // Use ref to track redirect attempts and prevent loops
  const redirectAttempted = useRef(false);

  // Get the return URL and message from navigation state
  const from = location.state?.from || '/';
  const redirectTo = location.state?.redirectTo || from;
  const contextMessage = location.state?.message;

  // Hide navbar for this page
  useEffect(() => {
    document.body.classList.add('no-navbar');
    return () => {
      document.body.classList.remove('no-navbar');
    };
  }, []);

  // Handle authentication and redirect - optimized to prevent loops
  useEffect(() => {
    // Only proceed if we have a user and haven't attempted redirect yet
    if (user && !redirectAttempted.current) {
      redirectAttempted.current = true;
      console.log('User authenticated, redirecting to:', redirectTo);
      
      // Use setTimeout to ensure the navigation happens in the next tick
      const timer = setTimeout(() => {
        navigate(redirectTo, { replace: true });
      }, 0);
      
      return () => clearTimeout(timer);
    }

    // Set context message if available
    if (contextMessage && !message) {
      setMessage(contextMessage);
    }
  }, [user, navigate, redirectTo, contextMessage, message]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    if (password !== confirmPassword) {
      setError('Passwords do not match');
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await signUp(email, password, {
        signup_source: 'agent_page'
      });
      
      if (error) throw error;
      
      // For signup, we might need to handle email confirmation
      // If email confirmation is required, show a message instead of redirecting
      if (data.user && data.session) {
        // User is immediately signed in (if email confirmation is disabled)
        console.log('SignUp successful and user signed in, waiting for auth state update...');
      } else {
        // Email confirmation required
        alert('Please check your email to confirm your account!');
        navigate('/signin', { 
          state: { from: redirectTo, message: 'Please sign in after confirming your email' } 
        });
      }
    } catch (error) {
      console.error('SignUp error:', error);
      setError(error.message || 'Failed to create account');
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-card">
        <div className="auth-header">
          <h1>Sign Up</h1>
          {message && <p className="auth-message">{message}</p>}
        </div>

        <form onSubmit={handleSubmit} className="auth-form">
          {error && <div className="error-message">{error}</div>}
          
          <div className="form-group">
            <label htmlFor="signup-email">Email</label>
            <input
              type="email"
              id="signup-email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="Enter your email"
            />
          </div>
          
          <div className="form-group">
            <label htmlFor="signup-password">Password</label>
            <input
              type="password"
              id="signup-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              placeholder="Create a password"
              minLength="6"
            />
          </div>
          
          <div className="form-group">
            <label htmlFor="confirm-password">Confirm Password</label>
            <input
              type="password"
              id="confirm-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              placeholder="Confirm your password"
            />
          </div>
          
          <button 
            type="submit" 
            className="auth-btn primary-btn"
            disabled={loading}
          >
            {loading ? 'Creating Account...' : 'Sign Up'}
          </button>
        </form>
        
        <div className="auth-footer">
          <p>
            Already have an account?{' '}
            <Link 
              to="/signin" 
              state={{ from, redirectTo, message: contextMessage }}
              className="auth-link"
            >
              Sign in here
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default SignUp;