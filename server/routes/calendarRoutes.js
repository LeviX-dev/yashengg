import express from "express";
import {
  getEvents,
  addEvent,
  deleteEvent,
  markHolidayById,
  getHolidays,
  addHoliday,
  updateHoliday,
  deleteHoliday,
} from "../controllers/calendarController.js";

const router = express.Router();

router.get("/calendar", getEvents);
router.post("/calendar", addEvent);
router.delete("/calendar/:id", deleteEvent);
router.put("/calendar/mark-holiday", markHolidayById);

// Holiday management routes
router.get("/calendar/holidays", getHolidays);
router.post("/calendar/holidays", addHoliday);
router.put("/calendar/holidays/:id", updateHoliday);
router.delete("/calendar/holidays/:id", deleteHoliday);

export default router;
