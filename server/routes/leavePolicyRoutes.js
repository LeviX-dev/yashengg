import express from "express";
import {
  getLeavePolicies,
  getLeavePolicyById,
  addLeavePolicy,
  updateLeavePolicy,
  deleteLeavePolicy,
  bulkAssignPolicyToEmployees,
  getEmployeePolicy,
  getEmployeeLeaveBalance,
  getAllLeaveTypes,
} from "../controllers/leavePolicyController.js";
import { checkAuth } from "../middleware/authMiddleware.js";

const router = express.Router();

// Leave Policy routes
router.get("/leave-policy/list", checkAuth, getLeavePolicies);
router.get("/leave-policy/:id", checkAuth, getLeavePolicyById);
router.post("/leave-policy/create", checkAuth, addLeavePolicy);
router.put("/leave-policy/update/:id", checkAuth, updateLeavePolicy);
router.delete("/leave-policy/delete/:id", checkAuth, deleteLeavePolicy);

// Leave Types (for dropdown)
router.get("/leave-types", checkAuth, getAllLeaveTypes);

// Employee leave assignment - BULK
router.post("/leave-policy/bulk-assign", checkAuth, bulkAssignPolicyToEmployees);

// Employee policy and balance
router.get("/employee/:employee_id/policy", checkAuth, getEmployeePolicy);
router.get("/employee/:employee_id/leave-balance", checkAuth, getEmployeeLeaveBalance);

export default router;
