import mongoose from "mongoose";

const { ObjectId } = mongoose.Schema.Types;

const enrollmentSchema = new mongoose.Schema(
  {
    studentId: { type: ObjectId, ref: "User" },
    sectionId: { type: ObjectId, ref: "Section" },
    status: { type: String, default: "Enrolled" }, // Enrolled, Dropped
    enrolledAt: { type: Date, default: Date.now },
    droppedAt: { type: Date },
  },
  { timestamps: true }
);

// a student can have only one enrollment record per section
enrollmentSchema.index({ studentId: 1, sectionId: 1 }, { unique: true });

export default mongoose.model("Enrollment", enrollmentSchema);