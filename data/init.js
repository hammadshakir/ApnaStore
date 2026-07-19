// init.js - Better version with auto admin fetch
const mongoose = require("mongoose");
const Product = require("../models/Product");
const User = require("../models/User");
const products = require("./data");

// Database connection
mongoose
  .connect("mongodb://localhost:27017/apnastore")
  .then(async () => {
    console.log("✅ Database Connected");

    // 1. Find admin user
    let admin = await User.findOne({ role: 'admin' });
    
    if (!admin) {
      console.log("⚠️ No admin found. Creating default admin...");
      
      // Create admin if doesn't exist
      const bcrypt = require('bcryptjs');
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash('admin123', salt);
      
      admin = await User.create({
        name: 'Admin User',
        email: 'admin@apnastore.com',
        password: hashedPassword,
        role: 'admin',
        isVerified: true,
        emailVerified: true
      });
      
      console.log(`✅ Admin created: ${admin.email}`);
    }

    console.log(`👤 Using admin: ${admin.name} (${admin._id})`);

    // 2. Update products with admin ID
    const productsWithAdmin = products.map(p => ({
      ...p,
      createdBy: admin._id
    }));

    // 3. Delete all old data
    const deleted = await Product.deleteMany({});
    console.log(`🗑️ Deleted ${deleted.deletedCount} old products`);

    // 4. Insert new data
    const inserted = await Product.insertMany(productsWithAdmin);
    console.log(`✅ Inserted ${inserted.length} new products`);

    // 5. Show inserted products
    console.log("\n📦 Products Added:");
    inserted.forEach((p, i) => {
      console.log(`  ${i + 1}. ${p.name} - Rs.${p.price} (${p.category})`);
    });

    console.log("\n✅ Data Initialized Successfully!");
    mongoose.connection.close();
    console.log("🔌 Database connection closed");
    process.exit(0);
  })
  .catch((err) => {
    console.error("❌ Error:", err);
    mongoose.connection.close();
    process.exit(1);
  });