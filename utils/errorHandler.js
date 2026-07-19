// utils/errorHandler.js

// Custom Error Class
class AppError extends Error {
  constructor(message, statusCode) {
    super(message);
    this.statusCode = statusCode;
    this.status = `${statusCode}`.startsWith('4') ? 'fail' : 'error';
    this.isOperational = true;

    Error.captureStackTrace(this, this.constructor);
  }
}

// Different Error Types
class ValidationError extends AppError {
  constructor(message) {
    super(message || 'Validation Error', 400);
    this.name = 'ValidationError';
  }
}

class DuplicateError extends AppError {
  constructor(message) {
    super(message || 'Duplicate entry found', 409);
    this.name = 'DuplicateError';
  }
}

class NotFoundError extends AppError {
  constructor(message) {
    super(message || 'Resource not found', 404);
    this.name = 'NotFoundError';
  }
}

class UnauthorizedError extends AppError {
  constructor(message) {
    super(message || 'Unauthorized access', 401);
    this.name = 'UnauthorizedError';
  }
}

class ForbiddenError extends AppError {
  constructor(message) {
    super(message || 'Forbidden access', 403);
    this.name = 'ForbiddenError';
  }
}

// Export all
module.exports = {
  AppError,
  ValidationError,
  DuplicateError,
  NotFoundError,
  UnauthorizedError,
  ForbiddenError
};