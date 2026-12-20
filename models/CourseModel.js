import mongoose from "mongoose";

const { ObjectId } = mongoose.Schema.Types;

const courseSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      unique: true,
      uppercase: true,
      trim: true,
    },
    title: {
      type: String,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
    },
    creditHours: {
      type: Number,
    },
    departmentId: {
      type: ObjectId,
      ref: "Department",
    },
    prerequisiteCourseIds: [{ type: ObjectId, ref: "Course" }],
    status: {
      type: String,
      default: "Active",
    },
  },
  {
    timestamps: true,
  }
);

export default mongoose.model("Course", courseSchema);