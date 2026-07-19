// routes/authRoutes.js
const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { protect, restrictTo } = require('../middleware/auth');

// ============ PUBLIC ROUTES ============
router.post('/register', authController.register);
router.post('/login', authController.login);
router.post('/refresh-token', authController.refreshToken);
router.post('/forgot-password', authController.forgotPassword);
router.post('/reset-password', authController.resetPassword);

// ============ PROTECTED ROUTES ============
router.use(protect); // All routes below this require authentication

router.get('/me', authController.getMe);
router.put('/profile', authController.updateProfile);
router.put('/change-password', authController.changePassword);
router.post('/logout', authController.logout);

// Wishlist routes
router.post('/wishlist', authController.addToWishlist);
router.delete('/wishlist/:productId', authController.removeFromWishlist);

// Cart routes
router.get('/cart', authController.getCart);
router.post('/cart', authController.addToCart);
router.put('/cart', authController.updateCartQuantity);
router.delete('/cart/:productId', authController.removeFromCart);

// ============ ADMIN ROUTES ============
router.use(restrictTo('admin')); // All routes below this require admin role

// Admin specific routes (add here)
router.get('/users', async (req, res) => {
  const users = await User.find();
  res.json({ success: true, users });
});

module.exports = router;