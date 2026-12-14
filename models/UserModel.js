import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

const userSchema = new mongoose.Schema(
  {
    institutionalId: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: ['admin', 'director', 'hod', 'professor', 'student'],
      required: true,
    },
    status: {
      type: String,
      enum: ['Pending', 'Active', 'Suspended', 'Locked', 'Archived'],
      default: 'Active',
    },
    departmentId: { type: ObjectId, ref: 'Department' },
    phone: String,
    lastLoginAt: Date,
    resetTokenHash: { type: String, select: false },
    resetTokenExpires: Date,
  },
  { timestamps: true }
);

export default mongoose.model('User', userSchema);