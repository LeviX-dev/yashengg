// import express from "express";
// import {
//   ensureAttendance,
//   generateTodayAttendance,
//   generateYearAttendance,
//   getAttendanceByDate,
//   getTodayHoliday,
//   getTodayShift,
// } from "../controllers/yearattendeceController.js";

// const router = express.Router();

// router.post("/generate-year", generateYearAttendance);

// // 🔥 2. Get today's shift (all employees)
// router.get("/today-shift", getTodayShift);

// // 🔥 3. Get today's holiday
// router.get("/today-holiday", getTodayHoliday);

// router.post("/attendance/ensure", ensureAttendance);

// // ✅ Get attendance by date
// router.get("/attendance/by-date", getAttendanceByDate);

// // ✅ Manual trigger (optional)
// router.get("/generate-today", async (req, res) => {
//   await generateTodayAttendance();
//   res.json({ success: true });
// });

// export default router;

import express from "express";
import {
  addAttendanceNewController,
  generateYearAttendance,
  getAttendanceByDate,
  getAttendanceByMonth,
  getAttendanceDetails,
  getAttendanceRange,
  getAttendanceSummaryByDate,
  getMonthlyReport,
  getTodayHoliday,
  getTodayShift,
  updateAttendanceController,
  uploadAttendance,
} from "../controllers/yearattendeceController.js";
import upload from "../middleware/upload.js";

const router = express.Router();

// ✅ yearly (optional admin use)
router.post("/generate-year", generateYearAttendance);

// ✅ useful APIs
router.get("/today-shift", getTodayShift);
router.get("/today-holiday", getTodayHoliday);
router.get("/attendance/by-date", getAttendanceByDate);
router.get("/attendance/summary-by-date", getAttendanceSummaryByDate);
router.get("/attendance/range", getAttendanceRange);
router.get("/attendance/month", getAttendanceByMonth);
router.get("/attendance/monthly-report", getMonthlyReport);
router.post("/attendance/addnew", addAttendanceNewController);
router.get("/attendance/:employee_id", getAttendanceDetails);
router.put("/attendance/update", updateAttendanceController); // ✅ update bhi same controller se handle karenge
router.post("/upload-attendance", upload.single("file"), uploadAttendance);

export default router;
