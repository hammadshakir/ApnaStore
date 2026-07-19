// server.js - COMPLETE FIXED VERSION
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const cookieParser = require('cookie-parser'); // ✅ FIXED: small p with hyphen
const path = require('path');
const fs = require('fs');
const jwt = require('jsonwebtoken');

// ============ LOAD ENV VARIABLES ============
try {
  require('dotenv').config();
  console.log('✅ Environment variables loaded');
} catch (err) {
  console.log('⚠️ dotenv not found, using default values');
}

const app = express();

// ============ CONFIG ============
const PORT = process.env.PORT || 3000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/apnastore';
const JWT_SECRET = process.env.JWT_SECRET || 'apnastore-super-secret-key-2024';

// ============ MIDDLEWARE ============

// CORS
app.use(cors({
  origin: ['http://localhost:5173', 'http://localhost:3000', 'https://*.ngrok-free.dev'],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// Cookie Parser
app.use(cookieParser());

// Body Parser
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Static files
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}
app.use('/uploads', express.static(uploadDir));

// Logging
app.use((req, res, next) => {
  console.log(`📡 ${req.method} ${req.url}`);
  next();
});

// ============ IMPORT USER MODEL ============
const User = require('./models/User');

// ============ PRODUCT MODEL ============
const productSchema = new mongoose.Schema({
  name: { 
    type: String, 
    required: true, 
    trim: true 
  },
  price: { 
    type: Number, 
    required: true, 
    min: 0 
  },
  originalPrice: { 
    type: Number, 
    default: 0 
  },
  rating: { 
    type: Number, 
    default: 0, 
    min: 0, 
    max: 5 
  },
  review: { 
    type: Number, 
    default: 0 
  },
  image: { 
    type: String, 
    default: 'https://via.placeholder.com/300' 
  },
  isNew: { 
    type: Boolean, 
    default: false 
  },
  isFalse: { 
    type: Boolean, 
    default: false 
  },
  category: { 
    type: String, 
    required: true, 
    trim: true 
  },
  description: { 
    type: String, 
    default: '' 
  },
  createdBy: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User',
    required: true 
  }
}, { timestamps: true });

const Product = mongoose.model('Product', productSchema);

// ============ AUTH MIDDLEWARE ============

// Protect route - Check if user is authenticated
const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Please login to access this resource'
      });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, JWT_SECRET);

    const user = await User.findById(decoded.id).select('-password');
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User not found'
      });
    }

    req.user = user;
    next();
  } catch (error) {
    console.error('❌ Auth error:', error);
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        success: false,
        message: 'Invalid token'
      });
    }
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Token expired'
      });
    }
    res.status(500).json({
      success: false,
      message: error.message || 'Server error'
    });
  }
};

// Restrict to Admin only
const adminOnly = (req, res, next) => {
  if (req.user && req.user.role === 'admin') {
    next();
  } else {
    res.status(403).json({
      success: false,
      message: 'Access denied. Admin only.'
    });
  }
};

// Restrict to Seller or Admin
const sellerOrAdmin = (req, res, next) => {
  if (req.user && (req.user.role === 'admin' || req.user.role === 'seller')) {
    next();
  } else {
    res.status(403).json({
      success: false,
      message: 'Access denied. Seller or Admin only.'
    });
  }
};

// ============ ROUTES ============

// Test route
app.get('/api/test', (req, res) => {
  res.json({ 
    success: true, 
    message: 'Server is running! 🚀',
    timestamp: new Date().toISOString()
  });
});

// Home route
app.get('/api/home', (req, res) => {
  res.json('Welcome to ApnaStore API');
});

// ============ AUTH ROUTES ============

// ✅ REGISTER
app.post('/api/auth/register', async (req, res) => {
  try {
    console.log('📝 Register request:', req.body);

    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, and password are required'
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters'
      });
    }

    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'User with this email already exists'
      });
    }

    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password: password,
      role: 'user'
    });

    const token = user.getSignedJwtToken();

    const userResponse = {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      profilePicture: user.profilePicture
    };

    console.log('✅ User registered:', user.name);

    res.status(201).json({
      success: true,
      message: 'User registered successfully!',
      token,
      user: userResponse
    });

  } catch (error) {
    console.error('❌ Register error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Server error'
    });
  }
});

// ✅ LOGIN
app.post('/api/auth/login', async (req, res) => {
  try {
    console.log('🔐 Login request:', req.body);

    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required'
      });
    }

    const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
    
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    const isPasswordMatch = await user.comparePassword(password);
    
    if (!isPasswordMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    user.lastLogin = new Date();
    await user.save({ validateBeforeSave: false });

    const token = user.getSignedJwtToken();

    const userResponse = {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      profilePicture: user.profilePicture,
      isVerified: user.isVerified,
      emailVerified: user.emailVerified
    };

    console.log('✅ User logged in:', user.name);

    res.status(200).json({
      success: true,
      message: 'Login successful!',
      token,
      user: userResponse
    });

  } catch (error) {
    console.error('❌ Login error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Server error'
    });
  }
});

// ✅ GET CURRENT USER (Protected)
app.get('/api/auth/me', protect, async (req, res) => {
  try {
    res.status(200).json({
      success: true,
      user: {
        id: req.user._id,
        name: req.user.name,
        email: req.user.email,
        role: req.user.role,
        profilePicture: req.user.profilePicture,
        phone: req.user.phone,
        address: req.user.address,
        isVerified: req.user.isVerified,
        emailVerified: req.user.emailVerified,
        wishlist: req.user.wishlist,
        cart: req.user.cart
      }
    });
  } catch (error) {
    console.error('❌ Auth me error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Server error'
    });
  }
});

// ✅ UPDATE PROFILE
app.put('/api/auth/update-profile', protect, async (req, res) => {
  try {
    const { name, phone, address } = req.body;

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    if (name) user.name = name.trim();
    if (phone) user.phone = phone.trim();
    if (address) {
      user.address = {
        street: address.street || user.address?.street || '',
        city: address.city || user.address?.city || '',
        state: address.state || user.address?.state || '',
        zipCode: address.zipCode || user.address?.zipCode || '',
        country: address.country || user.address?.country || ''
      };
    }

    await user.save();

    res.json({
      success: true,
      message: 'Profile updated successfully',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        address: user.address,
        role: user.role,
        profilePicture: user.profilePicture,
        isVerified: user.isVerified,
        emailVerified: user.emailVerified
      }
    });

  } catch (error) {
    console.error('❌ Update profile error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Server error'
    });
  }
});

// ✅ CHANGE PASSWORD
app.put('/api/auth/change-password', protect, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Current password and new password are required'
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 6 characters'
      });
    }

    const user = await User.findById(req.user._id).select('+password');
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Current password is incorrect'
      });
    }

    user.password = newPassword;
    await user.save();

    res.json({
      success: true,
      message: 'Password changed successfully'
    });

  } catch (error) {
    console.error('❌ Change password error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Server error'
    });
  }
});

// ✅ LOGOUT
app.post('/api/auth/logout', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Logged out successfully'
  });
});

// ✅ CREATE ADMIN USER
app.post('/api/auth/create-admin', async (req, res) => {
  try {
    const { name, email, password, secret } = req.body;

    if (secret !== 'admin_secret_123') {
      return res.status(403).json({
        success: false,
        message: 'Invalid secret key'
      });
    }

    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'User already exists'
      });
    }

    const admin = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password: password,
      role: 'admin',
      isVerified: true,
      emailVerified: true
    });

    const token = admin.getSignedJwtToken();

    res.status(201).json({
      success: true,
      message: 'Admin user created successfully!',
      token,
      user: {
        id: admin._id,
        name: admin.name,
        email: admin.email,
        role: admin.role
      }
    });

  } catch (error) {
    console.error('❌ Create admin error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Server error'
    });
  }
});

// ============ PRODUCT ROUTES ============

// ✅ Get all products (Public)
app.get('/api/products', async (req, res) => {
  try {
    const products = await Product.find().populate('createdBy', 'name email');
    res.json({
      success: true,
      products,
      count: products.length
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ✅ GET SINGLE PRODUCT (Public)
app.get('/api/products/:id', async (req, res) => {
  try {
    const product = await Product.findById(req.params.id).populate('createdBy', 'name email');
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }
    res.json({
      success: true,
      product
    });
  } catch (error) {
    console.error('❌ Error fetching product:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Server error'
    });
  }
});

// ✅ Add Product - Admin/Seller only (Protected)
app.post('/api/add-product', protect, sellerOrAdmin, async (req, res) => {
  try {
    const { name, price, originalPrice, rating, review, image, isNew, isFalse, category, description } = req.body;

    if (!name || !price || !category) {
      return res.status(400).json({
        success: false,
        message: 'Name, price, and category are required'
      });
    }

    const product = new Product({
      name: name.trim(),
      price: parseFloat(price),
      originalPrice: originalPrice ? parseFloat(originalPrice) : parseFloat(price) * 1.2,
      rating: rating || 0,
      review: review || 0,
      image: image || 'https://via.placeholder.com/300',
      isNew: isNew || false,
      isFalse: isFalse || false,
      category: category.trim(),
      description: description || '',
      createdBy: req.user._id
    });

    await product.save();
    
    console.log(`✅ Product added by ${req.user.name} (${req.user.role})`);
    
    res.status(201).json({
      success: true,
      message: 'Product added successfully!',
      product
    });
  } catch (error) {
    console.error('❌ Add product error:', error);
    res.status(500).json({ 
      success: false, 
      message: error.message || 'Server error' 
    });
  }
});

// ✅ UPDATE PRODUCT
app.put('/api/products/:id', protect, async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    // Check if user is admin or product owner
    if (req.user.role !== 'admin' && product.createdBy?.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to update this product'
      });
    }

    const { 
      name, 
      price, 
      originalPrice, 
      rating, 
      review, 
      image, 
      isNew, 
      isFalse, 
      category,
      description 
    } = req.body;

    const updateData = {
      name: name?.trim() || product.name,
      price: price ? parseFloat(price) : product.price,
      originalPrice: originalPrice ? parseFloat(originalPrice) : product.originalPrice,
      rating: rating || product.rating,
      review: review || product.review,
      image: image || product.image,
      isNew: isNew !== undefined ? isNew : product.isNew,
      isFalse: isFalse !== undefined ? isFalse : product.isFalse,
      category: category?.trim() || product.category,
      description: description !== undefined ? description : product.description
    };

    console.log('📝 Updating product with:', updateData);

    const updatedProduct = await Product.findByIdAndUpdate(
      req.params.id,
      updateData,
      { new: true, runValidators: true }
    );

    console.log(`✅ Product updated by ${req.user.name} (${req.user.role})`);

    res.json({
      success: true,
      message: 'Product updated successfully',
      product: updatedProduct
    });
  } catch (error) {
    console.error('❌ Update product error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Server error'
    });
  }
});

// ✅ DELETE PRODUCT - Admin only
app.delete('/api/products/:id', protect, adminOnly, async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    await Product.findByIdAndDelete(req.params.id);
    
    console.log(`🗑️ Product deleted by ${req.user.name} (${req.user.role})`);

    res.json({
      success: true,
      message: 'Product deleted successfully'
    });
  } catch (error) {
    console.error('❌ Delete product error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Server error'
    });
  }
});

// ============ CART & WISHLIST ROUTES ============

// ✅ Get User's Cart
app.get('/api/user/cart', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id)
      .populate('cart.productId', 'name price originalPrice image category rating description');
    
    const cart = user.cart.map(item => ({
      id: item.productId._id,
      name: item.productId.name,
      price: item.productId.price,
      originalPrice: item.productId.originalPrice,
      image: item.productId.image,
      category: item.productId.category,
      rating: item.productId.rating,
      description: item.productId.description,
      quantity: item.quantity
    }));

    res.json({
      success: true,
      cart
    });
  } catch (error) {
    console.error('❌ Get cart error:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// ✅ Add to Cart
app.post('/api/user/cart', protect, async (req, res) => {
  try {
    const { productId, quantity = 1 } = req.body;
    
    if (!productId) {
      return res.status(400).json({
        success: false,
        message: 'Product ID is required'
      });
    }

    const user = await User.findById(req.user._id);
    
    const existingItem = user.cart.find(
      item => item.productId.toString() === productId
    );

    if (existingItem) {
      existingItem.quantity += quantity;
    } else {
      user.cart.push({ productId, quantity });
    }

    await user.save();
    await user.populate('cart.productId', 'name price originalPrice image category rating description');

    const cart = user.cart.map(item => ({
      id: item.productId._id,
      name: item.productId.name,
      price: item.productId.price,
      originalPrice: item.productId.originalPrice,
      image: item.productId.image,
      category: item.productId.category,
      rating: item.productId.rating,
      description: item.productId.description,
      quantity: item.quantity
    }));

    res.json({
      success: true,
      message: 'Product added to cart',
      cart
    });
  } catch (error) {
    console.error('❌ Add to cart error:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// ✅ Update Cart Quantity
app.put('/api/user/cart/:productId', protect, async (req, res) => {
  try {
    const { productId } = req.params;
    const { quantity } = req.body;

    if (!quantity || quantity < 1) {
      return res.status(400).json({
        success: false,
        message: 'Invalid quantity'
      });
    }

    const user = await User.findById(req.user._id);
    
    const cartItem = user.cart.find(
      item => item.productId.toString() === productId
    );

    if (!cartItem) {
      return res.status(404).json({
        success: false,
        message: 'Item not found in cart'
      });
    }

    cartItem.quantity = quantity;
    await user.save();
    await user.populate('cart.productId', 'name price originalPrice image category rating description');

    const cart = user.cart.map(item => ({
      id: item.productId._id,
      name: item.productId.name,
      price: item.productId.price,
      originalPrice: item.productId.originalPrice,
      image: item.productId.image,
      category: item.productId.category,
      rating: item.productId.rating,
      description: item.productId.description,
      quantity: item.quantity
    }));

    res.json({
      success: true,
      message: 'Cart updated',
      cart
    });
  } catch (error) {
    console.error('❌ Update cart error:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// ✅ Remove from Cart
app.delete('/api/user/cart/:productId', protect, async (req, res) => {
  try {
    const { productId } = req.params;

    const user = await User.findById(req.user._id);
    user.cart = user.cart.filter(
      item => item.productId.toString() !== productId
    );

    await user.save();
    await user.populate('cart.productId', 'name price originalPrice image category rating description');

    const cart = user.cart.map(item => ({
      id: item.productId._id,
      name: item.productId.name,
      price: item.productId.price,
      originalPrice: item.productId.originalPrice,
      image: item.productId.image,
      category: item.productId.category,
      rating: item.productId.rating,
      description: item.productId.description,
      quantity: item.quantity
    }));

    res.json({
      success: true,
      message: 'Item removed from cart',
      cart
    });
  } catch (error) {
    console.error('❌ Remove from cart error:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// ✅ Clear Cart
app.delete('/api/user/cart', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    user.cart = [];
    await user.save();

    res.json({
      success: true,
      message: 'Cart cleared'
    });
  } catch (error) {
    console.error('❌ Clear cart error:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// ✅ Get User's Wishlist
app.get('/api/user/wishlist', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id)
      .populate('wishlist.productId', 'name price originalPrice image category rating description');

    const wishlist = user.wishlist.map(item => ({
      id: item.productId._id,
      name: item.productId.name,
      price: item.productId.price,
      originalPrice: item.productId.originalPrice,
      image: item.productId.image,
      category: item.productId.category,
      rating: item.productId.rating,
      description: item.productId.description,
      addedAt: item.addedAt
    }));

    res.json({
      success: true,
      wishlist
    });
  } catch (error) {
    console.error('❌ Get wishlist error:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// ✅ Toggle Wishlist
app.post('/api/user/wishlist', protect, async (req, res) => {
  try {
    const { productId } = req.body;
    
    if (!productId) {
      return res.status(400).json({
        success: false,
        message: 'Product ID is required'
      });
    }

    const user = await User.findById(req.user._id);
    
    const existingIndex = user.wishlist.findIndex(
      item => item.productId.toString() === productId
    );

    if (existingIndex !== -1) {
      user.wishlist.splice(existingIndex, 1);
      await user.save();
      
      res.json({
        success: true,
        message: 'Removed from wishlist',
        wishlisted: false
      });
    } else {
      user.wishlist.push({ productId });
      await user.save();
      
      res.json({
        success: true,
        message: 'Added to wishlist',
        wishlisted: true
      });
    }
  } catch (error) {
    console.error('❌ Toggle wishlist error:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// ✅ Remove from Wishlist
app.delete('/api/user/wishlist/:productId', protect, async (req, res) => {
  try {
    const { productId } = req.params;

    const user = await User.findById(req.user._id);
    user.wishlist = user.wishlist.filter(
      item => item.productId.toString() !== productId
    );

    await user.save();

    res.json({
      success: true,
      message: 'Removed from wishlist'
    });
  } catch (error) {
    console.error('❌ Remove from wishlist error:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// ✅ Clear Wishlist
app.delete('/api/user/wishlist', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    user.wishlist = [];
    await user.save();

    res.json({
      success: true,
      message: 'Wishlist cleared'
    });
  } catch (error) {
    console.error('❌ Clear wishlist error:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// ============ 404 HANDLER ============
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Cannot find ${req.originalUrl} on this server`
  });
});

// ============ ERROR HANDLER ============
app.use((err, req, res, next) => {
  console.error('❌ Error:', err);
  res.status(err.statusCode || 500).json({
    success: false,
    message: err.message || 'Internal server error'
  });
});

// ============ START SERVER ============
mongoose
  .connect(MONGODB_URI)
  .then(() => {
    console.log('✅ MongoDB connected successfully');
    app.listen(PORT, () => {
      console.log(`✅ Server running on http://localhost:${PORT}`);
      console.log(`📡 Test: http://localhost:${PORT}/api/test`);
      console.log(`📦 Products: http://localhost:${PORT}/api/products`);
      console.log(`🔐 Auth: http://localhost:${PORT}/api/auth/login`);
      console.log(`👤 Profile: http://localhost:${PORT}/api/auth/me`);
    });
  })
  .catch((err) => {
    console.error('❌ MongoDB connection error:', err);
    process.exit(1);
  });

// ============ UNHANDLED REJECTIONS ============
process.on('unhandledRejection', (err) => {
  console.error('❌ UNHANDLED REJECTION! 💥');
  console.error(err.name, err.message);
  process.exit(1);
});

process.on('uncaughtException', (err) => {
  console.error('❌ UNCAUGHT EXCEPTION! 💥');
  console.error(err.name, err.message);
  process.exit(1);
});