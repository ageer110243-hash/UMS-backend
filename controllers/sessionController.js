import mongoose from "mongoose";
import ClassSession from "../models/ClassSessionModel.js";
import Section from "../models/SectionModel.js";
import Term from "../models/TermModel.js";
import Course from "../models/CourseModel.js";
import Enrollment from "../models/EnrollmentModel.js";
import handleError from "../middleware/errorHandler.js";

const STATUSES = ["Planned", "Completed", "Cancelled"];
const DAY_MS = 24 * 60 * 60 * 1000;

const fail = (res, status, message) =>
  res.status(status).json({ success: false, message });

const toDate = (value) => {
  if (value === undefined || value === null || value === "") return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
};

// Session banane aur badalne ka haq: admin, ya us section ka assigned professor
const canManage = (user, section) =>
  user.role === "admin" ||
  (user.role === "professor" &&
    section.professorIds.map(String).includes(String(user._id)));

// Kaun se sections ke sessions dekh sakta hai. null ka matlab: sab
const visibleSectionIds = async (user) => {
  if (user.role === "admin" || user.role === "director") return null;

  if (user.role === "professor") {
    const ids = await Section.find({ professorIds: user._id }).distinct("_id");
    return ids.map(String);
  }
  if (user.role === "student") {
    const ids = await Enrollment.find({
      studentId: user._id,
      status: "Enrolled",
    }).distinct("sectionId");
    return ids.map(String);
  }
  if (user.role === "hod") {
    if (!user.departmentId) return [];
    const courseIds = await Course.find({ departmentId: user.departmentId }).distinct("_id");
    const ids = await Section.find({ courseId: { $in: courseIds } }).distinct("_id");
    return ids.map(String);
  }
  return [];
};

// Meeting link sirf enrolled students aur assigned staff ko (SRS CLASS-011)
const present = (session, user) => {
  const obj = session.toObject();
  if (user.role === "hod" || user.role === "director") delete obj.meetingLink;
  return obj;
};

const withSection = (query) =>
  query.populate({
    path: "sectionId",
    select: "sectionCode courseId termId",
    populate: [
      { path: "courseId", select: "code title" },
      { path: "termId", select: "name" },
    ],
  });

// Isi section ka koi aur session (Cancelled ke ilawa) jo is waqt se takraye
const findClash = (sectionId, start, end, excludeId) =>
  ClassSession.findOne({
    sectionId,
    status: { $ne: "Cancelled" },
    startAt: { $lt: end },
    endAt: { $gt: start },
    ...(excludeId ? { _id: { $ne: excludeId } } : {}),
  });

// Session term ki dates ke andar ho. (endDate us din ki shuruaat hai, isliye ek din jod ke)
const insideTerm = (term, start, end) =>
  start >= term.startDate && end <= new Date(term.endDate.getTime() + DAY_MS);

// ------------------------------------------------------------------ create
const createSession = async (req, res) => {
  try {
    const { sectionId, startAt, endAt, topic, room, meetingLink } = req.body;

    // 1. Khali fields aur format
    if (!sectionId) return fail(res, 400, "Section is required");
    if (!startAt || !endAt) return fail(res, 400, "Start and end time are required");
    if (!mongoose.isValidObjectId(sectionId)) return fail(res, 400, "Invalid section ID");

    const start = toDate(startAt);
    const end = toDate(endAt);
    if (!start || !end) return fail(res, 400, "Invalid date or time");
    if (end <= start) return fail(res, 400, "End time must be after start time");

    // 2. Database checks
    const section = await Section.findById(sectionId);
    if (!section) return fail(res, 404, "Section not found");
    if (!canManage(req.user, section)) {
      return fail(res, 403, "You are not assigned to this section");
    }
    if (["Archived", "Cancelled"].includes(section.status)) {
      return fail(res, 400, "Sessions cannot be added to this section");
    }

    const term = await Term.findById(section.termId);
    if (!term) return fail(res, 400, "Term not found");
    if (!insideTerm(term, start, end)) {
      return fail(res, 400, "Session must fall within the term dates");
    }

    if (await findClash(sectionId, start, end)) {
      return fail(res, 400, "This time overlaps another session of the section");
    }

    // 3. Create
    const session = await ClassSession.create({
      sectionId,
      startAt: start,
      endAt: end,
      topic,
      room,
      meetingLink,
    });

    return res.status(201).json({
      success: true,
      message: "Session created successfully",
      session,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// -------------------------------------------------------------------- list
const getSessions = async (req, res) => {
  try {
    const filter = {};
    const allowed = await visibleSectionIds(req.user);

    if (req.query.sectionId) {
      if (!mongoose.isValidObjectId(req.query.sectionId)) {
        return fail(res, 400, "Invalid section ID");
      }
      if (allowed && !allowed.includes(String(req.query.sectionId))) {
        return fail(res, 403, "You do not have access to this section");
      }
      filter.sectionId = req.query.sectionId;
    } else if (allowed) {
      filter.sectionId = { $in: allowed };
    }

    if (req.query.status) {
      if (!STATUSES.includes(req.query.status)) {
        return fail(res, 400, "Invalid status filter");
      }
      filter.status = req.query.status;
    }

    const from = toDate(req.query.from);
    const to = toDate(req.query.to);
    if ((req.query.from && !from) || (req.query.to && !to)) {
      return fail(res, 400, "Invalid date filter");
    }
    if (from || to) {
      filter.startAt = {};
      if (from) filter.startAt.$gte = from;
      if (to) filter.startAt.$lte = to;
    }

    const sessions = await withSection(ClassSession.find(filter)).sort({ startAt: 1 });

    return res.status(200).json({
      success: true,
      sessions: sessions.map((s) => present(s, req.user)),
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// --------------------------------------------------------------- single one
const getSession = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return fail(res, 400, "Invalid session ID");
    }

    const session = await withSection(ClassSession.findById(req.params.id));
    if (!session) return fail(res, 404, "Session not found");

    const allowed = await visibleSectionIds(req.user);
    if (allowed && !allowed.includes(String(session.sectionId?._id))) {
      return fail(res, 403, "You do not have access to this session");
    }

    return res.status(200).json({ success: true, session: present(session, req.user) });
  } catch (error) {
    return handleError(res, error);
  }
};

// ------------------------------------------------------------------ update
// sectionId yahan nahi badalta
const updateSession = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return fail(res, 400, "Invalid session ID");
    }

    const session = await ClassSession.findById(req.params.id);
    if (!session) return fail(res, 404, "Session not found");

    const section = await Section.findById(session.sectionId);
    if (!section) return fail(res, 404, "Section not found");
    if (!canManage(req.user, section)) {
      return fail(res, 403, "You are not assigned to this section");
    }
    if (session.status !== "Planned") {
      return fail(res, 400, "Only a planned session can be edited");
    }

    const { topic, room, meetingLink, startAt, endAt } = req.body;
    if (
      topic === undefined && room === undefined && meetingLink === undefined &&
      startAt === undefined && endAt === undefined
    ) {
      return fail(res, 400, "Nothing to update");
    }

    // Waqt: jo aaya wo nayi, baaqi purani. Phir dono ko dobara check karo
    let start = session.startAt;
    let end = session.endAt;
    if (startAt !== undefined) {
      start = toDate(startAt);
      if (!start) return fail(res, 400, "Invalid start time");
    }
    if (endAt !== undefined) {
      end = toDate(endAt);
      if (!end) return fail(res, 400, "Invalid end time");
    }
    if (end <= start) return fail(res, 400, "End time must be after start time");

    if (startAt !== undefined || endAt !== undefined) {
      const term = await Term.findById(section.termId);
      if (!term || !insideTerm(term, start, end)) {
        return fail(res, 400, "Session must fall within the term dates");
      }
      if (await findClash(session.sectionId, start, end, session._id)) {
        return fail(res, 400, "This time overlaps another session of the section");
      }
      session.startAt = start;
      session.endAt = end;
    }

    if (topic !== undefined) session.topic = topic;
    if (room !== undefined) session.room = room;
    if (meetingLink !== undefined) session.meetingLink = meetingLink;

    await session.save();

    return res.status(200).json({
      success: true,
      message: "Session updated successfully",
      session,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// ------------------------------------------------------------------ status
// Planned se Completed ya Cancelled. Wapas nahi (history badalni nahi chahiye)
const setSessionStatus = async (req, res) => {
  try {
    const { status, cancelReason } = req.body;

    if (!mongoose.isValidObjectId(req.params.id)) {
      return fail(res, 400, "Invalid session ID");
    }
    if (!["Completed", "Cancelled"].includes(status)) {
      return fail(res, 400, "Status must be Completed or Cancelled");
    }
    if (status === "Cancelled" && (!cancelReason || !String(cancelReason).trim())) {
      return fail(res, 400, "A reason is required to cancel a session");
    }

    const session = await ClassSession.findById(req.params.id);
    if (!session) return fail(res, 404, "Session not found");

    const section = await Section.findById(session.sectionId);
    if (!section || !canManage(req.user, section)) {
      return fail(res, 403, "You are not assigned to this section");
    }
    if (session.status !== "Planned") {
      return fail(res, 400, "Only a planned session can be changed");
    }

    session.status = status;
    if (status === "Cancelled") session.cancelReason = cancelReason;
    await session.save();

    return res.status(200).json({
      success: true,
      message: `Session ${status.toLowerCase()}`,
      session,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

export { createSession, getSessions, getSession, updateSession, setSessionStatus };