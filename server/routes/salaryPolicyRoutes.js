import express from "express";
import {
  getSalaryPolicies,
  getSalaryPolicyById,
  getPolicyEarnings,
  getPolicyDeductions,
  getPolicyContributions,
  addSalaryPolicy,
  updateSalaryPolicy,
  deleteSalaryPolicy,
} from "../controllers/salaryPolicyController.js";
import { checkAuth } from "../middleware/authMiddleware.js";

const router = express.Router();

// Get all policies
router.get("/salary-policies", checkAuth, getSalaryPolicies);

// Get single policy
router.get("/salary-policies/:id", checkAuth, getSalaryPolicyById);

// Get policy components
router.get("/salary-policies/:id/earnings", checkAuth, getPolicyEarnings);
router.get("/salary-policies/:id/deductions", checkAuth, getPolicyDeductions);
router.get("/salary-policies/:id/contributions", checkAuth, getPolicyContributions);

// Add new policy
router.post("/salary-policies/add", checkAuth, addSalaryPolicy);

// Update policy
router.put("/salary-policies/update/:id", checkAuth, updateSalaryPolicy);

// Delete policy
router.delete("/salary-policies/delete/:id", checkAuth, deleteSalaryPolicy);

export default router;
