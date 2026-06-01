import { Router } from "express";
import {
  getAllGeoLocations,
  getGeoLocationById,
  createGeoLocation,
  updateGeoLocation,
  deleteGeoLocation,
  bulkDeleteGeoLocations,
} from "../controllers/geoLocationController.js";

const router = Router();

router.get("/geo-locations", getAllGeoLocations);
// router.get("/:id", getGeoLocationById);
router.post("/add/geo-locations", createGeoLocation);
router.put("/geo-locations/:id", updateGeoLocation);
router.delete("/geo-locations/delete/:id", deleteGeoLocation);
router.post("/geo-locations/bulk-delete", bulkDeleteGeoLocations);

export default router;
