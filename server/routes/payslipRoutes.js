import express from "express";
import {
  getAvailableEmployees,
  getPayslipPreview,
  generatePayslip,
  bulkGeneratePayslips,
  getPayslipsByMonth,
  getPayslipById,
  deletePayslip,
  updatePayslipStatus,
} from "../controllers/payslipController.js";
import { checkAuth } from "../middleware/authMiddleware.js";

const router = express.Router();

// Available employees (no payslip yet for selected month/year)
router.get("/payslips/available-employees", checkAuth, getAvailableEmployees);

// Preview payslip without saving
router.get("/payslips/preview", checkAuth, getPayslipPreview);

// Generate single payslip
router.post("/payslips/generate", checkAuth, generatePayslip);

// Bulk generate payslips
router.post("/payslips/bulk-generate", checkAuth, bulkGeneratePayslips);

// Get all payslips for a month
router.get("/payslips/by-month", checkAuth, getPayslipsByMonth);

// Get single payslip (for PDF print)
router.get("/payslips/:id", checkAuth, getPayslipById);

// Delete payslip
router.delete("/payslips/:id", checkAuth, deletePayslip);

// Update payslip status (paid/unpaid)
router.put("/payslips/:id/status", checkAuth, updatePayslipStatus);

export default router;
