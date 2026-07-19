// context/AuthContext.jsx
import React, { createContext, useContext, useState, useEffect } from 'react';
import axios from 'axios';

const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [token, setToken] = useState(localStorage.getItem('token'));

  // Set axios default header
  if (token) {
    axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
  }

  const API_URL = 'http://localhost:3000/api/auth';

  // ============ REGISTER ============
  const register = async (userData) => {
    try {
      const response = await axios.post(`${API_URL}/register`, userData);
      const { accessToken, refreshToken } = response.data.tokens;
      
      localStorage.setItem('token', accessToken);
      localStorage.setItem('refreshToken', refreshToken);
      axios.defaults.headers.common['Authorization'] = `Bearer ${accessToken}`;
      
      setUser(response.data.user);
      setToken(accessToken);
      
      return { success: true, data: response.data };
    } catch (error) {
      return { 
        success: false, 
        error: error.response?.data?.message || 'Registration failed' 
      };
    }
  };

  // ============ LOGIN ============
  const login = async (email, password, rememberMe = false) => {
    try {
      const response = await axios.post(`${API_URL}/login`, {
        email,
        password,
        rememberMe
      });
      
      const { accessToken, refreshToken } = response.data.tokens;
      
      localStorage.setItem('token', accessToken);
      localStorage.setItem('refreshToken', refreshToken);
      axios.defaults.headers.common['Authorization'] = `Bearer ${accessToken}`;
      
      setUser(response.data.user);
      setToken(accessToken);
      
      return { success: true, data: response.data };
    } catch (error) {
      return { 
        success: false, 
        error: error.response?.data?.message || 'Login failed' 
      };
    }
  };

  // ============ LOGOUT ============
  const logout = async () => {
    try {
      await axios.post(`${API_URL}/logout`);
    } catch (error) {
      console.error('Logout error:', error);
    }
    
    localStorage.removeItem('token');
    localStorage.removeItem('refreshToken');
    delete axios.defaults.headers.common['Authorization'];
    setUser(null);
    setToken(null);
  };

  // ============ GET CURRENT USER ============
  const getCurrentUser = async () => {
    try {
      const response = await axios.get(`${API_URL}/me`);
      setUser(response.data.user);
      return response.data.user;
    } catch (error) {
      console.error('Error fetching user:', error);
      return null;
    }
  };

  // ============ LOAD USER ON MOUNT ============
  useEffect(() => {
    const loadUser = async () => {
      if (token) {
        await getCurrentUser();
      }
      setLoading(false);
    };
    loadUser();
  }, [token]);

  // ============ CHECK ROLE ============
  const hasRole = (role) => {
    return user?.role === role;
  };

  const isAdmin = () => user?.role === 'admin';
  const isSeller = () => user?.role === 'seller' || user?.role === 'admin';
  const isAuthenticated = () => !!user;

  const value = {
    user,
    loading,
    token,
    register,
    login,
    logout,
    getCurrentUser,
    hasRole,
    isAdmin,
    isSeller,
    isAuthenticated
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};