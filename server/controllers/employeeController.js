// import db from "../config/db.js";
// // import bcrypt from "bcrypt";
// import bcrypt from "bcryptjs";

// export const getCompanies = (req, res) => {
//   const sql = `
//     SELECT id, company_name
//     FROM companies
//     WHERE is_active = 1
//     ORDER BY company_name ASC
//   `;

//   db.query(sql, (err, result) => {
//     if (err) {
//       console.error("Company Fetch Error:", err);
//       return res.status(500).json({
//         success: false,
//         message: "Failed to fetch companies",
//       });
//     }

//     res.json({
//       success: true,
//       data: result,
//     });
//   });
// };

// // GET ALL DEPARTMENTS
// export const getDepartments = (req, res) => {
//   const { company_id } = req.query; // optional filter

//   let sql = `
//     SELECT id, department_name, company_id
//     FROM departments
//     WHERE (is_active = 1 OR is_active IS NULL)
//   `;

//   const params = [];

//   // 👉 agar company select kare toh filter ho
//   if (company_id) {
//     sql += " AND company_id = ?";
//     params.push(company_id);
//   }

//   sql += " ORDER BY department_name ASC";

//   db.query(sql, params, (err, result) => {
//     if (err) {
//       console.error("Department Fetch Error:", err);
//       return res.status(500).json({
//         success: false,
//         message: "Failed to fetch departments",
//       });
//     }

//     res.json({
//       success: true,
//       data: result,
//     });
//   });
// };

// // GET ALL DESIGNATIONS (company + department filter)
// export const getDesignations = (req, res) => {
//   const { company_id, department_id } = req.query;

//   let sql = `
//     SELECT id, designation_name, company_id, department_id
//     FROM designations
//     WHERE (is_active = 1 OR is_active IS NULL)
//   `;

//   const params = [];

//   // 🔹 filter by company
//   if (company_id) {
//     sql += " AND company_id = ?";
//     params.push(company_id);
//   }

//   // 🔹 filter by department
//   if (department_id) {
//     sql += " AND department_id = ?";
//     params.push(department_id);
//   }

//   sql += " ORDER BY designation_name ASC";

//   db.query(sql, params, (err, result) => {
//     if (err) {
//       console.error("Designation Fetch Error:", err);
//       return res.status(500).json({
//         success: false,
//         message: "Failed to fetch designations",
//       });
//     }

//     res.json({
//       success: true,
//       data: result,
//     });
//   });
// };

// // GET OFFICE SHIFTS (company wise)
// export const getOfficeShifts = (req, res) => {
//   const { company_id } = req.query;

//   let sql = `
//     SELECT id, shift_name, default_shift, company_id
//     FROM office_shifts
//     WHERE 1=1
//   `;

//   const params = [];

//   // 🔹 filter by company
//   if (company_id) {
//     sql += " AND company_id = ?";
//     params.push(company_id);
//   }

//   sql += " ORDER BY shift_name ASC";

//   db.query(sql, params, (err, result) => {
//     if (err) {
//       console.error("Office Shift Fetch Error:", err);
//       return res.status(500).json({
//         success: false,
//         message: "Failed to fetch office shifts",
//       });
//     }

//     res.json({
//       success: true,
//       data: result,
//     });
//   });
// };

// // GET ALL ROLES
// export const getRoles = (req, res) => {
//   const sql = `
//     SELECT id, name
//     FROM roles
//     WHERE is_active = 1 OR is_active IS NULL
//     ORDER BY name ASC
//   `;

//   db.query(sql, (err, result) => {
//     if (err) {
//       console.error("Role Fetch Error:", err);
//       return res.status(500).json({
//         success: false,
//         message: "Failed to fetch roles",
//       });
//     }

//     res.json({
//       success: true,
//       data: result,
//     });
//   });
// };

// // export const addEmployee = async (req, res) => {
// //   let connection;

// //   try {
// //     connection = await db.promise().getConnection();

// //     const {
// //       first_name,
// //       last_name,
// //       staff_id,
// //       email,
// //       contact_no,
// //       password,
// //       date_of_birth,
// //       gender,
// //       company_id,
// //       department_id,
// //       designation_id,
// //       office_shift_id,
// //       role_users_id,
// //       joining_date,
// //       state,
// //       city,
// //       zip_code,
// //       country,
// //       address,
// //       attendance_type,
// //       location_id,
// //     } = req.body;

// //     console.log("BODY DATA:", req.body);
// //     console.log("Country:", country);
// //     console.log("Address:", address);

// //     console.log("📥 Data:", req.body);

// //     // ✅ Validation
// //     if (!first_name || !email || !password) {
// //       return res.status(400).json({
// //         message: "Required fields missing ❌",
// //       });
// //     }

// //     const hashedPassword = await bcrypt.hash(password, 10);

// //     // ✅ START TRANSACTION
// //     await connection.beginTransaction();

// //     // ================= USERS =================
// //     const userSql = `
// //       INSERT INTO users
// //       (first_name, last_name, username, email, password, contact_no, role_users_id, is_active)
// //       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
// //     `;

// //     const username = req.body.username || email;
// //     const roleId = role_users_id ? Number(role_users_id) : 1;

// //     const [userResult] = await connection.query(userSql, [
// //       first_name,
// //       last_name,
// //       username,
// //       email,
// //       hashedPassword,
// //       contact_no,
// //       roleId,
// //       1,
// //     ]);

// //     const userId = userResult.insertId;
// //     console.log("✅ User ID:", userId);

// //     // ================= EMPLOYEE =================
// //     const empSql = `
// // INSERT INTO employees (
// // id,
// // first_name,
// // last_name,
// // staff_id,
// // email,
// // contact_no,
// // date_of_birth,
// // gender,
// // office_shift_id,
// // company_id,
// // department_id,
// // designation_id,
// // role_users_id,
// // joining_date,
// // state,
// // city,
// // zip_code,
// // country,
// // address,
// // attendance_type,
// // location_id,
// // is_active
// // )
// // VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
// // `;

// //     const shiftId = office_shift_id ? Number(office_shift_id) : null;
// //     const companyId = company_id ? Number(company_id) : null;
// //     const deptId = department_id ? Number(department_id) : null;
// //     const desigId = designation_id ? Number(designation_id) : null;

// //     const joinDate = joining_date || new Date().toISOString().slice(0, 10);

// //     const [empResult] = await connection.query(empSql, [
// //       userId,
// //       first_name,
// //       last_name,
// //       staff_id,
// //       email,
// //       contact_no,
// //       date_of_birth || null,
// //       gender || null,
// //       shiftId,
// //       companyId,
// //       deptId,
// //       desigId,
// //       roleId,
// //       joinDate,
// //       state || null,
// //       city || null,
// //       zip_code || null,
// //       country || null,
// //       address || null,
// //       attendance_type || null,
// //       location_id || null,
// //       1,
// //     ]);

// //     console.log("✅ Employee ID:", empResult.insertId);

// //     // ✅ COMMIT
// //     await connection.commit();

// //     res.json({
// //       success: true,
// //       message: "Employee Added Successfully ✅",
// //       userId,
// //       employeeId: userId, // same as FK
// //     });
// //   } catch (err) {
// //     console.log("❌ ERROR:", err);

// //     if (connection) await connection.rollback();

// //     res.status(500).json({
// //       error: err.sqlMessage || err.message,
// //       code: err.code,
// //     });
// //   } finally {
// //     if (connection) connection.release();
// //   }
// // };

// // GET ALL EMPLOYEES (with company + department + designation join)
// // export const getEmployees = (req, res) => {
// //   const { company_id, department_id, designation_id } = req.query;

// //   let sql = `
// //     SELECT
// //       e.id,
// //       CONCAT(e.first_name, ' ', e.last_name) AS employee,
// //       e.email,
// //       e.contact_no,
// //       c.company_name AS company,
// //       d.department_name,
// //       des.designation_name
// //     FROM employees e
// //     LEFT JOIN companies c ON e.company_id = c.id
// //     LEFT JOIN departments d ON e.department_id = d.id
// //     LEFT JOIN designations des ON e.designation_id = des.id
// //     WHERE e.is_active = 1
// //   `;

// //   const params = [];

// //   // 🔹 Filters
// //   if (company_id) {
// //     sql += " AND e.company_id = ?";
// //     params.push(company_id);
// //   }

// //   if (department_id) {
// //     sql += " AND e.department_id = ?";
// //     params.push(department_id);
// //   }

// //   if (designation_id) {
// //     sql += " AND e.designation_id = ?";
// //     params.push(designation_id);
// //   }

// //   sql += " ORDER BY e.id DESC";

// //   db.query(sql, params, (err, result) => {
// //     if (err) {
// //       console.error("Employee Fetch Error:", err);
// //       return res.status(500).json({
// //         success: false,
// //         message: "Failed to fetch employees",
// //       });
// //     }

// //     res.json({
// //       success: true,
// //       data: result,
// //     });
// //   });
// // };

// export const addEmployee = async (req, res) => {
//   let connection;

//   try {
//     connection = await db.promise().getConnection();

//     const {
//       first_name,
//       last_name,
//       staff_id,
//       email,
//       contact_no,
//       password,
//       date_of_birth,
//       gender,
//       department_id,
//       designation_id,
//       office_shift_id,
//       role_users_id,
//       joining_date,
//       state,
//       city,
//       zip_code,
//       country,
//       address,
//       attendance_type,
//       location_id,
//       username,
//     } = req.body;

//     // 🔥 COMPANY FROM JWT
//     const companyId = req.user.company_id;

//     console.log("📥 Data:", req.body);
//     console.log("🔐 Company ID from JWT:", companyId);

//     // ✅ VALIDATION
//     if (!first_name || !email || !password) {
//       return res.status(400).json({
//         message: "Required fields missing ❌",
//       });
//     }

//     const hashedPassword = await bcrypt.hash(password, 10);

//     // ✅ START TRANSACTION
//     await connection.beginTransaction();

//     // ================= USERS =================
//     const userSql = `
//       INSERT INTO users
//       (first_name, last_name, username, email, password, contact_no, role_users_id, is_active)
//       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
//     `;

//     const finalUsername = username || email;
//     const roleId = role_users_id ? Number(role_users_id) : 1;

//     const [userResult] = await connection.query(userSql, [
//       first_name,
//       last_name,
//       finalUsername,
//       email,
//       hashedPassword,
//       contact_no || null,
//       roleId,
//       1,
//     ]);

//     const userId = userResult.insertId;
//     console.log("✅ User ID:", userId);

//     // ================= EMPLOYEE =================
//     const empSql = `
//       INSERT INTO employees (
//         id,
//         first_name,
//         last_name,
//         staff_id,
//         email,
//         contact_no,
//         date_of_birth,
//         gender,
//         office_shift_id,
//         company_id,
//         department_id,
//         designation_id,
//         role_users_id,
//         joining_date,
//         state,
//         city,
//         zip_code,
//         country,
//         address,
//         attendance_type,
//         location_id,
//         is_active
//       )
//       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
//     `;

//     const shiftId = office_shift_id ? Number(office_shift_id) : null;
//     const deptId = department_id ? Number(department_id) : null;
//     const desigId = designation_id ? Number(designation_id) : null;

//     const joinDate = joining_date || new Date().toISOString().slice(0, 10);

//     const [empResult] = await connection.query(empSql, [
//       userId,
//       first_name,
//       last_name,
//       staff_id || null,
//       email,
//       contact_no || null,
//       date_of_birth || null,
//       gender || null,
//       shiftId,
//       companyId, // 🔥 FIXED HERE
//       deptId,
//       desigId,
//       roleId,
//       joinDate,
//       state || null,
//       city || null,
//       zip_code || null,
//       country || null,
//       address || null,
//       attendance_type || null,
//       location_id || null,
//       1,
//     ]);

//     console.log("✅ Employee ID:", empResult.insertId);

//     // ✅ COMMIT
//     await connection.commit();

//     res.json({
//       success: true,
//       message: "Employee Added Successfully ✅",
//       userId,
//       employeeId: userId,
//     });
//   } catch (err) {
//     console.log("❌ ERROR:", err);

//     if (connection) await connection.rollback();

//     res.status(500).json({
//       error: err.sqlMessage || err.message,
//       code: err.code,
//     });
//   } finally {
//     if (connection) connection.release();
//   }
// };

// export const getEmployees = (req, res) => {
//   const { company_id, department_id, designation_id } = req.query;

//   let sql = `
//     SELECT
//       e.id,
//       CONCAT(e.first_name, ' ', e.last_name) AS employee,
//       e.email,
//       e.contact_no,
//       c.company_name AS company,
//       d.department_name AS department,
//       des.designation_name AS designation,
//       r.name AS role
//     FROM employees e
//     LEFT JOIN companies c ON e.company_id = c.id
//     LEFT JOIN departments d ON e.department_id = d.id
//     LEFT JOIN designations des ON e.designation_id = des.id
//    LEFT JOIN roles r ON e.role_users_id = r.id

//   `;

//   const params = [];

//   if (company_id) {
//     sql += " AND e.company_id = ?";
//     params.push(company_id);
//   }

//   if (department_id) {
//     sql += " AND e.department_id = ?";
//     params.push(department_id);
//   }

//   if (designation_id) {
//     sql += " AND e.designation_id = ?";
//     params.push(designation_id);
//   }

//   sql += " ORDER BY e.id DESC";

//   db.query(sql, params, (err, result) => {
//     if (err) {
//       console.error("Employee Fetch Error:", err);
//       return res.status(500).json({
//         success: false,
//       });
//     }

//     res.json({
//       success: true,
//       data: result,
//     });
//   });
// };

// export const deleteEmployee = (req, res) => {
//   const { id } = req.params;

//   const sql = `UPDATE employees SET is_active = 0 WHERE id = ?`;

//   db.query(sql, [id], (err, result) => {
//     if (err) {
//       console.error("Delete Error:", err);
//       return res.status(500).json({
//         success: false,
//         message: "Delete failed",
//       });
//     }

//     res.json({
//       success: true,
//       message: "Employee deleted successfully",
//     });
//   });
// };

// export const deleteEmployees = (req, res) => {
//   const { ids } = req.body;

//   if (!ids || ids.length === 0) {
//     return res.status(400).json({
//       success: false,
//       message: "No IDs provided",
//     });
//   }

//   const sql = `UPDATE employees SET is_active = 0 WHERE id IN (?)`;

//   db.query(sql, [ids], (err) => {
//     if (err) {
//       console.error("Bulk Delete Error:", err);
//       return res.status(500).json({
//         success: false,
//         message: "Delete failed",
//       });
//     }

//     res.json({
//       success: true,
//       message: "Employees deleted successfully",
//     });
//   });
// };

// // export const getEmployeeById = (req, res) => {
// //   const { id } = req.params;

// //   const sql = `
// //     SELECT
// //       e.*,
// //       c.company_name AS company,
// //       d.department_name AS department,
// //       des.designation_name AS designation
// //     FROM employees e
// //     LEFT JOIN companies c ON e.company_id = c.id
// //     LEFT JOIN departments d ON e.department_id = d.id
// //     LEFT JOIN designations des ON e.designation_id = des.id
// //     WHERE e.id = ? AND e.is_active = 1
// //   `;

// //   db.query(sql, [id], (err, result) => {
// //     if (err) {
// //       console.error("Fetch By ID Error:", err);
// //       return res.status(500).json({
// //         success: false,
// //         message: "Failed to fetch employee",
// //       });
// //     }

// //     if (result.length === 0) {
// //       return res.status(404).json({
// //         success: false,
// //         message: "Employee not found",
// //       });
// //     }

// //     res.json({
// //       success: true,
// //       data: result[0],
// //     });
// //   });
// // };

// export const getEmployeeById = (req, res) => {
//   const { id } = req.params;

//   const sql = `
//     SELECT
//       e.*,
//       u.username,  -- 🔥 ADD THIS
//       c.company_name AS company,
//       d.department_name AS department,
//       des.designation_name AS designation,
//       r.name AS role
//     FROM employees e
//     LEFT JOIN users u ON e.id = u.id   -- 🔥 IMPORTANT JOIN
//     LEFT JOIN companies c ON e.company_id = c.id
//     LEFT JOIN departments d ON e.department_id = d.id
//     LEFT JOIN designations des ON e.designation_id = des.id
//     LEFT JOIN roles r ON e.role_users_id = r.id
//     WHERE e.id = ? AND e.is_active = 1
//   `;

//   db.query(sql, [id], (err, result) => {
//     if (err) {
//       console.error("Fetch By ID Error:", err);
//       return res.status(500).json({
//         success: false,
//         message: "Failed to fetch employee",
//       });
//     }

//     console.log("Fetch By ID Result:", result);

//     if (result.length === 0) {
//       return res.status(404).json({
//         success: false,
//         message: "Employee not found",
//       });
//     }

//     res.json({
//       success: true,
//       data: result[0],
//     });
//   });
// };

// export const updateEmployee = (req, res) => {
//   const { id } = req.params;

//   const {
//     first_name,
//     last_name,
//     staff_id,
//     username,
//     email,
//     contact_no,
//     address,
//     city,
//     state,
//     zip_code,
//     country,
//     date_of_birth,
//     gender,
//     marital_status,
//     company_id,
//     department_id,
//     designation_id,
//     role_users_id,
//     is_active,
//     office_shift_id,
//     joining_date,
//     exit_date,
//     attendance_type,
//     location_id,
//   } = req.body;

//   const sql = `
// UPDATE employees SET
//   first_name = ?,
//   last_name = ?,
//   staff_id = ?,
//   email = ?,
//   contact_no = ?,
//   address = ?,
//   city = ?,
//   state = ?,
//   zip_code = ?,
//   country = ?,
//   date_of_birth = ?,
//   gender = ?,
//   marital_status = ?,
//   company_id = ?,
//   department_id = ?,
//   designation_id = ?,
//   role_users_id = ?,
//   is_active = ?,
//   office_shift_id = ?,
//   joining_date = ?,
//   exit_date = ?,
//   attendance_type = ?,
//   location_id = ?
// WHERE id = ?
// `;

//   const values = [
//     first_name || null,
//     last_name || null,
//     staff_id || null,
//     email || null,
//     contact_no || null,
//     address || null,
//     city || null,
//     state || null,
//     zip_code || null,
//     country || null,
//     date_of_birth || null,
//     gender || null,
//     marital_status || null,
//     company_id || null,
//     department_id || null,
//     designation_id || null,
//     role_users_id || null,
//     is_active !== undefined ? is_active : null,
//     office_shift_id || null,
//     joining_date || null,
//     exit_date || null,
//     attendance_type || null,
//     location_id || null,
//     id,
//   ];

//   db.query(sql, values, (err, result) => {
//     if (err) {
//       console.error("Update Error:", err);
//       return res.status(500).json({
//         success: false,
//         message: "Failed to update employee",
//       });
//     }

//     // 🔥 username bhi users table me update kar
//     if (username) {
//       const userSql = `UPDATE users SET username = ? WHERE id = ?`;
//       db.query(userSql, [username, id], (uErr) => {
//         if (uErr) {
//           console.error("User update error:", uErr);
//         }
//       });
//     }

//     res.json({
//       success: true,
//       message: "Employee updated successfully",
//     });
//   });
// };

// export const updateEmployeeStatus = (req, res) => {
//   const { id } = req.params;
//   const { is_active } = req.body;

//   // 🔥 validation
//   if (is_active !== 0 && is_active !== 1) {
//     return res.status(400).json({
//       success: false,
//       message: "Invalid status value",
//     });
//   }

//   const sql = "UPDATE employees SET is_active = ? WHERE id = ?";

//   db.query(sql, [is_active, id], (err, result) => {
//     if (err) {
//       console.error("Status Update Error:", err);
//       return res.status(500).json({
//         success: false,
//         message: "Failed to update status",
//       });
//     }

//     res.json({
//       success: true,
//       message: "Status updated successfully",
//     });
//   });
// };

// export const getAllEmployeesDropdown = (req, res) => {
//   const sql = `
//     SELECT
//       id,
//       CONCAT(first_name, ' ', last_name) AS employee
//     FROM employees
//     WHERE is_active = 1
//     ORDER BY first_name ASC
//   `;

//   db.query(sql, (err, result) => {
//     if (err) {
//       console.error("Employee Dropdown Error:", err);
//       return res.status(500).json({ success: false });
//     }

//     res.json({
//       success: true,
//       data: result,
//     });
//   });
// };

// // ✅ ADD ATTENDANCE
// export const addAttendance = (req, res) => {
//   const data = req.body;

//   const sql = `
//     INSERT INTO attendances (
//       employee_id,
//       attendance_date,
//       clock_in,
//       clock_in_ip,
//       clock_out,
//       clock_out_ip,
//       clock_in_out,
//       time_late,
//       early_leaving,
//       overtime,
//       total_work,
//       total_rest,
//       attendance_status,
//       latitude,
//       longitude,
//       out_lat,
//       out_log,
//       location_in,
//       location_out,
//       day_value
//     )
//     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
//   `;

//   const values = [
//     data.employee_id,
//     data.attendance_date,
//     data.clock_in,
//     data.clock_in_ip,
//     data.clock_out,
//     data.clock_out_ip,
//     data.clock_in_out,
//     data.time_late,
//     data.early_leaving,
//     data.overtime,
//     data.total_work,
//     data.total_rest,
//     data.attendance_status,
//     data.latitude,
//     data.longitude,
//     data.out_lat,
//     data.out_log,
//     data.location_in,
//     data.location_out,
//     data.day_value,
//   ];

//   db.query(sql, values, (err) => {
//     if (err) {
//       console.error("Add Attendance Error:", err);
//       return res.status(500).json({ success: false });
//     }

//     res.json({ success: true, message: "Attendance Saved ✅" });
//   });
// };

// // ✅ GET ATTENDANCE
// export const getAttendance = (req, res) => {
//   const page = parseInt(req.query.page) || 1;
//   const limit = parseInt(req.query.limit) || 10;
//   const offset = (page - 1) * limit;

//   const sql = `
//     SELECT
//       a.*,
//       CONCAT(e.first_name, ' ', e.last_name) AS employee_name
//     FROM attendances a
//     LEFT JOIN employees e ON a.employee_id = e.id
//     ORDER BY a.id DESC
//     LIMIT ? OFFSET ?
//   `;

//   db.query(sql, [limit, offset], (err, result) => {
//     if (err) return res.status(500).json({ success: false });

//     db.query(
//       `SELECT COUNT(*) as total FROM attendances`,
//       (err2, countResult) => {
//         res.json({
//           success: true,
//           data: result,
//           total: countResult[0].total,
//           page,
//           limit,
//         });
//       },
//     );
//   });
// };

// // 🔥 GET ALL GEO LOCATIONS
// export const getAllGeoLocations = (req, res) => {
//   db.query(
//     "SELECT id, name, latitude, longitude, radius FROM geo_locations ORDER BY name ASC",
//     (err, rows) => {
//       if (err) {
//         console.error("Geo Location Error:", err);
//         return res.status(500).json({ success: false });
//       }

//       const formatted = rows.map((loc) => ({
//         value: loc.id,
//         label: loc.name,
//         latitude: loc.latitude,
//         longitude: loc.longitude,
//         radius: loc.radius,
//       }));

//       res.json({
//         success: true,
//         data: formatted,
//       });
//     },
//   );
// };

// // GET OFFICE SHIFTS (company wise)
// export const getOfficeShiftsbyName = (req, res) => {
//   const { company_id } = req.query;

//   let sql = `
//     SELECT id, shift_name, default_shift, company_id
//     FROM office_shifts
//     WHERE 1=1
//   `;

//   const params = [];

//   // 🔹 filter by company
//   if (company_id) {
//     sql += " AND company_id = ?";
//     params.push(company_id);
//   }

//   sql += " ORDER BY shift_name ASC";

//   db.query(sql, params, (err, result) => {
//     if (err) {
//       console.error("Office Shift Fetch Error:", err);
//       return res.status(500).json({
//         success: false,
//         message: "Failed to fetch office shifts",
//       });
//     }

//     res.json({
//       success: true,
//       data: result,
//     });
//   });
// };

import db from "../config/db.js";
// import bcrypt from "bcrypt";
import bcrypt from "bcryptjs";

// export const getCompanies = (req, res) => {
//   const sql = `
//     SELECT id, company_name
//     FROM companies
//     WHERE is_active = 1
//     ORDER BY company_name ASC
//   `;

//   db.query(sql, (err, result) => {
//     if (err) {
//       console.error("Company Fetch Error:", err);
//       return res.status(500).json({
//         success: false,
//         message: "Failed to fetch companies",
//       });
//     }

//     res.json({
//       success: true,
//       data: result,
//     });
//   });
// };

// GET ALL DEPARTMENTS

export const getCompanies = (req, res) => {
  const sql = `
    SELECT id, company_name 
    FROM companies 
    WHERE is_active = 1 
    ORDER BY company_name ASC
  `;

  db.query(sql, (err, result) => {
    if (err) {
      console.error("Company Fetch Error:", err);
      return res.status(500).json({
        success: false,
        message: "Failed to fetch companies",
      });
    }

    res.json({
      success: true,
      data: result,
    });
  });
};

export const getDepartments = (req, res) => {
  const { company_id } = req.query; // optional filter

  let sql = `
    SELECT id, department_name, company_id 
    FROM departments 
    WHERE (is_active = 1 OR is_active IS NULL)
  `;

  const params = [];

  // 👉 agar company select kare toh filter ho
  if (company_id) {
    sql += " AND company_id = ?";
    params.push(company_id);
  }

  sql += " ORDER BY department_name ASC";

  db.query(sql, params, (err, result) => {
    if (err) {
      console.error("Department Fetch Error:", err);
      return res.status(500).json({
        success: false,
        message: "Failed to fetch departments",
      });
    }

    res.json({
      success: true,
      data: result,
    });
  });
};

// GET ALL DESIGNATIONS (company + department filter)
export const getDesignations = (req, res) => {
  const { company_id, department_id } = req.query;

  let sql = `
    SELECT id, designation_name, company_id, department_id
    FROM designations
    WHERE (is_active = 1 OR is_active IS NULL)
  `;

  const params = [];

  // 🔹 filter by company
  if (company_id) {
    sql += " AND company_id = ?";
    params.push(company_id);
  }

  // 🔹 filter by department
  if (department_id) {
    sql += " AND department_id = ?";
    params.push(department_id);
  }

  sql += " ORDER BY designation_name ASC";

  db.query(sql, params, (err, result) => {
    if (err) {
      console.error("Designation Fetch Error:", err);
      return res.status(500).json({
        success: false,
        message: "Failed to fetch designations",
      });
    }

    res.json({
      success: true,
      data: result,
    });
  });
};

// GET OFFICE SHIFTS (company wise)
export const getOfficeShifts = (req, res) => {
  const { company_id } = req.query;

  let sql = `
    SELECT id, shift_name, default_shift, company_id
    FROM office_shifts
    WHERE 1=1
  `;

  const params = [];

  // 🔹 filter by company
  if (company_id) {
    sql += " AND company_id = ?";
    params.push(company_id);
  }

  sql += " ORDER BY shift_name ASC";

  db.query(sql, params, (err, result) => {
    if (err) {
      console.error("Office Shift Fetch Error:", err);
      return res.status(500).json({
        success: false,
        message: "Failed to fetch office shifts",
      });
    }

    res.json({
      success: true,
      data: result,
    });
  });
};

// GET ALL ROLES
export const getRoles = (req, res) => {
  const sql = `
    SELECT id, name 
    FROM roles 
    WHERE is_active = 1 OR is_active IS NULL
    ORDER BY name ASC
  `;

  db.query(sql, (err, result) => {
    if (err) {
      console.error("Role Fetch Error:", err);
      return res.status(500).json({
        success: false,
        message: "Failed to fetch roles",
      });
    }

    res.json({
      success: true,
      data: result,
    });
  });
};

export const addEmployee = async (req, res) => {
  let connection;

  try {
    connection = await db.promise().getConnection();

    const {
      first_name,
      last_name,
      staff_id,
      email,
      contact_no,
      password,
      date_of_birth,
      gender,
      department_id,
      designation_id,
      office_shift_id,
      role_users_id,
      joining_date,
      state,
      city,
      zip_code,
      country,
      address,
      attendance_type,
      location_id,
      username,
    } = req.body;

    // 🔥 COMPANY FROM JWT
    const companyId = req.user.company_id;

    console.log("📥 Data:", req.body);
    console.log("🔐 Company ID from JWT:", companyId);

    // ✅ VALIDATION
    if (!first_name || !email || !password) {
      return res.status(400).json({
        message: "Required fields missing ❌",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    // ✅ START TRANSACTION
    await connection.beginTransaction();

    // ================= USERS =================
    const userSql = `
      INSERT INTO users 
      (first_name, last_name, username, email, password, contact_no, role_users_id, is_active)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const finalUsername = username || email;
    const roleId = role_users_id ? Number(role_users_id) : 1;

    const [userResult] = await connection.query(userSql, [
      first_name,
      last_name,
      finalUsername,
      email,
      hashedPassword,
      contact_no || null,
      roleId,
      1,
    ]);

    const userId = userResult.insertId;
    console.log("✅ User ID:", userId);

    // ================= EMPLOYEE =================
    const empSql = `
      INSERT INTO employees (
        id,
        first_name,
        last_name,
        staff_id,
        email,
        contact_no,
        date_of_birth,
        gender,
        office_shift_id,
        company_id,
        department_id,
        designation_id,
        role_users_id,
        joining_date,
        state,
        city,
        zip_code,
        country,
        address,
        attendance_type,
        location_id,
        is_active
      )
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
    `;

    const shiftId = office_shift_id ? Number(office_shift_id) : null;
    const deptId = department_id ? Number(department_id) : null;
    const desigId = designation_id ? Number(designation_id) : null;

    const joinDate = joining_date || new Date().toISOString().slice(0, 10);

    const [empResult] = await connection.query(empSql, [
      userId,
      first_name,
      last_name,
      staff_id || null,
      email,
      contact_no || null,
      date_of_birth || null,
      gender || null,
      shiftId,
      companyId, // 🔥 FIXED HERE
      deptId,
      desigId,
      roleId,
      joinDate,
      state || null,
      city || null,
      zip_code || null,
      country || null,
      address || null,
      attendance_type || null,
      location_id || null,
      1,
    ]);

    console.log("✅ Employee ID:", empResult.insertId);

    // ✅ COMMIT
    await connection.commit();

    res.json({
      success: true,
      message: "Employee Added Successfully ✅",
      userId,
      employeeId: userId,
    });
  } catch (err) {
    console.log("❌ ERROR:", err);

    if (connection) await connection.rollback();

    res.status(500).json({
      error: err.sqlMessage || err.message,
      code: err.code,
    });
  } finally {
    if (connection) connection.release();
  }
};

export const getEmployees = (req, res) => {
  const { company_id, department_id, designation_id } = req.query;

  let sql = `
    SELECT 
      e.id,
      CONCAT(e.first_name, ' ', e.last_name) AS employee,
      e.email,
      e.contact_no,
      c.company_name AS company,
      d.department_name AS department,
      des.designation_name AS designation,
      r.name AS role,
      e.is_active,
      os.shift_name AS shift
    FROM employees e
    LEFT JOIN companies c ON e.company_id = c.id
    LEFT JOIN departments d ON e.department_id = d.id
    LEFT JOIN designations des ON e.designation_id = des.id
    LEFT JOIN roles r ON e.role_users_id = r.id
    LEFT JOIN office_shifts os ON e.office_shift_id = os.id
  `;

  const params = [];

  if (company_id) {
    sql += " AND e.company_id = ?";
    params.push(company_id);
  }

  if (department_id) {
    sql += " AND e.department_id = ?";
    params.push(department_id);
  }

  if (designation_id) {
    sql += " AND e.designation_id = ?";
    params.push(designation_id);
  }

  sql += " ORDER BY e.id DESC";

  db.query(sql, params, (err, result) => {
    if (err) {
      console.error("Employee Fetch Error:", err);
      return res.status(500).json({
        success: false,
      });
    }
    console.log("Employee Fetch Result:", result);
    res.json({
      success: true,
      data: result,
    });
  });
};

export const deleteEmployee = (req, res) => {
  const { id } = req.params;

  const sql = `UPDATE employees SET is_active = 0 WHERE id = ?`;

  db.query(sql, [id], (err, result) => {
    if (err) {
      console.error("Delete Error:", err);
      return res.status(500).json({
        success: false,
        message: "Delete failed",
      });
    }

    res.json({
      success: true,
      message: "Employee deleted successfully",
    });
  });
};

export const deleteEmployees = (req, res) => {
  const { ids } = req.body;

  if (!ids || ids.length === 0) {
    return res.status(400).json({
      success: false,
      message: "No IDs provided",
    });
  }

  const sql = `UPDATE employees SET is_active = 0 WHERE id IN (?)`;

  db.query(sql, [ids], (err) => {
    if (err) {
      console.error("Bulk Delete Error:", err);
      return res.status(500).json({
        success: false,
        message: "Delete failed",
      });
    }

    res.json({
      success: true,
      message: "Employees deleted successfully",
    });
  });
};

export const getEmployeeById = (req, res) => {
  const { id } = req.params;

  const sql = `
    SELECT 
      e.*,
      u.username,
      c.company_name AS company,
      d.department_name AS department,
      des.designation_name AS designation,
      r.name AS role
    FROM employees e
    LEFT JOIN users u ON e.id = u.id   -- adjust foreign key column name
    LEFT JOIN companies c ON e.company_id = c.id
    LEFT JOIN departments d ON e.department_id = d.id
    LEFT JOIN designations des ON e.designation_id = des.id
    LEFT JOIN roles r ON e.role_users_id = r.id
    WHERE e.id = ?   -- ✅ No is_active filter
  `;

  db.query(sql, [id], (err, result) => {
    if (err) {
      console.error("Fetch By ID Error:", err);
      return res
        .status(500)
        .json({ success: false, message: "Failed to fetch employee" });
    }
    if (result.length === 0) {
      return res
        .status(404)
        .json({ success: false, message: "Employee not found" });
    }
    res.json({ success: true, data: result[0] });
  });
};

export const getEmployeeSalaryAssignment = async (req, res) => {
  try {
    const { id } = req.params;

    const sql = `
      SELECT
        esp.employee_id,
        esp.policy_id,
        esp.monthly_gross,
        esp.effective_from,
        esp.is_active,
        sp.title AS policy_title
      FROM employee_salary_policies esp
      LEFT JOIN salary_policies sp ON sp.id = esp.policy_id
      WHERE esp.employee_id = ? AND esp.is_active = 1
      LIMIT 1
    `;

    const [rows] = await db.promise().query(sql, [id]);

    if (!rows.length) {
      return res.json({ success: true, has_salary: false, data: null });
    }

    return res.json({
      success: true,
      has_salary: true,
      data: rows[0],
    });
  } catch (err) {
    console.error("Get Employee Salary Error:", err);
    return res.status(500).json({ success: false, message: "Failed to fetch employee salary" });
  }
};

export const updateEmployeeSalary = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      salary_policy_id,
      policy_id,
      monthly_gross,
      gross_salary,
      total_gross,
      basic_salary,
    } = req.body;

    const resolvedGross = Number(monthly_gross ?? gross_salary ?? total_gross ?? basic_salary ?? 0);
    const resolvedPolicyId = salary_policy_id || policy_id || null;

    if (!resolvedPolicyId) {
      return res.status(400).json({
        success: false,
        message: "Salary policy is required",
      });
    }

    if (!resolvedGross || resolvedGross <= 0) {
      return res.status(400).json({
        success: false,
        message: "Monthly gross salary is required",
      });
    }

    const sql = `
      INSERT INTO employee_salary_policies (
        employee_id,
        policy_id,
        monthly_gross,
        effective_from,
        is_active,
        created_at,
        updated_at
      ) VALUES (?, ?, ?, CURDATE(), 1, NOW(), NOW())
      ON DUPLICATE KEY UPDATE
        policy_id = VALUES(policy_id),
        monthly_gross = VALUES(monthly_gross),
        effective_from = VALUES(effective_from),
        is_active = 1,
        updated_at = NOW()
    `;

    const [result] = await db.promise().query(sql, [id, resolvedPolicyId, resolvedGross]);

    return res.json({
      success: true,
      message: "Employee salary updated successfully",
      data: {
        employee_id: Number(id),
        salary_policy_id: Number(resolvedPolicyId),
        monthly_gross: resolvedGross,
      },
      result,
    });
  } catch (err) {
    console.error("Update Salary Error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to update employee salary",
      error: err.message,
    });
  }
};

// export const updateEmployee = (req, res) => {
//   const { id } = req.params;

//   const {
//     first_name,
//     last_name,
//     staff_id,
//     username,
//     email,
//     contact_no,
//     address,
//     city,
//     state,
//     zip_code,
//     country,
//     date_of_birth,
//     gender,
//     marital_status,
//     company_id,
//     department_id,
//     designation_id,
//     role_users_id,
//     is_active,
//     office_shift_id,
//     joining_date,
//     exit_date,
//     attendance_type,
//     location_id,
//   } = req.body;

//   const sql = `
// UPDATE employees SET
//   first_name = ?,
//   last_name = ?,
//   staff_id = ?,
//   email = ?,
//   contact_no = ?,
//   address = ?,
//   city = ?,
//   state = ?,
//   zip_code = ?,
//   country = ?,
//   date_of_birth = ?,
//   gender = ?,
//   marital_status = ?,
//   company_id = ?,
//   department_id = ?,
//   designation_id = ?,
//   role_users_id = ?,
//   is_active = ?,
//   office_shift_id = ?,
//   joining_date = ?,
//   exit_date = ?,
//   attendance_type = ?,
//   location_id = ?
// WHERE id = ?
// `;

//   const values = [
//     first_name || null,
//     last_name || null,
//     staff_id || null,
//     email || null,
//     contact_no || null,
//     address || null,
//     city || null,
//     state || null,
//     zip_code || null,
//     country || null,
//     date_of_birth || null,
//     gender || null,
//     marital_status || null,
//     company_id || null,
//     department_id || null,
//     designation_id || null,
//     role_users_id || null,
//     is_active !== undefined ? is_active : null,
//     office_shift_id || null,
//     joining_date || null,
//     exit_date || null,
//     attendance_type || null,
//     location_id || null,
//     id,
//   ];

//   db.query(sql, values, (err, result) => {
//     if (err) {
//       console.error("Update Error:", err);
//       return res.status(500).json({
//         success: false,
//         message: "Failed to update employee",
//       });
//     }

//     // ✅ Sync all matching fields to users table
//     const userSql = `
//       UPDATE users SET
//         first_name = ?,
//         last_name = ?,
//         username = ?,
//         email = ?,
//         contact_no = ?,
//         role_users_id = ?,
//         is_active = ?,
//         updated_at = NOW()
//       WHERE id = ?
//     `;

//     const userValues = [
//       first_name || null,
//       last_name || null,
//       username || null,
//       email || null,
//       contact_no || null,
//       role_users_id || null,
//       is_active !== undefined ? is_active : null,
//       id,
//     ];

//     db.query(userSql, userValues, (uErr) => {
//       if (uErr) {
//         console.error("User update error:", uErr);
//         // Still return success since employee was updated
//         return res.json({
//           success: true,
//           message: "Employee updated, but user sync failed",
//         });
//       }

//       res.json({
//         success: true,
//         message: "Employee updated successfully",
//       });
//     });
//   });
// };

export const updateEmployee2 = (req, res) => {
  const { id } = req.params;

  const {
    first_name,
    last_name,
    staff_id,
    username,
    email,
    contact_no,
    address,
    city,
    state,
    zip_code,
    country,
    date_of_birth,
    gender,
    marital_status,
    company_id,
    department_id,
    designation_id,
    role_users_id,
    is_active,
    office_shift_id,
    joining_date,
    exit_date,
    attendance_type,
    location_id,

    // =========================================
    // SALARY STRUCTURE
    // =========================================

    day_pay_per_hour,
    day_pay_8hr,
    night_pay_8hr,
    night_pay_19days,
    bonus_pay_per_hour,
    is_night_bonus_applicable,
  } = req.body;

  const sql = `

UPDATE employees SET

  first_name = ?,
  last_name = ?,
  staff_id = ?,
  email = ?,
  contact_no = ?,
  address = ?,
  city = ?,
  state = ?,
  zip_code = ?,
  country = ?,
  date_of_birth = ?,
  gender = ?,
  marital_status = ?,
  company_id = ?,
  department_id = ?,
  designation_id = ?,
  role_users_id = ?,
  is_active = ?,
  office_shift_id = ?,
  joining_date = ?,
  exit_date = ?,
  attendance_type = ?,
  location_id = ?,

  day_pay_per_hour = ?,
  day_pay_8hr = ?,
  night_pay_8hr = ?,
  night_pay_19days = ?,
  bonus_pay_per_hour = ?,
  is_night_bonus_applicable = ?

WHERE id = ?


`;

  const values = [
    first_name || null,
    last_name || null,
    staff_id || null,
    email || null,
    contact_no || null,
    address || null,
    city || null,
    state || null,
    zip_code || null,
    country || null,
    date_of_birth || null,
    gender || null,
    marital_status || null,
    company_id || null,
    department_id || null,
    designation_id || null,
    role_users_id || null,
    is_active !== undefined ? is_active : null,

    office_shift_id || null,
    joining_date || null,
    exit_date || null,
    attendance_type || null,
    location_id || null,

    // =========================================
    // SALARY VALUES
    // =========================================

    day_pay_per_hour || 0,
    day_pay_8hr || 0,
    night_pay_8hr || 0,
    night_pay_19days || 0,
    bonus_pay_per_hour || 0,

    is_night_bonus_applicable ? 1 : 0,

    id,
  ];

  db.query(sql, values, (err, result) => {
    if (err) {
      console.error("Update Error:", err);

      return res.status(500).json({
        success: false,

        message: "Failed to update employee",
      });
    }

    // =========================================
    // USER TABLE SYNC
    // =========================================

    const userSql = `

    UPDATE users SET

      first_name = ?,
      last_name = ?,
      username = ?,
      email = ?,
      contact_no = ?,
      role_users_id = ?,
      is_active = ?,
      updated_at = NOW()

    WHERE id = ?

  `;

    const userValues = [
      first_name || null,
      last_name || null,
      username || null,
      email || null,
      contact_no || null,
      role_users_id || null,

      is_active !== undefined ? is_active : null,

      id,
    ];

    db.query(userSql, userValues, (uErr) => {
      if (uErr) {
        console.error("User update error:", uErr);

        return res.json({
          success: true,

          message: "Employee updated, but user sync failed",
        });
      }

      return res.json({
        success: true,

        message: "Employee updated successfully",
      });
    });
  });
};


export const updateEmployee = (req, res) => {
  const { id } = req.params;

  const {
    first_name,
    last_name,
    staff_id,
    username,
    email,
    contact_no,
    address,
    city,
    state,
    zip_code,
    country,
    date_of_birth,
    gender,
    marital_status,
    company_id,
    department_id,
    designation_id,
    role_users_id,
    is_active,
    office_shift_id,
    joining_date,
    exit_date,
    attendance_type,
    location_id,

    // =========================================
    // SALARY STRUCTURE
    // =========================================

    day_pay_per_hour,
    day_pay_8hr,
    night_pay_8hr,
    night_pay_19days,
    bonus_pay_per_hour,
    is_night_bonus_applicable,

    // =========================================
    // CASUAL LEAVE
    // =========================================

    casual_leave_total,
    casual_leave_used,
    casual_leave_balance,
    casual_leave_valid_from,
    casual_leave_valid_to,

  } = req.body;

  // =========================================
  // CASUAL LEAVE VALIDATION
  // =========================================

  if (
    casual_leave_valid_from &&
    casual_leave_valid_to
  ) {

    const fromDate = new Date(
      casual_leave_valid_from
    );

    const toDate = new Date(
      casual_leave_valid_to
    );

    if (toDate < fromDate) {

      return res.status(400).json({
        success: false,

        message:
          "Casual leave validity end date must be after start date",
      });
    }
  }

  const sql = `

UPDATE employees SET

  first_name = ?,
  last_name = ?,
  staff_id = ?,
  email = ?,
  contact_no = ?,
  address = ?,
  city = ?,
  state = ?,
  zip_code = ?,
  country = ?,
  date_of_birth = ?,
  gender = ?,
  marital_status = ?,
  company_id = ?,
  department_id = ?,
  designation_id = ?,
  role_users_id = ?,
  is_active = ?,
  office_shift_id = ?,
  joining_date = ?,
  exit_date = ?,
  attendance_type = ?,
  location_id = ?,

  day_pay_per_hour = ?,
  day_pay_8hr = ?,
  night_pay_8hr = ?,
  night_pay_19days = ?,
  bonus_pay_per_hour = ?,
  is_night_bonus_applicable = ?,

  casual_leave_total = ?,
  casual_leave_used = ?,
  casual_leave_balance = ?,
  casual_leave_valid_from = ?,
  casual_leave_valid_to = ?

WHERE id = ?

`;

  const values = [

    first_name || null,
    last_name || null,
    staff_id || null,
    email || null,
    contact_no || null,
    address || null,
    city || null,
    state || null,
    zip_code || null,
    country || null,
    date_of_birth || null,
    gender || null,
    marital_status || null,
    company_id || null,
    department_id || null,
    designation_id || null,
    role_users_id || null,

    is_active !== undefined
      ? is_active
      : null,

    office_shift_id || null,
    joining_date || null,
    exit_date || null,
    attendance_type || null,
    location_id || null,

    // =========================================
    // SALARY VALUES
    // =========================================

    day_pay_per_hour || 0,

    day_pay_8hr || 0,

    night_pay_8hr || 0,

    night_pay_19days || 0,

    bonus_pay_per_hour || 0,

    is_night_bonus_applicable
      ? 1
      : 0,

    // =========================================
    // CASUAL LEAVE
    // =========================================

    casual_leave_total || 0,

    casual_leave_used || 0,

    casual_leave_balance ||
      (
        parseInt(casual_leave_total || 0) -
        parseInt(casual_leave_used || 0)
      ),

    casual_leave_valid_from || null,

    casual_leave_valid_to || null,

    id,
  ];

  db.query(sql, values, (err, result) => {

    if (err) {

      console.error(
        "Update Error:",
        err
      );

      return res.status(500).json({
        success: false,

        message:
          "Failed to update employee",
      });
    }

    // =========================================
    // USER TABLE SYNC
    // =========================================

    const userSql = `

      UPDATE users SET

        first_name = ?,
        last_name = ?,
        username = ?,
        email = ?,
        contact_no = ?,
        role_users_id = ?,
        is_active = ?,
        updated_at = NOW()

      WHERE id = ?

    `;

    const userValues = [

      first_name || null,

      last_name || null,

      username || null,

      email || null,

      contact_no || null,

      role_users_id || null,

      is_active !== undefined
        ? is_active
        : null,

      id,
    ];

    db.query(userSql, userValues, (uErr) => {

      if (uErr) {

        console.error(
          "User update error:",
          uErr
        );

        return res.json({
          success: true,

          message:
            "Employee updated, but user sync failed",
        });
      }

      return res.json({
        success: true,

        message:
          "Employee updated successfully",
      });
    });
  });
};

export const updateEmployeeStatus = (req, res) => {
  const { id } = req.params;
  const { is_active } = req.body;
  const parsedStatus = Number(is_active); // ✅ parse like updateUserStatus does

  if (parsedStatus !== 0 && parsedStatus !== 1) {
    return res.status(400).json({
      success: false,
      message: "Invalid status value",
    });
  }

  const employeeSql = "UPDATE employees SET is_active = ? WHERE id = ?";

  db.query(employeeSql, [parsedStatus, id], (err, result) => {
    if (err) {
      console.error("Employee Status Update Error:", err);
      return res.status(500).json({
        success: false,
        message: "Failed to update employee status",
      });
    }

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: "Employee not found",
      });
    }

    // ✅ Sync is_active to users table
    const userSql = "UPDATE users SET is_active = ? WHERE id = ?";

    db.query(userSql, [parsedStatus, id], (uErr) => {
      if (uErr) {
        console.error("User status sync error:", uErr);
        return res.status(500).json({
          success: false,
          message: "Employee status updated but failed to sync user status",
        });
      }

      res.json({
        success: true,
        message: `Status updated to ${parsedStatus}`,
      });
    });
  });
};

export const getAllEmployeesDropdown = (req, res) => {
  const sql = `
    SELECT 
      id,
      CONCAT(first_name, ' ', last_name) AS employee
    FROM employees
    WHERE is_active = 1
    ORDER BY first_name ASC
  `;

  db.query(sql, (err, result) => {
    if (err) {
      console.error("Employee Dropdown Error:", err);
      return res.status(500).json({ success: false });
    }

    res.json({
      success: true,
      data: result,
    });
  });
};

// ✅ ADD ATTENDANCE
export const addAttendance = (req, res) => {
  const data = req.body;

  const sql = `
    INSERT INTO attendances (
      employee_id,
      attendance_date,
      clock_in,
      clock_in_ip,
      clock_out,
      clock_out_ip,
      clock_in_out,
      time_late,
      early_leaving,
      overtime,
      total_work,
      total_rest,
      attendance_status,
      latitude,
      longitude,
      out_lat,
      out_log,
      location_in,
      location_out,
      day_value
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

  const values = [
    data.employee_id,
    data.attendance_date,
    data.clock_in,
    data.clock_in_ip,
    data.clock_out,
    data.clock_out_ip,
    data.clock_in_out,
    data.time_late,
    data.early_leaving,
    data.overtime,
    data.total_work,
    data.total_rest,
    data.attendance_status,
    data.latitude,
    data.longitude,
    data.out_lat,
    data.out_log,
    data.location_in,
    data.location_out,
    data.day_value,
  ];

  db.query(sql, values, (err) => {
    if (err) {
      console.error("Add Attendance Error:", err);
      return res.status(500).json({ success: false });
    }

    res.json({ success: true, message: "Attendance Saved ✅" });
  });
};

// ✅ GET ATTENDANCE
export const getAttendance = (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const offset = (page - 1) * limit;

  const sql = `
    SELECT 
      a.*,
      CONCAT(e.first_name, ' ', e.last_name) AS employee_name
    FROM attendances a
    LEFT JOIN employees e ON a.employee_id = e.id
    ORDER BY a.id DESC
    LIMIT ? OFFSET ?
  `;

  db.query(sql, [limit, offset], (err, result) => {
    if (err) return res.status(500).json({ success: false });

    db.query(
      `SELECT COUNT(*) as total FROM attendances`,
      (err2, countResult) => {
        res.json({
          success: true,
          data: result,
          total: countResult[0].total,
          page,
          limit,
        });
      },
    );
  });
};

// 🔥 GET ALL GEO LOCATIONS
export const getAllGeoLocations = (req, res) => {
  db.query(
    "SELECT id, name, latitude, longitude, radius FROM geo_locations ORDER BY name ASC",
    (err, rows) => {
      if (err) {
        console.error("Geo Location Error:", err);
        return res.status(500).json({ success: false });
      }

      const formatted = rows.map((loc) => ({
        value: loc.id,
        label: loc.name,
        latitude: loc.latitude,
        longitude: loc.longitude,
        radius: loc.radius,
      }));

      res.json({
        success: true,
        data: formatted,
      });
    },
  );
};

// UPLOAD EMPLOYEE PHOTO
export const uploadEmployeePhoto = (req, res) => {
  try {
    const { employee_id } = req.body;

    // Validate employee_id
    if (!employee_id) {
      return res.status(400).json({
        success: false,
        message: "Employee ID is required",
      });
    }

    // Check if file was uploaded
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "No file uploaded",
      });
    }

    // Generate photo URL path
    const photoPath = `/uploads/employees/${req.file.filename}`;

    // Update employee photo in database
    const sql = "UPDATE employees SET photo = ? WHERE id = ?";

    db.query(sql, [photoPath, employee_id], (err, result) => {
      if (err) {
        console.error("Photo Upload Error:", err);
        return res.status(500).json({
          success: false,
          message: "Failed to update employee photo",
        });
      }

      if (result.affectedRows === 0) {
        return res.status(404).json({
          success: false,
          message: "Employee not found",
        });
      }

      // Also update profile photo in users table
      const userSql = "UPDATE users SET profile_photo = ? WHERE id = ?";

      db.query(
        userSql,
        [req.file.filename, employee_id],
        (userErr, userResult) => {
          if (userErr) {
            console.error("User Photo Upload Error:", userErr);
            return res.status(500).json({
              success: false,
              message: "Employee photo updated but failed to update user photo",
            });
          }

          if (userResult.affectedRows === 0) {
            return res.status(404).json({
              success: false,
              message: "User not found",
            });
          }

          res.status(200).json({
            success: true,
            message: "Photo uploaded successfully",
            data: {
              employee_id,
              photo: photoPath,
              filename: req.file.filename,
            },
          });
        },
      );
    });
  } catch (error) {
    console.error("Upload Error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to upload photo",
    });
  }
};

// export const getSalaryMonthlyReport =
// async (req, res) => {


// try {

//   const {
//     month,
//     year,
//   } = req.query;

//   if (!month || !year) {

//     return res.status(400).json({

//       success: false,

//       message:
//         "Month and Year required",

//     });
//   }

//   const [rows] =
//     await db.promise().query(
//       `
//         SELECT

//           e.staff_id as employee_id,

//           CONCAT(
//             e.first_name,
//             ' ',
//             e.last_name
//           ) as employee,

//           COUNT(
//             CASE
//               WHEN a.attendance_status = 'present'
//               THEN 1
//             END
//           ) as present,

//           COUNT(
//             CASE
//               WHEN a.attendance_status = 'absent'
//               THEN 1
//             END
//           ) as absent,

//           COUNT(
//             CASE
//               WHEN a.attendance_status = 'weekoff'
//               THEN 1
//             END
//           ) as weekoff,

//           TIME_FORMAT(
//             SEC_TO_TIME(
//               COALESCE(
//                 SUM(
//                   TIME_TO_SEC(
//                     a.actual_work
//                   )
//                 ),
//                 0
//               )
//             ),
//             '%H:%i:%s'
//           ) as total_work,

//           TIME_FORMAT(
//             SEC_TO_TIME(
//               COALESCE(
//                 SUM(
//                   TIME_TO_SEC(
//                     a.day_work
//                   )
//                 ),
//                 0
//               )
//             ),
//             '%H:%i:%s'
//           ) as total_day_work,

//           TIME_FORMAT(
//             SEC_TO_TIME(
//               COALESCE(
//                 SUM(
//                   TIME_TO_SEC(
//                     a.night_work
//                   )
//                 ),
//                 0
//               )
//             ),
//             '%H:%i:%s'
//           ) as total_night_work,

//           TIME_FORMAT(
//             SEC_TO_TIME(
//               COALESCE(
//                 SUM(
//                   TIME_TO_SEC(
//                     a.overtime
//                   )
//                 ),
//                 0
//               )
//             ),
//             '%H:%i:%s'
//           ) as total_bonus,

//           ROUND(
//             COALESCE(
//               SUM(
//                 a.day_amount
//               ),
//               0
//             ),
//             2
//           ) as total_day_amount,

//           ROUND(
//             COALESCE(
//               SUM(
//                 a.night_amount
//               ),
//               0
//             ),
//             2
//           ) as total_night_amount,

//           ROUND(
//             COALESCE(
//               SUM(
//                 a.bonus_amount
//               ),
//               0
//             ),
//             2
//           ) as total_bonus_amount,

//           ROUND(
//             COALESCE(
//               SUM(
//                 a.total_amount
//               ),
//               0
//             ),
//             2
//           ) as final_total

//         FROM employees e

//         LEFT JOIN attendances a
//           ON e.id = a.employee_id
//           AND MONTH(a.attendance_date) = ?
//           AND YEAR(a.attendance_date) = ?

//         GROUP BY e.id

//         ORDER BY e.first_name ASC
//       `,
//       [month, year],
//     );

//   return res.json({

//     success: true,

//     data: rows,

//   });

// } catch (err) {

//   console.error(
//     "Salary Report Error:",
//     err,
//   );

//   return res.status(500).json({

//     success: false,

//     message:
//       "Server Error",

//   });
// }


// };

export const getSalaryMonthlyReport =
async (req, res) => {

  try {

    const {
      month,
      year,
    } = req.query;

    if (!month || !year) {

      return res.status(400).json({

        success: false,

        message:
          "Month and Year required",

      });
    }

    const [rows] =
      await db.promise().query(
        `
          SELECT

            -- =========================
            -- EMPLOYEE
            -- =========================

           

            e.id as employee_id,

e.staff_id,

            CONCAT(
              e.first_name,
              ' ',
              e.last_name
            ) as employee,

            e.day_pay_per_hour,

            -- =========================
            -- CL DETAILS
            -- =========================

            COALESCE(
              e.current_month_cl_adjust,
              0
            ) as current_month_cl_adjust,

            COALESCE(
              e.casual_leave_used,
              0
            ) as casual_leave_used,

            COALESCE(
              e.casual_leave_balance,
              0
            ) as casual_leave_balance,

            -- =========================
            -- ATTENDANCE
            -- =========================

            COUNT(
              CASE
                WHEN a.attendance_status = 'present'
                THEN 1
              END
            ) as present,

            COUNT(
              CASE
                WHEN a.attendance_status = 'absent'
                THEN 1
              END
            ) as absent,

            COUNT(
              CASE
                WHEN a.attendance_status = 'weekoff'
                THEN 1
              END
            ) as weekoff,

            -- =========================
            -- TOTAL WORK
            -- =========================

            TIME_FORMAT(
              SEC_TO_TIME(
                COALESCE(
                  SUM(
                    TIME_TO_SEC(
                      a.actual_work
                    )
                  ),
                  0
                )
              ),
              '%H:%i:%s'
            ) as total_work,

            -- =========================
            -- DAY WORK
            -- =========================

            TIME_FORMAT(
              SEC_TO_TIME(
                COALESCE(
                  SUM(
                    TIME_TO_SEC(
                      a.day_work
                    )
                  ),
                  0
                )
              ),
              '%H:%i:%s'
            ) as total_day_work,

            -- =========================
            -- NIGHT WORK
            -- =========================

            TIME_FORMAT(
              SEC_TO_TIME(
                COALESCE(
                  SUM(
                    TIME_TO_SEC(
                      a.night_work
                    )
                  ),
                  0
                )
              ),
              '%H:%i:%s'
            ) as total_night_work,

            -- =========================
            -- BONUS WORK
            -- =========================

            TIME_FORMAT(
              SEC_TO_TIME(
                COALESCE(
                  SUM(
                    TIME_TO_SEC(
                      a.overtime
                    )
                  ),
                  0
                )
              ),
              '%H:%i:%s'
            ) as total_bonus,

            -- =========================
            -- DAY AMOUNT
            -- =========================

            ROUND(
              COALESCE(
                SUM(
                  a.day_amount
                ),
                0
              ),
              2
            ) as total_day_amount,

            -- =========================
            -- NIGHT AMOUNT
            -- =========================

            ROUND(
              COALESCE(
                SUM(
                  a.night_amount
                ),
                0
              ),
              2
            ) as total_night_amount,

            -- =========================
            -- BONUS AMOUNT
            -- =========================

            ROUND(
              COALESCE(
                SUM(
                  a.bonus_amount
                ),
                0
              ),
              2
            ) as total_bonus_amount,

            -- =========================
            -- CL SALARY
            -- =========================

            ROUND(
              (
                COALESCE(
                  e.current_month_cl_adjust,
                  0
                )

                *

                8

                *

                COALESCE(
                  e.day_pay_per_hour,
                  0
                )
              ),
              2
            ) as cl_salary,

            -- =========================
            -- FINAL TOTAL
            -- =========================

            ROUND(
              (

                COALESCE(
                  SUM(
                    a.total_amount
                  ),
                  0
                )

                +

                (
                  COALESCE(
                    e.current_month_cl_adjust,
                    0
                  )

                  *

                  8

                  *

                  COALESCE(
                    e.day_pay_per_hour,
                    0
                  )
                )

              ),
              2
            ) as final_total

          FROM employees e

          LEFT JOIN attendances a
            ON e.id = a.employee_id
            AND MONTH(a.attendance_date) = ?
            AND YEAR(a.attendance_date) = ?

          GROUP BY e.id

          ORDER BY e.first_name ASC
        `,
        [month, year],
      );

    return res.json({

      success: true,

      data: rows,

    });

  } catch (err) {

    console.error(
      "Salary Report Error:",
      err,
    );

    return res.status(500).json({

      success: false,

      message:
        "Server Error",

    });
  }
};

// =========================================
// SAVE CL ADJUST
// =========================================
export const saveCLAdjust = async (
  req,
  res
) => {

  try {

    const {
      employee_id,
      month,
      year,
      cl_adjust,
    } = req.body;

    // =====================================
    // VALIDATION
    // =====================================

    if (
      !employee_id ||
      !month ||
      !year
    ) {

      return res.status(400).json({
        success: false,

        message:
          "Employee, month and year required",
      });
    }

    const adjustedCL =
      parseFloat(cl_adjust || 0);

    if (adjustedCL < 0) {

      return res.status(400).json({
        success: false,

        message:
          "CL adjust cannot be negative",
      });
    }

    // =====================================
    // GET EMPLOYEE
    // =====================================

    const [empRows] =
      await db.promise().query(
        `
          SELECT

            id,

            casual_leave_used,

            casual_leave_balance,

            day_pay_per_hour

          FROM employees

          WHERE id = ?
        `,
        [employee_id]
      );

    if (!empRows.length) {

      return res.status(404).json({
        success: false,

        message:
          "Employee not found",
      });
    }

    const employee =
      empRows[0];

    // =====================================
    // EXISTING MONTH CL
    // =====================================

    const [existingRows] =
      await db.promise().query(
        `
          SELECT

            id,

            cl_adjust

          FROM employee_cl_adjustments

          WHERE employee_id = ?
          AND month = ?
          AND year = ?
        `,
        [
          employee_id,
          month,
          year,
        ]
      );

    // =====================================
    // PREVIOUS ADJUST
    // =====================================

    const previousAdjust =
      existingRows.length
        ? parseFloat(
            existingRows[0]
              .cl_adjust || 0
          )
        : 0;

    // =====================================
    // DIFFERENCE
    // =====================================

    const diff =
      adjustedCL - previousAdjust;

    // =====================================
    // AVAILABLE CL
    // =====================================

    const availableCL =
      parseFloat(
        employee
          .casual_leave_balance || 0
      );

    // =====================================
    // VALIDATION
    // =====================================

    if (diff > availableCL) {

      return res.status(400).json({
        success: false,

        message:
          `Only ${availableCL} CL available`,
      });
    }

    // =====================================
    // SAVE MONTH WISE CL
    // =====================================

    if (existingRows.length) {

      // ===================================
      // UPDATE
      // ===================================

      await db.promise().query(
        `
          UPDATE employee_cl_adjustments

          SET

            cl_adjust = ?

          WHERE employee_id = ?
          AND month = ?
          AND year = ?
        `,
        [
          adjustedCL,

          employee_id,

          month,

          year,
        ]
      );

    } else {

      // ===================================
      // INSERT
      // ===================================

      await db.promise().query(
        `
          INSERT INTO
          employee_cl_adjustments

          (
            employee_id,
            month,
            year,
            cl_adjust
          )

          VALUES (?, ?, ?, ?)
        `,
        [
          employee_id,

          month,

          year,

          adjustedCL,
        ]
      );
    }

    // =====================================
    // UPDATE EMPLOYEE LEAVE
    // =====================================

    // diff positive =>
    // leave use increase

    // diff negative =>
    // leave return back

    await db.promise().query(
      `
        UPDATE employees

        SET

          casual_leave_used =
            casual_leave_used + ?,

          casual_leave_balance =
            casual_leave_balance - ?

        WHERE id = ?
      `,
      [
        diff,

        diff,

        employee_id,
      ]
    );

    // =====================================
    // CL SALARY
    // =====================================

    // 1 CL = 8 HOURS

    const clSalary =
      (
        adjustedCL *

        8 *

        parseFloat(
          employee
            .day_pay_per_hour || 0
        )
      ).toFixed(2);

    return res.json({

      success: true,

      message:
        "CL adjustment saved successfully",

      data: {

        previous_adjust:
          previousAdjust,

        current_adjust:
          adjustedCL,

        difference:
          diff,

        casual_leave_used:
          parseFloat(
            employee
              .casual_leave_used || 0
          ) + diff,

        casual_leave_balance:
          parseFloat(
            employee
              .casual_leave_balance || 0
          ) - diff,

        cl_salary:
          clSalary,
      },
    });

  } catch (err) {

    console.error(
      "CL SAVE ERROR =>",
      err
    );

    return res.status(500).json({
      success: false,

      message:
        "Failed to save CL adjustment",
    });
  }
};