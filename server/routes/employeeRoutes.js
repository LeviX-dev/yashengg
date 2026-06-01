// import express from "express";
// import {
//   addAttendance,
//   addEmployee,
//   deleteEmployee,
//   deleteEmployees,
//   getAllEmployeesDropdown,
//   getAllGeoLocations,
//   getAttendance,
//   getCompanies,
//   getDesignations,
//   getEmployeeById,
//   getEmployees,
//   getOfficeShifts,
//   getOfficeShiftsbyName,
//   getRoles,
//   updateEmployee,
//   updateEmployeeStatus,
// } from "../controllers/employeeController.js";
// import { getDepartments } from "../controllers/departmentController.js";
// import { checkAuth } from "../middleware/authMiddleware.js";

// const router = express.Router();

// router.get("/company/all", getCompanies);
// router.get("/departments/all", getDepartments);
// router.get("/designations/all", getDesignations);
// router.get("/employees/dropdown", getAllEmployeesDropdown);
// router.get("/shifts/all", getOfficeShifts);
// router.get("/office-shifts", getOfficeShiftsbyName);
// router.post("/add/employees", checkAuth, addEmployee);
// router.get("/employees", getEmployees);
// router.get("/employees/:id", getEmployeeById);
// router.get("/roles/all", getRoles);
// router.delete("/employees/:id", deleteEmployee);
// router.post("/employees/delete", deleteEmployees);
// router.put("/employees/:id", updateEmployee);
// router.put("/employees/:id/status", updateEmployeeStatus);
// router.post("/attendance/add", addAttendance);
// router.get("/attendance", getAttendance);
// router.get("/geo-locations", getAllGeoLocations);
// router.get("/employees/:id", getEmployeeById);

// export default router;

import express from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import {
  addAttendance,
  addEmployee,
  deleteEmployee,
  deleteEmployees,
  getAllEmployeesDropdown,
  getAllGeoLocations,
  getAttendance,
  getCompanies,
  getDesignations,
  getEmployeeById,
  getEmployeeSalaryAssignment,
  getEmployees,
  getOfficeShifts,
  getRoles,
  getSalaryMonthlyReport,
  saveCLAdjust,
  updateEmployeeSalary,
  updateEmployee,
  updateEmployeeStatus,
  uploadEmployeePhoto,
} from "../controllers/employeeController.js";
import { getDepartments } from "../controllers/departmentController.js";
import { checkAuth } from "../middleware/authMiddleware.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const uploadsDir = path.join(__dirname, "../../public/uploads/employees");
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, "employee-" + uniqueSuffix + path.extname(file.originalname));
  },
});

const fileFilter = (req, file, cb) => {
  const allowedTypes = /jpeg|jpg|png|jfif|gif/;
  const extname = allowedTypes.test(
    path.extname(file.originalname).toLowerCase(),
  );
  const mimetype = allowedTypes.test(file.mimetype);
  if (mimetype && extname) {
    return cb(null, true);
  } else {
    cb(new Error("Only gif, jpg, jpeg, png allowed"));
  }
};

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter,
});

const router = express.Router();

// ✅ Dropdown routes first (before :id param routes)
router.get("/employees/dropdown", getAllEmployeesDropdown);

// ✅ Fixed paths to match what frontend calls
router.get("/company/all", getCompanies);
router.get("/departments", getDepartments); // was /departments/all
router.get("/designations", getDesignations); // was /designations/all
router.get("/office-shifts", getOfficeShifts); // was /shifts/all
router.get("/roles/all", getRoles);
router.get("/geo-locations", getAllGeoLocations);

// Employees CRUD
router.post("/add/employees", checkAuth, addEmployee);
router.get("/employees", getEmployees);
router.get("/employees/:id", getEmployeeById); // ✅ only once
router.get("/employees/:id/salary", getEmployeeSalaryAssignment);
router.put("/employees/:id/salary", updateEmployeeSalary);
router.put("/employees/:id", updateEmployee);
router.put("/employees/:id/status", updateEmployeeStatus);
router.delete("/employees/:id", deleteEmployee);
router.post("/employees/delete", deleteEmployees);
router.post(
  "/employees/upload-photo",
  upload.single("photo"),
  uploadEmployeePhoto,
);

// Attendance
router.post("/attendance/add", addAttendance);
router.get("/attendance", getAttendance);
router.get(
"/salary-monthly-report",
getSalaryMonthlyReport
);
router.post(
  "/save-cl-adjust",
  saveCLAdjust
);

export default router;
