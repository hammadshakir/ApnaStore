// controllers/authController.js
const User = require('../models/User');
const { AppError, ValidationError } = require('../utils/errorHandler');
const catchAsync = require('../utils/catchAsync');
const { 
  updateLoginAttempts, 
  checkLoginAttempts, 
  generateTokens 
} = require('../middleware/auth');

// ============ REGISTER ============
exports.register = catchAsync(async (req, res, next) => {
  const { name, email, password, passwordConfirm, phone, role } = req.body;

  // Check if passwords match
  if (password !== passwordConfirm) {
    return next(new ValidationError('Passwords do not match'));
  }

  // Check if user already exists
  const existingUser = await User.findOne({ email });
  if (existingUser) {
    return next(new ValidationError('User already exists with this email'));
  }

  // Create user
  const user = await User.create({
    name,
    email,
    password,
    phone,
    role: role || 'user'
  });

  // Generate tokens
  const { accessToken, refreshToken } = generateTokens(user);

  // Remove password from output
  user.password = undefined;

  res.status(201).json({
    success: true,
    message: 'User registered successfully',
    user,
    tokens: {
      accessToken,
      refreshToken
    }
  });
});

// ============ LOGIN ============
exports.login = catchAsync(async (req, res, next) => {
  const { email, password, rememberMe } = req.body;

  // Check if email and password exist
  if (!email || !password) {
    return next(new ValidationError('Please provide email and password'));
  }

  // Check if user exists and get password
  const user = await User.findOne({ email }).select('+password');

  if (!user) {
    // Update login attempts for non-existent user (to prevent enumeration)
    await updateLoginAttempts(email, false);
    return next(new AppError('Invalid email or password', 401));
  }

  // Check if account is locked
  if (user.lockUntil && user.lockUntil > Date.now()) {
    const timeLeft = Math.ceil((user.lockUntil - Date.now()) / 1000 / 60);
    return res.status(403).json({
      success: false,
      message: `Account is locked. Please try again after ${timeLeft} minutes.`
    });
  }

  // Check password
  const isPasswordMatch = await user.comparePassword(password);

  if (!isPasswordMatch) {
    await updateLoginAttempts(email, false);
    return next(new AppError('Invalid email or password', 401));
  }

  // Update login attempts (reset on success)
  await updateLoginAttempts(email, true);

  // Generate tokens
  const { accessToken, refreshToken } = generateTokens(user);

  // Cookie options
  const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax'
  };

  // Set cookie expiry
  if (rememberMe) {
    cookieOptions.maxAge = 30 * 24 * 60 * 60 * 1000; // 30 days
  } else {
    cookieOptions.maxAge = 7 * 24 * 60 * 60 * 1000; // 7 days
  }

  // Set cookie
  res.cookie('token', accessToken, cookieOptions);
  res.cookie('refreshToken', refreshToken, cookieOptions);

  // Remove password from output
  user.password = undefined;

  res.status(200).json({
    success: true,
    message: 'Login successful',
    user,
    tokens: {
      accessToken,
      refreshToken
    }
  });
});

// ============ REFRESH TOKEN ============
exports.refreshToken = catchAsync(async (req, res, next) => {
  const refreshToken = req.body.refreshToken || req.cookies?.refreshToken;

  if (!refreshToken) {
    return next(new AppError('Refresh token required', 401));
  }

  try {
    const decoded = jwt.verify(
      refreshToken, 
      process.env.JWT_REFRESH_SECRET || 'apnastore-refresh-secret-2024'
    );

    const user = await User.findById(decoded.id);
    if (!user) {
      return next(new AppError('User not found', 401));
    }

    const { accessToken } = generateTokens(user);

    // Update cookie
    res.cookie('token', accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000
    });

    res.status(200).json({
      success: true,
      accessToken
    });
  } catch (error) {
    return next(new AppError('Invalid refresh token', 401));
  }
});

// ============ LOGOUT ============
exports.logout = catchAsync(async (req, res, next) => {
  // Clear cookies
  res.clearCookie('token');
  res.clearCookie('refreshToken');

  res.status(200).json({
    success: true,
    message: 'Logged out successfully'
  });
});

// ============ GET CURRENT USER ============
exports.getMe = catchAsync(async (req, res, next) => {
  const user = await User.findById(req.user.id)
    .populate('wishlist')
    .populate('cart.product');

  res.status(200).json({
    success: true,
    user
  });
});

// ============ UPDATE PROFILE ============
exports.updateProfile = catchAsync(async (req, res, next) => {
  const { name, phone, address } = req.body;

  const user = await User.findByIdAndUpdate(
    req.user.id,
    { name, phone, address },
    { new: true, runValidators: true }
  ).select('-password');

  res.status(200).json({
    success: true,
    message: 'Profile updated successfully',
    user
  });
});

// ============ CHANGE PASSWORD ============
exports.changePassword = catchAsync(async (req, res, next) => {
  const { currentPassword, newPassword, newPasswordConfirm } = req.body;

  // Get user with password
  const user = await User.findById(req.user.id).select('+password');

  // Check current password
  const isPasswordMatch = await user.comparePassword(currentPassword);
  if (!isPasswordMatch) {
    return next(new AppError('Current password is incorrect', 401));
  }

  // Check if new passwords match
  if (newPassword !== newPasswordConfirm) {
    return next(new ValidationError('New passwords do not match'));
  }

  // Update password
  user.password = newPassword;
  await user.save();

  // Generate new token
  const { accessToken } = generateTokens(user);

  res.status(200).json({
    success: true,
    message: 'Password changed successfully',
    accessToken
  });
});

// ============ ADD TO WISHLIST ============
exports.addToWishlist = catchAsync(async (req, res, next) => {
  const { productId } = req.body;

  const user = await User.findByIdAndUpdate(
    req.user.id,
    { $addToSet: { wishlist: productId } }, // Add if not exists
    { new: true }
  ).populate('wishlist');

  res.status(200).json({
    success: true,
    message: 'Product added to wishlist',
    wishlist: user.wishlist
  });
});

// ============ REMOVE FROM WISHLIST ============
exports.removeFromWishlist = catchAsync(async (req, res, next) => {
  const { productId } = req.params;

  const user = await User.findByIdAndUpdate(
    req.user.id,
    { $pull: { wishlist: productId } },
    { new: true }
  ).populate('wishlist');

  res.status(200).json({
    success: true,
    message: 'Product removed from wishlist',
    wishlist: user.wishlist
  });
});

// ============ ADD TO CART ============
exports.addToCart = catchAsync(async (req, res, next) => {
  const { productId, quantity = 1 } = req.body;

  const user = await User.findById(req.user.id);

  // Check if product already in cart
  const existingItem = user.cart.find(
    item => item.product.toString() === productId
  );

  if (existingItem) {
    existingItem.quantity += quantity;
  } else {
    user.cart.push({ product: productId, quantity });
  }

  await user.save();
  await user.populate('cart.product');

  res.status(200).json({
    success: true,
    message: 'Product added to cart',
    cart: user.cart
  });
});

// ============ UPDATE CART QUANTITY ============
exports.updateCartQuantity = catchAsync(async (req, res, next) => {
  const { productId, quantity } = req.body;

  const user = await User.findById(req.user.id);

  const item = user.cart.find(
    item => item.product.toString() === productId
  );

  if (!item) {
    return next(new AppError('Product not found in cart', 404));
  }

  if (quantity <= 0) {
    user.cart = user.cart.filter(
      item => item.product.toString() !== productId
    );
  } else {
    item.quantity = quantity;
  }

  await user.save();
  await user.populate('cart.product');

  res.status(200).json({
    success: true,
    message: 'Cart updated',
    cart: user.cart
  });
});

// ============ REMOVE FROM CART ============
exports.removeFromCart = catchAsync(async (req, res, next) => {
  const { productId } = req.params;

  const user = await User.findByIdAndUpdate(
    req.user.id,
    { $pull: { cart: { product: productId } } },
    { new: true }
  ).populate('cart.product');

  res.status(200).json({
    success: true,
    message: 'Product removed from cart',
    cart: user.cart
  });
});

// ============ GET CART ============
exports.getCart = catchAsync(async (req, res, next) => {
  const user = await User.findById(req.user.id).populate('cart.product');

  res.status(200).json({
    success: true,
    cart: user.cart
  });
});

// ============ FORGOT PASSWORD ============
exports.forgotPassword = catchAsync(async (req, res, next) => {
  const { email } = req.body;

  const user = await User.findOne({ email });
  if (!user) {
    return next(new AppError('User with this email does not exist', 404));
  }

  // Generate reset token
  const resetToken = crypto.randomBytes(32).toString('hex');
  user.resetPasswordToken = crypto
    .createHash('sha256')
    .update(resetToken)
    .digest('hex');
  user.resetPasswordExpire = Date.now() + 10 * 60 * 1000; // 10 minutes

  await user.save();

  // Send email with reset link (implement email service)
  // For now, just return the token (in production, send via email)
  res.status(200).json({
    success: true,
    message: 'Reset token sent',
    resetToken // In production, send this via email
  });
});

// ============ RESET PASSWORD ============
exports.resetPassword = catchAsync(async (req, res, next) => {
  const { token, newPassword, newPasswordConfirm } = req.body;

  // Hash token to compare with stored
  const hashedToken = crypto
    .createHash('sha256')
    .update(token)
    .digest('hex');

  const user = await User.findOne({
    resetPasswordToken: hashedToken,
    resetPasswordExpire: { $gt: Date.now() }
  });

  if (!user) {
    return next(new AppError('Invalid or expired reset token', 400));
  }

  if (newPassword !== newPasswordConfirm) {
    return next(new ValidationError('Passwords do not match'));
  }

  // Update password
  user.password = newPassword;
  user.resetPasswordToken = undefined;
  user.resetPasswordExpire = undefined;
  await user.save();

  // Generate new token
  const { accessToken } = generateTokens(user);

  res.status(200).json({
    success: true,
    message: 'Password reset successfully',
    accessToken
  });
});