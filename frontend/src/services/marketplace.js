// services/marketplace.js - NO STRIPE
import { supabase } from '../utils/supabaseClient';

// Base URL for your backend API
const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

// --- Helper: unified response handler ---
async function handleResponse(response) {
  const text = await response.text(); // read raw text
  const contentType = response.headers.get('content-type');

  let data = null;

  // Try to parse JSON if possible
  if (contentType?.includes('application/json')) {
    try {
      data = JSON.parse(text);
    } catch (e) {
      console.error('❌ JSON parse error:', e, text);
    }
  }

  // Handle HTTP errors
  if (!response.ok) {
    throw new Error(
      data?.error ||
      data?.message ||
      `HTTP ${response.status}: ${text.slice(0, 200)}`
    );
  }

  return data;
}

// --- Get Supabase auth headers ---
const getAuthHeaders = async () => {
  const { data: { session } } = await supabase.auth.getSession();
  const headers = { 'Content-Type': 'application/json' };

  if (session?.access_token) {
    headers['Authorization'] = `Bearer ${session.access_token}`;
  }

  return headers;
};

export const validateToken = () => {
  const token = localStorage.getItem('token');
  if (!token) {
    console.log('❌ No token found');
    return false;
  }

  try {
    // Decode the token to check expiration (without verification)
    const payload = JSON.parse(atob(token.split('.')[1]));
    const expiration = payload.exp * 1000; // Convert to milliseconds
    const now = Date.now();

    console.log('🔍 Token expiration check:');
    console.log('   - Expires at:', new Date(expiration).toLocaleString());
    console.log('   - Current time:', new Date(now).toLocaleString());
    console.log('   - Is expired:', now > expiration);

    if (now > expiration) {
      console.log('❌ Token has expired');
      localStorage.removeItem('token');
      return false;
    }

    console.log('✅ Token is valid');
    return true;
  } catch (error) {
    console.error('❌ Error validating token:', error);
    return false;
  }
};

export const marketplaceAPI = {

  // ---------------------------------------------------------
  // GET AGENTS LIST
  // ---------------------------------------------------------
  getAgents: async (filters = {}) => {
    try {
      const queryParams = new URLSearchParams();

      Object.keys(filters).forEach((key) => {
        if (filters[key] !== undefined && filters[key] !== null && filters[key] !== '') {
          queryParams.append(key, filters[key]);
        }
      });

      console.log('📤 Sending agent filters:', Object.fromEntries(queryParams));

      const response = await fetch(
        `${API_BASE_URL}/agents?${queryParams.toString()}`,
        { headers: { 'Content-Type': 'application/json' } }
      );

      return await handleResponse(response);

    } catch (error) {
      console.error('❌ Error fetching agents:', error);
      throw error;
    }
  },

  // ---------------------------------------------------------
  // GET SINGLE AGENT
  // ---------------------------------------------------------
  getAgent: async (agentId) => {
    try {
      const response = await fetch(`${API_BASE_URL}/agents/${agentId}`, {
        headers: { 'Content-Type': 'application/json' },
      });

      return await handleResponse(response);

    } catch (error) {
      console.error('❌ Error fetching agent:', error);
      throw error;
    }
  },

  getUserPurchases: async (userId) => {
    try {
      const headers = await getAuthHeaders();

      const response = await fetch(`${API_BASE_URL}/purchases/${userId}`, {
        headers,
      });

      return await handleResponse(response);

    } catch (error) {
      console.error('❌ Error fetching purchases:', error);
      return [];
    }
  },

 createPurchase: async (agentId) => {
  try {
    // Use the existing getAuthHeaders function
    const headers = await getAuthHeaders();
    
    console.log('🔑 Headers from getAuthHeaders:', headers);
    
    if (!headers.Authorization) {
      throw new Error('No authentication token found. Please sign in again.');
    }

    const purchaseData = {
      agent_id: String(agentId)
    };

    const url = `${API_BASE_URL}/api/purchases`;
    console.log('🌐 Making request to:', url);

    const response = await fetch(url, {
      method: 'POST',
      headers: headers,
      body: JSON.stringify(purchaseData),
    });

    console.log('📡 Response status:', response.status);

    const responseText = await response.text();
    console.log('📄 Raw response:', responseText);

    let result;
    try {
      result = JSON.parse(responseText);
    } catch (parseError) {
      console.error('❌ Failed to parse response as JSON:', parseError);
      throw new Error(`Server returned invalid JSON: ${responseText.substring(0, 200)}`);
    }

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${result.error || result.message || 'Unknown error'}`);
    }

    console.log('✅ Purchase created successfully:', result);
    return result;

  } catch (error) {
    console.error('❌ Error creating purchase:', error);
    throw error;
  }
},

  // Process card payment (NO STRIPE)
  processCardPayment: async (purchaseId, cardDetails) => {
    try {
      const headers = await getAuthHeaders();

      const response = await fetch(`${API_BASE_URL}/purchases/process-card-payment`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          purchase_id: purchaseId,
          card_details: cardDetails
        }),
      });

      return await handleResponse(response);
    } catch (error) {
      console.error('❌ Error processing card payment:', error);
      throw error;
    }
  },

  // Install agent
  installAgent: async (purchaseId) => {
    try {
      const headers = await getAuthHeaders();

      const response = await fetch(`${API_BASE_URL}/purchases/${purchaseId}/install`, {
        method: 'POST',
        headers,
      });

      return await handleResponse(response);
    } catch (error) {
      console.error('❌ Error installing agent:', error);
      throw error;
    }
  },

  // Install secure agent (if you still need this)
  installSecureAgent: async (agentId) => {
    try {
      const headers = await getAuthHeaders();

      const response = await fetch(`${API_BASE_URL}/agents/${agentId}/install`, {
        method: 'POST',
        headers,
      });

      return await handleResponse(response);

    } catch (error) {
      console.error('❌ Error installing agent:', error);
      throw error;
    }
  },

  // Execute secure agent (if you still need this)
  executeSecureAgent: async (agentId, prompt, options = {}) => {
    try {
      const headers = await getAuthHeaders();

      const response = await fetch(`${API_BASE_URL}/agents/${agentId}/execute`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ prompt, options }),
      });

      return await handleResponse(response);

    } catch (error) {
      console.error('❌ Error executing agent:', error);
      throw error;
    }
  },

  loadUserAgents: async () => {
    try {
      console.log('🔄 Loading user agents...');

      const token = localStorage.getItem('token');
      if (!token) {
        console.log('🔐 No token found, user might not be logged in');
        return [];
      }

      const response = await fetch(`${API_BASE_URL}/purchases/my-purchases`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      console.log('✅ User agents loaded:', data.purchases?.length || 0);
      return data.purchases || [];
    } catch (error) {
      console.error('❌ Error loading user agents:', error);
      return [];
    }
  }
};