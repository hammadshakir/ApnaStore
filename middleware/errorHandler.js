// middleware/errorHandler.js
const { AppError } = require('../utils/errorHandler');

// Handle MongoDB duplicate key error
const handleDuplicateKeyError = (err) => {
  const field = Object.keys(err.keyValue)[0];
  const value = err.keyValue[field];
  const message = `${field} '${value}' already exists. Please use another ${field}.`;
  return new AppError(message, 409);
};

// Handle MongoDB validation error
const handleValidationError = (err) => {
  const errors = Object.values(err.errors).map(el => el.message);
  const message = `Invalid input data. ${errors.join('. ')}`;
  return new AppError(message, 400);
};

// Handle CastError (invalid ObjectId)
const handleCastError = (err) => {
  const message = `Invalid ${err.path}: ${err.value}`;
  return new AppError(message, 400);
};

// Handle JWT errors
const handleJWTError = () => new AppError('Invalid token. Please login again!', 401);
const handleJWTExpiredError = () => new AppError('Your token has expired! Please login again.', 401);

// Development Error Response
const sendErrorDev = (err, res) => {
  console.error('❌ ERROR:', err);
  
  res.status(err.statusCode || 500).json({
    success: false,
    message: err.message,
    error: err,
    stack: err.stack,
    status: err.status || 'error'
  });
};

// Production Error Response
const sendErrorProd = (err, res) => {
  // Operational, trusted error: send message to client
  if (err.isOperational) {
    res.status(err.statusCode || 500).json({
      success: false,
      message: err.message,
      status: err.status || 'error'
    });
  } else {
    // Programming or other unknown error: don't leak error details
    console.error('❌ UNEXPECTED ERROR:', err);
    
    res.status(500).json({
      success: false,
      message: 'Something went wrong! Please try again later.',
      status: 'error'
    });
  }
};

// Main Error Handler Middleware
const errorHandler = (err, req, res, next) => {
  // Set default values
  err.statusCode = err.statusCode || 500;
  err.status = err.status || 'error';

  // Clone error for modification
  let error = { ...err };
  error.message = err.message;

  // Handle different types of errors
  if (err.code === 11000) {
    error = handleDuplicateKeyError(err);
  }

  if (err.name === 'ValidationError') {
    error = handleValidationError(err);
  }

  if (err.name === 'CastError') {
    error = handleCastError(err);
  }

  if (err.name === 'JsonWebTokenError') {
    error = handleJWTError();
  }

  if (err.name === 'TokenExpiredError') {
    error = handleJWTExpiredError();
  }

  // Send appropriate error response based on environment
  if (process.env.NODE_ENV === 'development') {
    sendErrorDev(error, res);
  } else {
    sendErrorProd(error, res);
  }
};

module.exports = errorHandler;