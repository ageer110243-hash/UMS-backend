import 'dotenv/config';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import User from '../models/UserModel.js';

await mongoose.connect(process.env.DB_URL);

const exists = await User.findOne({ email: 'admin@gmail.com' });
if (!exists) {
  await User.create({
    institutionalId: 'ADMIN-001',
    name: 'Admin',
    email: 'admin@gmail.com',
    password: await bcrypt.hash('Admin12345', 10),
    role: 'admin',
  });
  console.log('Admin created');
} else {
  console.log('Admin already exists');
}
await mongoose.disconnect();