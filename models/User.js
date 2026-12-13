

const userSchema = new mongoose.Schema({
    institutionalId: { type: String, required: true, unique: true, trim: true },

    name: {
        type: String,
        required: true
    },

    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true
    },

    passwordHash: {
        type: String,
        required: true,
        select: false
    },

    role: {
        type: String,
        enum: ['admin', 'director', 'hod', 'professor', 'student'], required: true
    },

    status: {
        type: String,
        enum: ['Pending', 'Active', 'Suspended', 'Locked', 'Archived'], default: 'Active'
    },
    departmentId: {
        type: ObjectId,
        ref: 'Department'
    },   // hod/professor/student ke liye

    phone: String,

    lastLoginAt: Date,

    resetTokenHash: {
        type: String,
        select: false
    },
    resetTokenExpires: Date,
}, { timestamps: true });