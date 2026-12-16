import mongoose from "mongoose";

const { ObjectId } = mongoose.Schema.Types;

const departmentSchema = new mongoose.Schema(
    {
        code: {
            type: String,
            unique: true,
            uppercase: true,
            trim: true
        },
        name: { 
            type: String,
             trim: true 
            },
        description: {
             type: String,
              trim: true 
            },
        headUserId: { 
            type: ObjectId,
             ref: "User" }, // HOD yahan set hota hai
        status: { 
            type: String,
             default: "Active" 
            },
    },
    { timestamps: true }
);

export default mongoose.model("Department", departmentSchema);