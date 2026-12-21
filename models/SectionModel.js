import mongoose from "mongoose";

const { ObjectId } = mongoose.Schema.Types;

const sectionSchema = new mongoose.Schema(
  {
    courseId: { type: ObjectId, ref: "Course" },
    termId: { type: ObjectId, ref: "Term" },
    sectionCode: { type: String, trim: true, uppercase: true },
    capacity: { type: Number },
    enrolledCount: { type: Number, default: 0 },
    deliveryMode: { type: String, enum: ["On-campus", "Online", "Hybrid"] },
    schedule: [
      { day: String, startTime: String, endTime: String, room: String },
    ],
    professorIds: [{ type: ObjectId, ref: "User" }],
    status: { type: String, default: "Open" },
  },
  { timestamps: true }
);

// ek course ke ek term me ek hi sectionCode
sectionSchema.index({ courseId: 1, termId: 1, sectionCode: 1 }, { unique: true });

export default mongoose.model("Section", sectionSchema);