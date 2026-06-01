// import express from "express";
// import session from "express-session";
// import cors from "cors";
// import authRoutes from "./routes/authRoutes.js";
// import departmentRoutes from "./routes/departmentRoutes.js";
// import designationRoutes from "./routes/designationRoutes.js";
// import employeeRoutes from "./routes/employeeRoutes.js";
// import rolesRouter from "./routes/rolesRoutes.js";
// import permissionRoutes from "./routes/permissionsRoutes.js";
// import geoLocationRoutes from "./routes/geoLocationRoutes.js";
// import officeShiftRoutes from "./routes/officeShiftRoutes.js";
// import policyRoutes from "./routes/policyRoutes.js";
// import announcementRoutes from "./routes/announcementRoutes.js";
// import usersRoutes from "./routes/usersRoutes.js";
// import calendarRoutes from "./routes/calendarRoutes.js";
// import yearattendenceRoutes from "./routes/yearattendeceRoutes.js";
// import "./cron/attendanceCron.js";
// import { startAttendanceCron } from "./cron/attendanceCron.js";
// import { generateTodayAttendance } from "./controllers/yearattendeceController.js";
// import leaveRoutes from "./routes/leaveRoutes.js";
// import companyRoutes from "./routes/companyRoutes.js";
// import navigationRoutes from "./routes/navigationRoutes.js";

// const app = express();

// app.use(express.json());

// app.use(
//   cors({
//     origin: ["http://localhost:3000", "https://react5.myospaz.in"],
//     credentials: true,
//   }),
// );

// app.set("trust proxy", 1);

// app.use(
//   session({
//     name: "sessionId",
//     secret: "mysessionsecret",
//     resave: false,
//     saveUninitialized: false,
//     cookie: {
//       secure: true, // HTTPS ke liye MUST
//       sameSite: "none", // cross-origin ke liye MUST
//       httpOnly: true,
//     },
//   }),
// );

// app.use("/api/auth", authRoutes);
// app.use("/api", departmentRoutes);
// app.use("/api", designationRoutes);
// app.use("/api", employeeRoutes);
// app.use("/api", usersRoutes);
// app.use("/api", rolesRouter);
// app.use("/api/permissions", permissionRoutes);
// app.use("/api", geoLocationRoutes);
// app.use("/api", officeShiftRoutes);
// app.use("/api/policies", policyRoutes);
// app.use("/api", announcementRoutes);
// app.use("/api", calendarRoutes);
// app.use("/api", yearattendenceRoutes);
// app.use("/api", leaveRoutes);
// app.use("/api/companies", companyRoutes);
// app.use("/api", navigationRoutes);
// app.listen(5000, async () => {
//   console.log("Server running on port 5000");

//   // ✅ Start CRON
//   startAttendanceCron();

//   // ✅ Ensure today's attendance
//   await generateTodayAttendance();

//   console.log("✅ System ready");
// });

import express from "express";
import session from "express-session";
import cors from "cors";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

// ROUTES
import authRoutes from "./routes/authRoutes.js";
import departmentRoutes from "./routes/departmentRoutes.js";
import designationRoutes from "./routes/designationRoutes.js";
import employeeRoutes from "./routes/employeeRoutes.js";
import rolesRouter from "./routes/rolesRoutes.js";
import permissionRoutes from "./routes/permissionsRoutes.js";
import geoLocationRoutes from "./routes/geoLocationRoutes.js";
import officeShiftRoutes from "./routes/officeShiftRoutes.js";
import policyRoutes from "./routes/policyRoutes.js";
import announcementRoutes from "./routes/announcementRoutes.js";
import usersRoutes from "./routes/usersRoutes.js";
import calendarRoutes from "./routes/calendarRoutes.js";
import yearattendenceRoutes from "./routes/yearattendeceRoutes.js";
import leaveRoutes from "./routes/leaveRoutes.js";
import companyRoutes from "./routes/companyRoutes.js";
import navigationRoutes from "./routes/navigationRoutes.js";
import dashboardRoutes from "./routes/dashboardRoutes.js";
import payslipRoutes from "./routes/payslipRoutes.js";
import salaryPolicyRoutes from "./routes/salaryPolicyRoutes.js";
import leavePolicyRoutes from "./routes/leavePolicyRoutes.js";
import employeeLeaveRoutes from "./routes/employeeLeaveRoutes.js";

// CRON
import "./cron/attendanceCron.js";
import { startAttendanceCron } from "./cron/attendanceCron.js";
import { generateTodayAttendance } from "./controllers/yearattendeceController.js";

dotenv.config();

const app = express();

// ================= __dirname FIX (ESM) =================
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ================= MIDDLEWARE =================
app.use(express.json());

app.use(
  cors({
    origin: [
      "http://localhost:3000",
      "https://react7.myospaz.in", // change domain
    ],
    credentials: true,
  }),
);

app.set("trust proxy", 1);

// ================= SESSION =================
app.use(
  session({
    name: "sessionId",
    secret: process.env.SESSION_SECRET || "mysessionsecret",
    resave: false,
    saveUninitialized: false,
    cookie: {
      secure: true,
      sameSite: "none",
      httpOnly: true,
    },
  }),
);

// ================= STATIC (React Build Serve) =================
app.use(express.static(__dirname));

// ================= ROUTES =================
app.use("/api/auth", authRoutes);
app.use("/api", departmentRoutes);
app.use("/api", designationRoutes);
app.use("/api", employeeRoutes);
app.use("/api", usersRoutes);
app.use("/api", rolesRouter);
app.use("/api/permissions", permissionRoutes);
app.use("/api", geoLocationRoutes);
app.use("/api", officeShiftRoutes);
app.use("/api/policies", policyRoutes);
app.use("/api", announcementRoutes);
app.use("/api", calendarRoutes);
app.use("/api", yearattendenceRoutes);
app.use("/api", leaveRoutes);
app.use("/api/companies", companyRoutes);
app.use("/api", navigationRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api", payslipRoutes);
app.use("/api", salaryPolicyRoutes);
app.use("/api", leavePolicyRoutes);
app.use("/api", employeeLeaveRoutes);
// ================= ROOT =================
app.get("/", (req, res) => {
  res.send("🚀 Backend running...");
});

// ================= SPA FALLBACK =================
app.use((req, res, next) => {
  if (req.path.startsWith("/api")) return next();
  res.sendFile(path.join(__dirname, "index.html"));
});

// ================= ERROR HANDLER =================
app.use((err, req, res, next) => {
  console.error("❌ Error:", err);
  res.status(500).json({ message: "Internal Server Error" });
});

// ================= START SERVER =================
const PORT = process.env.PORT;

if (!PORT) {
  console.error("❌ PORT not provided by Passenger");
  process.exit(1);
}

app.listen(PORT, async () => {
  console.log(`🚀 Server running on port ${PORT}`);

  try {
    startAttendanceCron();
    await generateTodayAttendance();
    console.log("✅ System ready");
  } catch (error) {
    console.error("❌ Startup error:", error);
  }
});
