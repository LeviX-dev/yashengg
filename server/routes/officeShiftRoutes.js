import express from "express";
import {
  getAllOfficeShifts,
  createOfficeShift,
  updateOfficeShift,
  deleteOfficeShift,
  bulkDeleteOfficeShift,
  addBonus,
  getBonusByShift,
  deleteBonus,
} from "../controllers/officeShiftController.js";

const router = express.Router();

router.get("/office-shifts/manage", getAllOfficeShifts);
router.get("/shift-bonus/:shiftId", getBonusByShift);
router.post("/office-shifts", createOfficeShift);

// ✅ NEW
router.put("/office-shifts/:id", updateOfficeShift);
router.delete("/office-shifts/:id", deleteOfficeShift);
router.delete("/shift-bonus/:id", deleteBonus);

// ✅ BULK DELETE (VERY IMPORTANT)
router.post("/office-shifts/bulk-delete", bulkDeleteOfficeShift);
router.post("/shift-bonus", addBonus);

export default router;
