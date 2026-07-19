// routes/productRoutes.js
const express = require('express');
const router = express.Router();
const { protect, restrictTo } = require('../middleware/auth');
const upload = require('../middleware/upload');
const Product = require('../models/Product');
const { AppError } = require('../utils/errorHandler');
const catchAsync = require('../utils/catchAsync');

// ============ PUBLIC ROUTES ============
// Get all products
router.get('/', catchAsync(async (req, res) => {
  const products = await Product.find();
  res.json({
    success: true,
    products,
    count: products.length
  });
}));

// Get single product
router.get('/:id', catchAsync(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) {
    throw new AppError('Product not found', 404);
  }
  res.json({ success: true, product });
}));

// ============ PROTECTED ROUTES ============
router.use(protect); // All routes below require authentication

// ============ SELLER/ADMIN ROUTES ============
router.use(restrictTo('admin', 'seller'));

// Add product
router.post('/', upload.single('image'), catchAsync(async (req, res) => {
  // ... add product logic (same as before)
}));

// Update product
router.put('/:id', upload.single('image'), catchAsync(async (req, res) => {
  // ... update product logic
}));

// Delete product
router.delete('/:id', catchAsync(async (req, res) => {
  // ... delete product logic
}));

module.exports = router;