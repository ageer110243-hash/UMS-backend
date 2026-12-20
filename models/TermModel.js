import mongoose from "mongoose";

const { ObjectId } = mongoose.Schema.Types;

const termSchema = new mongoose.Schema(
  {
    academicYearId: { type: ObjectId, ref: "AcademicYear" },
    name: { type: String, trim: true }, // jaise Fall 2026
    startDate: { type: Date },
    endDate: { type: Date },
    registrationStart: { type: Date },
    registrationEnd: { type: Date },
    resultPublishDate: { type: Date },
    status: { type: String, default: "Planned" }, // Planned, Active, Closed
  },
  { timestamps: true }
);

export default mongoose.model("Term", termSchema);