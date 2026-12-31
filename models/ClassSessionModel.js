import mongoose from "mongoose";

const { ObjectId } = mongoose.Schema.Types;

const classSessionSchema = new mongoose.Schema(
  {
    sectionId: { type: ObjectId, ref: "Section" },
    startAt: { type: Date },
    endAt: { type: Date },
    topic: { type: String, trim: true },
    room: { type: String, trim: true },
    meetingLink: { type: String, trim: true }, // online class ke liye
    status: { type: String, default: "Planned" }, // Planned, Completed, Cancelled
    cancelReason: { type: String, trim: true },
  },
  { timestamps: true }
);

// section ke sessions tarteeb se dhoondne ke liye
classSessionSchema.index({ sectionId: 1, startAt: 1 });

export default mongoose.model("ClassSession", classSessionSchema);