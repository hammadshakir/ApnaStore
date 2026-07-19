// middleware/auth.js
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { AppError } = require('../utils/errorHandler');
const catchAsync = require('../utils/catchAsync');

// ============ PROTECT: Check if user is authenticated ============
exports.protect = catchAsync(async (req, res, next) => {
  let token;

  // 1. Get token from Authorization header
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  }
  // 2. Get token from cookie
  else if (req.cookies && req.cookies.token) {
    token = req.cookies.token;
  }

  // 3. Check if token exists
  if (!token) {
    return next(new AppError('You are not logged in. Please login to access this resource.', 401));
  }

  try {
    // 4. Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'apnastore-secret-key-2024');

    // 5. Check if user still exists
    const user = await User.findById(decoded.id).select('-password');
    if (!user) {
      return next(new AppError('The user belonging to this token no longer exists.', 401));
    }

    // 6. Check if user changed password after token was issued
    // (Optional: Add passwordChangedAt field in user model)

    // 7. Grant access
    req.user = user;
    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      return next(new AppError('Invalid token. Please login again.', 401));
    }
    if (error.name === 'TokenExpiredError') {
      return next(new AppError('Your token has expired. Please login again.', 401));
    }
    return next(new AppError('Authentication failed. Please login again.', 401));
  }
});

// ============ RESTRICT TO: Check user role ============
exports.restrictTo = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return next(new AppError('You do not have permission to perform this action.', 403));
    }
    next();
  };
};

// ============ IS LOGGED IN: Check if user is logged in (for public routes) ============
exports.isLoggedIn = async (req, res, next) => {
  try {
    let token;
    
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    } else if (req.cookies && req.cookies.token) {
      token = req.cookies.token;
    }

    if (token) {
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'apnastore-secret-key-2024');
      const user = await User.findById(decoded.id).select('-password');
      if (user) {
        req.user = user;
      }
    }
    next();
  } catch (error) {
    next();
  }
};

// ============ RATE LIMIT FOR LOGIN ATTEMPTS ============
exports.checkLoginAttempts = async (req, res, next) => {
  try {
    const { email } = req.body;
    const user = await User.findOne({ email });

    if (!user) return next();

    // Check if account is locked
    if (user.lockUntil && user.lockUntil > Date.now()) {
      const timeLeft = Math.ceil((user.lockUntil - Date.now()) / 1000 / 60);
      return res.status(403).json({
        success: false,
        message: `Account is locked. Please try again after ${timeLeft} minutes.`
      });
    }

    next();
  } catch (error) {
    next(error);
  }
};

// ============ UPDATE LOGIN ATTEMPTS ============
exports.updateLoginAttempts = async (email, success = false) => {
  try {
    const user = await User.findOne({ email });
    if (!user) return;

    if (success) {
      // Reset on successful login
      user.loginAttempts = 0;
      user.lockUntil = null;
      user.lastLogin = Date.now();
    } else {
      // Increment on failed login
      user.loginAttempts += 1;
      
      // Lock after 5 failed attempts
      if (user.loginAttempts >= 5) {
        user.lockUntil = Date.now() + 30 * 60 * 1000; // Lock for 30 minutes
      }
    }
    
    await user.save();
  } catch (error) {
    console.error('Error updating login attempts:', error);
  }
};

// ============ GENERATE TOKENS ============
exports.generateTokens = (user) => {
  const accessToken = user.getSignedJwtToken();
  const refreshToken = user.getRefreshToken();
  
  return { accessToken, refreshToken };
};