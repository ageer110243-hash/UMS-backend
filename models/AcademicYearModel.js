import mongoose from "mongoose";

const academicYearSchema = new mongoose.Schema(
  {
    name: { type: String, unique: true, trim: true }, // jaise 2026-2027
    startDate: { type: Date },
    endDate: { type: Date },
    status: { type: String, default: "Planned" }, // Planned, Active, Closed
  },
  { timestamps: true }
);

export default mongoose.model("AcademicYear", academicYearSchema);