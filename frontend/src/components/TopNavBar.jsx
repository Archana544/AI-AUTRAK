import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import '../css/TopNavBar.css';

const TopNavBar = () => {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [showCategoryDropdown, setShowCategoryDropdown] = useState(false);
  const [showUserDropdown, setShowUserDropdown] = useState(false);
  
  // Refs for detecting clicks outside dropdowns
  const categoryDropdownRef = useRef(null);
  const userDropdownRef = useRef(null);

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (categoryDropdownRef.current && !categoryDropdownRef.current.contains(event.target)) {
        setShowCategoryDropdown(false);
      }
      if (userDropdownRef.current && !userDropdownRef.current.contains(event.target)) {
        setShowUserDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  useEffect(() => {
    const searchParams = new URLSearchParams(location.search);
    const urlSearch = searchParams.get('search') || '';
    const urlCategory = searchParams.get('category') || 'all';
    
    setSearchQuery(urlSearch);
    setSelectedCategory(urlCategory);
  }, [location.search]);

  const handleSearch = (e) => {
    if (e.key === 'Enter') {
      updateURLFilters();
    }
  };

  const handleCategoryChange = (category) => {
    setSelectedCategory(category);
    setShowCategoryDropdown(false);
    updateURLFilters(category);
  };

  const updateURLFilters = (category = selectedCategory) => {
    const params = new URLSearchParams();
    
    if (searchQuery.trim()) {
      params.append('search', searchQuery.trim());
    }
    if (category !== 'all') {
      params.append('category', category);
    }
    
    // Update current page URL with filters
    navigate(`${location.pathname}?${params.toString()}`);
  };

  // Handle Sign In button click
  const handleSignIn = () => {
    navigate('/signin', { 
      state: { 
        from: location.pathname,
        message: 'Please sign in to access all features'
      }
    });
  };

  const navItems = [
    { path: '/', label: 'Home' },
    { path: '/explore', label: 'Explore' },
    { path: '/agents', label: 'My Agents' },
    { path: '/about', label: 'About' },
    { path: '/help', label: 'Help' }
  ];

  const categories = [
    { value: 'all', label: 'All Categories' },
    { value: 'technology', label: 'Technology' },
    { value: 'business', label: 'Business' },
    { value: 'education', label: 'Education' },
    { value: 'healthcare', label: 'Healthcare' },
    { value: 'entertainment', label: 'Entertainment' },
    { value: 'productivity', label: 'Productivity' },
    { value: 'creative', label: 'Creative' }
  ];

  const handleSignOut = async () => {
    try {
      await signOut();
      setShowUserDropdown(false);
      navigate('/');
    } catch (error) {
      console.error('Error signing out:', error);
    }
  };

  const getCategoryLabel = () => {
    const category = categories.find(cat => cat.value === selectedCategory);
    return category ? category.label : 'All Categories';
  };

  const handleUserDropdownToggle = () => {
    setShowUserDropdown(!showUserDropdown);
    // Close category dropdown if open
    if (showCategoryDropdown) {
      setShowCategoryDropdown(false);
    }
  };

  const handleNavigation = (path) => {
    navigate(path);
    setShowUserDropdown(false);
  };

  return (
    <div className="top-navbar">
      {/* Logo and Top Bar */}
      <div className="top-bar">
        <div className="logo-section">
          <div className="logo" onClick={() => navigate('/')}>
            🤖 AI Agents
          </div>
        </div>
        
        {/* Search and Filter Section - Now side by side */}
        <div className="search-filter-section">
          <div className="search-container">
            <input 
              type="text" 
              placeholder="Search agents, categories, features..." 
              className="search-bar"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyPress={handleSearch}
            />
          </div>
          
          <div className="category-dropdown" ref={categoryDropdownRef}>
            <button 
              className="category-toggle"
              onClick={() => {
                setShowCategoryDropdown(!showCategoryDropdown);
                if (showUserDropdown) setShowUserDropdown(false);
              }}
            >
              {getCategoryLabel()}
              <span className="dropdown-arrow">▼</span>
            </button>
            
            {showCategoryDropdown && (
              <div className="category-dropdown-menu">
                {categories.map((category) => (
                  <button
                    key={category.value}
                    className={`category-item ${selectedCategory === category.value ? 'active' : ''}`}
                    onClick={() => handleCategoryChange(category.value)}
                  >
                    {category.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
        
        <div className="auth-section">
          {user ? (
            <div className="user-menu" ref={userDropdownRef}>
              <div 
                className="user-toggle"
                onClick={handleUserDropdownToggle}
              >
                <span className="user-name">Hello, {user.email}</span>
                <span className={`dropdown-arrow ${showUserDropdown ? 'up' : 'down'}`}>
                  {showUserDropdown ? '▲' : '▼'}
                </span>
              </div>
              
              {showUserDropdown && (
                <div className="user-dropdown-menu">
                  <button 
                    className="dropdown-item"
                    onClick={() => handleNavigation('/settings')}
                  >
                    Settings
                  </button>
                  <button 
                    className="dropdown-item sign-out"
                    onClick={handleSignOut}
                  >
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="auth-buttons">
              <button 
                className="sign-in-btn"
                onClick={handleSignIn}
              >
                Sign In
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Navigation Menu */}
      <nav className="main-nav">
        {navItems.map((item) => (
          <button
            key={item.path}
            className={`nav-item ${location.pathname === item.path ? 'active' : ''}`}
            onClick={() => navigate(item.path)}
          >
            {item.label}
          </button>
        ))}
      </nav>
    </div>
  );
};

export default TopNavBar;