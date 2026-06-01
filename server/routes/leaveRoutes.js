import express from "express";
import {
  getAllLeaves,
  getEmployeeLeaves,
  getRemainingLeaves,
  getAllEmployees,
  getAllDepartments,
  createLeave,
  deleteMultipleLeaves,
  deleteLeave,
  updateLeave,
} from "../controllers/leaveController.js";
import { applyForLeave } from "../controllers/employeeLeaveController.js";

const router = express.Router();

// Get all leaves (with filters)
router.get("/leaves", getAllLeaves);

// Get employee's leaves
router.get("/employee/:id/leaves", getEmployeeLeaves);

// Get remaining leave balance
router.get("/leave/remaining/:employeeId", getRemainingLeaves);

// Employees and departments for dropdowns
router.get("/employees", getAllEmployees);
router.get("/departments", getAllDepartments);

// Leave CRUD - Use applyForLeave for new leave applications (has balance check)
router.post("/leaves", applyForLeave);
router.put("/leaves/:id", updateLeave);
router.delete("/leaves/:id", deleteLeave);
router.delete("/leaves/bulk", deleteMultipleLeaves);

export default router;
