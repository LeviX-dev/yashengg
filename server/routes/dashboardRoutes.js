import express from "express";
import {
  getDashboardSummary,
  getWorkChart,
} from "../controllers/dashboardController.js";

const router = express.Router();

router.get("/summary", getDashboardSummary);
router.get("/work-chart", getWorkChart);

export default router;
