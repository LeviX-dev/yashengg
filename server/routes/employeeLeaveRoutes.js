import express from "express";
import {
  getEmployeeLeaves,
  applyForLeave,
  getPendingLeaves,
  updateLeaveStatus,
  getLeaveCalendar,
} from "../controllers/employeeLeaveController.js";
import { checkAuth } from "../middleware/authMiddleware.js";

const router = express.Router();

// Employee leave routes
router.get("/employee/:employee_id/leaves", checkAuth, getEmployeeLeaves);
router.post("/leave/apply", checkAuth, applyForLeave);
router.get("/leaves/pending", checkAuth, getPendingLeaves);
router.put("/leave/:id/status", checkAuth, updateLeaveStatus);
router.get("/leave/calendar", checkAuth, getLeaveCalendar);

export default router;
