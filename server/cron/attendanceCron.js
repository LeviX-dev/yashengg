import cron from "node-cron";
import { generateTodayAttendance } from "../controllers/yearattendeceController.js";

// ✅ DAILY at 12:00 AM
export const startAttendanceCron = () => {
  console.log("🟢 Attendance CRON initialized");

  // ✅ DAILY at 12:00 AM
  cron.schedule("0 0 * * *", async () => {
    console.log("🕛 Daily Attendance CRON START:", new Date().toLocaleString());

    await generateTodayAttendance();

    console.log("✅ Daily Attendance CRON END");
  });
};
