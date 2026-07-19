// models/Product.js
const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Product name is required'],
    trim: true,
    unique: true
  },
  price: {
    type: Number,
    required: [true, 'Price is required'],
    min: [0, 'Price cannot be negative']
  },
  originalPrice: {
    type: Number,
    default: 0,
    min: [0, 'Original price cannot be negative']
  },
  rating: {
    type: Number,
    default: 0,
    min: [0, 'Rating cannot be less than 0'],
    max: [5, 'Rating cannot be more than 5']
  },
  review: {
    type: Number,
    default: 0,
    min: [0, 'Reviews cannot be negative']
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
    required: [true, 'Category is required'],
    trim: true
  },
  // ✅ NEW: Track who added the product
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Product must have a creator']
  },
  // ✅ NEW: Track if product is active
  isActive: {
    type: Boolean,
    default: true
  },
  // ✅ NEW: Stock quantity
  stock: {
    type: Number,
    default: 0,
    min: [0, 'Stock cannot be negative']
  },
  // ✅ NEW: Product description
  description: {
    type: String,
    default: '',
    maxlength: [1000, 'Description cannot exceed 1000 characters']
  }
}, {
  timestamps: true
});

// ✅ NEW: Virtual field for discount percentage
productSchema.virtual('discountPercentage').get(function() {
  if (this.originalPrice > 0 && this.originalPrice > this.price) {
    return Math.round(((this.originalPrice - this.price) / this.originalPrice) * 100);
  }
  return 0;
});

// ✅ NEW: Index for better query performance
productSchema.index({ category: 1, createdAt: -1 });
productSchema.index({ name: 'text' });

// ✅ NEW: Method to check if product is on sale
productSchema.methods.isOnSale = function() {
  return this.originalPrice > 0 && this.originalPrice > this.price;
};

// ✅ NEW: Static method to get products by category
productSchema.statics.findByCategory = function(category) {
  return this.find({ category, isActive: true });
};

// ✅ NEW: Static method to get featured products
productSchema.statics.getFeatured = function(limit = 8) {
  return this.find({ isFalse: true, isActive: true })
    .sort({ createdAt: -1 })
    .limit(limit);
};

module.exports = mongoose.model('Product', productSchema);