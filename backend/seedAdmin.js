require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('./src/config/db');
const User = require('./src/models/User');

// Usage: node seedAdmin.js <username> <password> "<Full Name>"
const seedAdmin = async () => {
  try {
    await connectDB();

    const username = (process.argv[2] || 'admin').trim().toLowerCase();
    const password = process.argv[3] || 'Admin@12345';
    const fullName = process.argv[4] || 'Principal / System Admin';

    const existingAdmin = await User.findOne({ username });
    if (existingAdmin) {
      console.log(`[SEED SKIPPED] User '${username}' already exists (role: ${existingAdmin.role}).`);
      await mongoose.connection.close();
      process.exit(0);
    }

    await User.create({
      fullName,
      username,
      password,
      role: 'admin',
      isActive: true,
      mustChangePassword: false,
    });

    console.log(`[SEED SUCCESS] Admin account created for username: '${username}'`);
    await mongoose.connection.close();
    process.exit(0);
  } catch (error) {
    console.error(`[SEED ERROR] ${error.message}`);
    await mongoose.connection.close();
    process.exit(1);
  }
};

seedAdmin();