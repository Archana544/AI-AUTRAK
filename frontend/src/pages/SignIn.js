import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import '../css/Auth.css';

const SignIn = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [hasAttemptedRedirect, setHasAttemptedRedirect] = useState(false);

  const { signIn, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // Redirect info
  const from = location.state?.from || '/';
  const redirectTo = location.state?.redirectTo || from;
  const contextMessage = location.state?.message;

  const isAuthenticated = !!user;

  useEffect(() => {
    document.body.classList.add('no-navbar');
    return () => {
      document.body.classList.remove('no-navbar');
    };
  }, []);

  // Display message passed via navigation state
  useEffect(() => {
    if (contextMessage) setMessage(contextMessage);
  }, [contextMessage]);

  // Redirect if already signed in
  useEffect(() => {
    if (isAuthenticated && !hasAttemptedRedirect) {
      setHasAttemptedRedirect(true);
      console.log('User authenticated, redirecting to:', redirectTo);
      const timer = setTimeout(() => {
        navigate(redirectTo, { replace: true });
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [isAuthenticated, hasAttemptedRedirect, navigate, redirectTo]);

  // Handle form submit
  const handleSubmit = async (e) => {
  e.preventDefault();
  setError('');
  setMessage('');
  setLoading(true);

  if (!email || !password) {
    setError('Please fill in all fields');
    setLoading(false);
    return;
  }

  if (!email.includes('@')) {
    setError('Please enter a valid email address');
    setLoading(false);
    return;
  }

  try {
    // Sign in via AuthContext
    const { data, error } = await signIn(email, password);

    if (error) {
      console.error('SignIn error:', error);
      if (error.message.includes('Invalid login credentials')) {
        throw new Error('Invalid email or password');
      } else if (error.message.includes('Email not confirmed')) {
        throw new Error('Please confirm your email address before signing in');
      } else {
        throw error;
      }
    }

    // ✅ Save access_token to localStorage for marketplace API
    if (data?.session?.access_token) {
      localStorage.setItem('token', data.session.access_token);
      console.log('🔐 Saved access token to localStorage:', data.session.access_token);
    } else {
      console.warn('⚠️ No access token found in sign-in response');
    }

    console.log('SignIn successful, redirecting to:', redirectTo);
    setTimeout(() => {
      navigate(redirectTo, { replace: true });
    }, 100);

  } catch (err) {
    console.error('SignIn catch error:', err);
    setError(err.message || 'Failed to sign in. Please try again.');
  } finally {
    setLoading(false);
  }
};


  return (
    <div className="auth-container">
      <div className="auth-card">
        <div className="auth-header">
          <h1>Sign In</h1>
          {message && <p className="auth-message">{message}</p>}
        </div>

        <form onSubmit={handleSubmit} className="auth-form">
          {error && (
            <div className="error-message">
              <strong>Error:</strong> {error}
            </div>
          )}

          <div className="form-group">
            <label htmlFor="email">Email</label>
            <input
              type="email"
              id="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="Enter your email"
              disabled={loading}
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">Password</label>
            <input
              type="password"
              id="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              placeholder="Enter your password"
              disabled={loading}
              minLength="6"
            />
          </div>

          <button
            type="submit"
            className="auth-btn primary-btn"
            disabled={loading}
          >
            {loading ? 'Signing In...' : 'Sign In'}
          </button>
        </form>

        <div className="auth-footer">
          <p>
            Don't have an account?{' '}
            <Link
              to="/signup"
              state={{ from, redirectTo, message: contextMessage }}
              className="auth-link"
            >
              Sign up here
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default SignIn;
