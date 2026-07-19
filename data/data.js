// data.js - 1000 Products with proper structure
const ADMIN_ID = "6a5c524a5c6d88a2b58e90d7";

// ============ DATA POOLS ============
const categories = [
  "Electronics", "Fashion", "Home & Kitchen", "Beauty & Personal Care",
  "Sports & Outdoors", "Books", "Toys & Games", "Automotive",
  "Health & Wellness", "Office Products", "Pet Supplies", "Garden & Outdoor",
  "Tools & Home Improvement", "Grocery & Gourmet", "Baby Products",
  "Jewelry", "Watches", "Sunglasses", "Footwear", "Bags & Luggage",
  "Furniture", "Bedding", "Decor", "Lighting", "Cookware",
  "Musical Instruments", "Photography", "Computers", "Mobile Phones"
];

const brands = [
  "Samsung", "Apple", "Sony", "LG", "Panasonic", "Philips", "Dell", "HP", "Lenovo",
  "Asus", "Acer", "Microsoft", "Google", "Amazon", "Bose", "JBL", "Sennheiser",
  "Nike", "Adidas", "Puma", "Reebok", "Under Armour", "New Balance", "Converse",
  "Levi's", "Zara", "H&M", "Uniqlo", "Gap", "Tommy Hilfiger", "Calvin Klein",
  "KitchenAid", "Cuisinart", "Hamilton Beach", "Instant Pot", "Le Creuset",
  "Dyson", "iRobot", "Shark", "Bissell", "Hoover", "Miele", "Bosch",
  "Canon", "Nikon", "Fujifilm", "GoPro", "DJI", "Garmin", "Fitbit",
  "Rolex", "Omega", "Casio", "Fossil", "Michael Kors", "Coach", "Gucci",
  "LEGO", "Mattel", "Hasbro", "Fisher-Price", "Melissa & Doug", "VTech",
  "Purina", "Hill's", "Royal Canin", "Pedigree", "Whiskas", "Iams",
  "Miracle-Gro", "Scotts", "Ortho", "Roundup", "Spectracide"
];

const productNames = [
  "Wireless Headphones", "Bluetooth Speaker", "Smart Watch", "Gaming Mouse",
  "Mechanical Keyboard", "Monitor", "Laptop", "Tablet", "Smartphone",
  "Charger", "Power Bank", "USB Cable", "Screen Protector", "Phone Case",
  "Running Shoes", "Sneakers", "Boots", "Sandals", "Backpack", "Handbag",
  "Wallet", "Belt", "Jacket", "T-Shirt", "Jeans", "Shirt", "Dress", "Skirt",
  "Blender", "Coffee Maker", "Toaster", "Microwave", "Air Fryer", "Pressure Cooker",
  "Slow Cooker", "Stand Mixer", "Food Processor", "Juicer", "Ice Cream Maker",
  "Vitamins", "Protein Powder", "Supplements", "Fitness Tracker", "Yoga Mat",
  "Dumbbells", "Resistance Bands", "Jump Rope", "Water Bottle", "Lunch Box",
  "Desk Lamp", "Office Chair", "Standing Desk", "Bookshelf", "File Cabinet",
  "Robot Vacuum", "Air Purifier", "Humidifier", "Fan", "Space Heater",
  "Grill", "Smoker", "Fire Pit", "Garden Hose", "Plant Pot", "Bird Feeder",
  "Car Charger", "Phone Stand", "Selfie Stick", "Tripod", "Camera Lens",
  "Puzzle", "Board Game", "Action Figure", "Doll", "Remote Control Car",
  "Building Blocks", "Art Set", "Crayons", "Play-Doh", "Stuffed Animal",
  "Perfume", "Lipstick", "Foundation", "Mascara", "Nail Polish", "Shampoo",
  "Conditioner", "Soap", "Lotion", "Sunscreen", "Facial Cleanser", "Toner",
  "Serum", "Moisturizer", "Eye Cream", "Face Mask", "Primer", "Concealer"
];

const adjectives = [
  "Premium", "Ultra", "Pro", "Max", "Elite", "Essential", "Smart", "Advanced",
  "Compact", "Portable", "Wireless", "Waterproof", "Durable", "Lightweight",
  "Ergonomic", "High-Performance", "Professional", "Digital", "Intelligent",
  "Precision", "High-Speed", "Long-Lasting", "Eco-Friendly", "Rechargeable",
  "Stylish", "Classic", "Modern", "Luxury", "Affordable", "Reliable", "Powerful"
];

// ============ HELPER FUNCTIONS ============
const getRandomInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
const getRandomFloat = (min, max) => parseFloat((Math.random() * (max - min) + min).toFixed(1));

// ============ GENERATE PRODUCTS ============
const generateProducts = (count = 1000) => {
  const products = [];
  const usedNames = new Set();

  for (let i = 0; i < count; i++) {
    // Generate unique name
    let name;
    let attempts = 0;
    do {
      const brand = brands[getRandomInt(0, brands.length - 1)];
      const adj = adjectives[getRandomInt(0, adjectives.length - 1)];
      const product = productNames[getRandomInt(0, productNames.length - 1)];
      const model = getRandomInt(100, 999);
      name = `${brand} ${adj} ${product} ${model}`;
      attempts++;
    } while (usedNames.has(name) && attempts < 50);
    
    usedNames.add(name);

    // Generate price (rounded to nearest 50)
    const basePrice = getRandomInt(300, 20000);
    const price = Math.round(basePrice / 50) * 50;
    
    // Original price (15-45% higher)
    const discountPercent = getRandomInt(10, 45);
    const originalPrice = Math.round((price / (1 - discountPercent / 100)) / 50) * 50;

    // Rating (3.0 - 5.0)
    const rating = getRandomFloat(3.0, 5.0);
    const review = getRandomInt(0, 800);

    // Image from picsum.photos
    const imageId = getRandomInt(1, 1000);
    const image = `https://picsum.photos/id/${imageId}/400/400`;

    const product = {
      name: name,
      price: price,
      originalPrice: originalPrice > price ? originalPrice : price + getRandomInt(200, 1000),
      rating: rating,
      review: review,
      image: image,
      isNew: Math.random() < 0.2, // 20% chance
      isFalse: Math.random() < 0.12, // 12% chance
      category: categories[getRandomInt(0, categories.length - 1)]
    };

    products.push(product);
  }

  return products;
};

// ============ GENERATE 1000 PRODUCTS ============
const products = generateProducts(1000);

// ============ LOG SUMMARY ============
console.log(`✅ Generated ${products.length} products`);

// Category distribution
const categoryCount = {};
products.forEach(p => {
  categoryCount[p.category] = (categoryCount[p.category] || 0) + 1;
});

console.log('\n📊 Category Distribution:');
Object.entries(categoryCount)
  .sort((a, b) => b[1] - a[1])
  .forEach(([category, count]) => {
    console.log(`  ${category}: ${count} products`);
  });

// Price range summary
const prices = products.map(p => p.price);
const minPrice = Math.min(...prices);
const maxPrice = Math.max(...prices);
const avgPrice = Math.round(prices.reduce((a, b) => a + b, 0) / prices.length);
console.log(`\n💰 Price Range: Rs. ${minPrice} - Rs. ${maxPrice}`);
console.log(`📊 Average Price: Rs. ${avgPrice}`);

module.exports = products;