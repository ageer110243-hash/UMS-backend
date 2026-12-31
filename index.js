import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import cookieParser from "cookie-parser";
import Connection from "./db/connection.js";
import authRoutes from "./router/authRoutes.js";
import departmentRoutes from "./router/departmentRoutes.js";
import programRoutes from "./router/programRoutes.js"
import courseRoutes from "./router/courseRoutes.js";
import academicYearRoutes from "./router/academicYearRoutes.js";
import termRoutes from "./router/termRoutes.js";
import sectionRoutes from "./router/sectionRoutes.js";
import enrollmentRoutes from "./router/enrollmentRoutes.js";
import sessionRoutes from "./router/sessionRoutes.js";



dotenv.config();
Connection();

const app = express();
const port = process.env.PORT || 3000;

app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }));
app.use(express.json());
app.use(cookieParser());

app.get("/api/v1/health", (req, res) => res.json({ status: "ok" }));
app.use("/api/v1/auth", authRoutes);

app.use("/api/v1/departments", departmentRoutes);
app.use("/api/v1/programs", programRoutes);
app.use("/api/v1/courses", courseRoutes);
app.use("/api/v1/academic-years", academicYearRoutes);
app.use("/api/v1/terms", termRoutes);
app.use("/api/v1/sections", sectionRoutes);
app.use("/api/v1/enrollments", enrollmentRoutes);
app.use("/api/v1/sessions", sessionRoutes);


  // hamesha sab routes ke baad

app.listen(port, () => {
  console.log(`Listening on port ${port}`);
});