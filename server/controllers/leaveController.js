import db from "../config/db.js";

// ✅ GET EMPLOYEE LEAVES
export const getEmployeeLeaves = (req, res) => {
  const { id } = req.params;
  
  const query = `
    SELECT 
      l.id,
      l.leave_type_id,
      lt.leave_type,
      l.start_date,
      l.end_date,
      l.total_days,
      l.leave_reason,
      l.remarks,
      l.status,
      l.created_at
    FROM leaves l
    LEFT JOIN leave_types lt ON l.leave_type_id = lt.id
    WHERE l.employee_id = ?
    ORDER BY l.created_at DESC
  `;

  db.query(query, [id], (err, result) => {
    if (err) {
      console.error("Error fetching employee leaves:", err);
      return res.status(500).json({
        success: false,
        message: "Database error",
      });
    }

    res.status(200).json({
      success: true,
      data: result,
    });
  });
};

// ✅ GET REMAINING LEAVE BALANCE
export const getRemainingLeaves = (req, res) => {
  const { employeeId } = req.params;
  
  const query = `
    SELECT leave_type_detail 
    FROM employee_leave_type_details 
    WHERE employee_id = ?
  `;

  db.query(query, [employeeId], (err, result) => {
    if (err) {
      console.error("Error fetching leave balance:", err);
      return res.status(500).json({
        success: false,
        message: "Database error",
      });
    }

    if (result.length === 0) {
      return res.json({
        success: true,
        data: [],
        message: "No leave balance found",
      });
    }

    // Parse the serialized PHP-like data
    const leaveDetail = result[0].leave_type_detail;
    let parsedData = [];
    
    try {
      // Simple regex parser for PHP serialized format
      const regex = /i:\d+;a:4:\{s:13:"leave_type_id";i:(\d+);s:10:"leave_type";s:\d+:"([^"]+)";s:13:"allocated_day";i:(\d+);s:23:"remaining_allocated_day";i:(\d+);\}/g;
      let match;
      while ((match = regex.exec(leaveDetail)) !== null) {
        parsedData.push({
          leave_type_id: parseInt(match[1]),
          leave_type: match[2],
          allocated_day: parseInt(match[3]),
          remaining_allocated_day: parseInt(match[4])
        });
      }
    } catch (e) {
      console.error("Parse error:", e);
    }

    res.json({
      success: true,
      data: parsedData,
    });
  });
};

// ✅ GET ALL LEAVES
export const getAllLeaves = (req, res) => {
  const query = `
    SELECT 
      l.id,

      -- IDs (IMPORTANT FOR EDIT)
      l.leave_type_id AS leaveTypeId,
      l.department_id,
      l.employee_id,
      l.company_id,

      -- Display fields
      lt.leave_type AS leaveType,
      CONCAT(u.first_name, ' ', u.last_name) AS employee,
      d.department_name AS department,

      l.start_date,
      l.end_date,
      l.total_days,
      l.description,
      l.remarks,
      l.notification,
      l.status,

      l.created_at AS appliedDate

    FROM leaves l
    LEFT JOIN leave_types lt ON l.leave_type_id = lt.id
    LEFT JOIN employees u ON l.employee_id = u.id
    LEFT JOIN departments d ON l.department_id = d.id
    ORDER BY l.id DESC
  `;

  db.query(query, (err, result) => {
    if (err) {
      console.error("Error fetching leaves:", err);
      return res.status(500).json({
        success: false,
        message: "Database error",
      });
    }

    res.status(200).json({
      success: true,
      data: result,
    });
  });
};

// ✅ GET ALL EMPLOYEES
export const getAllEmployees = (req, res) => {
  const query = `
    SELECT id, CONCAT(first_name, ' ', last_name) AS name 
    FROM employees
    ORDER BY first_name ASC
  `;

  db.query(query, (err, result) => {
    if (err) {
      console.error("Error fetching employees:", err);
      return res.status(500).json({ success: false });
    }

    res.json({ success: true, data: result });
  });
};

// ✅ GET ALL DEPARTMENTS
export const getAllDepartments = (req, res) => {
  const query = "SELECT * FROM departments";

  db.query(query, (err, result) => {
    if (err) {
      console.error("Error fetching departments:", err);
      return res.status(500).json({
        success: false,
        message: "Database error",
      });
    }

    res.status(200).json({
      success: true,
      data: result,
    });
  });
};

// ✅ CREATE LEAVE
export const createLeave = (req, res) => {
  const {
    leaveType,
    company,
    department,
    employee,
    start_date,
    end_date,
    total_days,
    description,
    remarks,
    status,
    notification,
  } = req.body;

  const values = [
    Number(company),
    Number(leaveType),
    Number(department),
    Number(employee),
    start_date,
    end_date,
    Number(total_days),
    description || "",
    remarks || "",
    status || "pending",
    notification ? 1 : 0,
  ];

  const sql = `
    INSERT INTO leaves 
    (company_id, leave_type_id, department_id, employee_id, start_date, end_date, total_days, description, remarks, status, notification)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

  db.query(sql, values, (err, result) => {
    if (err) {
      console.error("Insert error 👉", err);
      return res.status(500).json({
        success: false,
        error: err.message,
      });
    }

    res.json({
      success: true,
      id: result.insertId,
    });
  });
};

// ✅ UPDATE LEAVE
export const updateLeave = (req, res) => {
  const { id } = req.params;

  const {
    leaveType,
    department,
    company,
    employee,
    start_date,
    end_date,
    total_days,
    description,
    remarks,
    status,
    notification,
  } = req.body;

  const selectSql = `SELECT * FROM leaves WHERE id = ? LIMIT 1`;

  db.query(selectSql, [id], (selectErr, rows) => {
    if (selectErr) {
      console.error("Fetch current leave error:", selectErr);
      return res.status(500).json({ success: false });
    }

    const current = rows?.[0];
    if (!current) {
      return res.status(404).json({ success: false, message: "Leave not found" });
    }

    const nextLeaveType = leaveType ?? current.leave_type_id;
    const nextDepartment = department ?? current.department_id;
    const nextCompany = company ?? current.company_id;
    const nextEmployee = employee ?? current.employee_id;
    const nextStartDate = start_date ?? current.start_date;
    const nextEndDate = end_date ?? current.end_date;
    const nextTotalDays = total_days ?? current.total_days;
    const nextDescription = description ?? current.description ?? "";
    const nextRemarks = remarks ?? current.remarks ?? "";
    const nextStatus = status ?? current.status ?? "pending";
    const nextNotification = notification !== undefined ? (notification ? 1 : 0) : current.notification ?? 0;

    const sql = `
      UPDATE leaves SET
        leave_type_id = ?,
        department_id = ?,
        company_id = ?,
        employee_id = ?,
        start_date = ?,
        end_date = ?,
        total_days = ?,
        description = ?,
        remarks = ?,
        status = ?,
        notification = ?
      WHERE id = ?
    `;

    const values = [
      nextLeaveType !== "" && nextLeaveType !== null && nextLeaveType !== undefined ? Number(nextLeaveType) : current.leave_type_id,
      nextDepartment !== "" && nextDepartment !== null && nextDepartment !== undefined ? Number(nextDepartment) : current.department_id,
      nextCompany !== "" && nextCompany !== null && nextCompany !== undefined ? Number(nextCompany) : current.company_id,
      nextEmployee !== "" && nextEmployee !== null && nextEmployee !== undefined ? Number(nextEmployee) : current.employee_id,
      nextStartDate,
      nextEndDate,
      nextTotalDays !== "" && nextTotalDays !== null && nextTotalDays !== undefined ? Number(nextTotalDays) : current.total_days,
      nextDescription,
      nextRemarks,
      nextStatus,
      nextNotification,
      id,
    ];

    db.query(sql, values, (err, result) => {
      if (err) {
        console.error("Update error:", err);
        return res.status(500).json({ success: false });
      }

      res.json({ success: true });
    });
  });
};

// ✅ DELETE SINGLE
export const deleteLeave = (req, res) => {
  const { id } = req.params;

  const sql = "DELETE FROM leaves WHERE id = ?";

  db.query(sql, [id], (err, result) => {
    if (err) {
      console.error("Delete error:", err);
      return res.status(500).json({ success: false });
    }

    res.json({
      success: true,
      message: "Leave deleted successfully",
    });
  });
};

// ✅ DELETE MULTIPLE
export const deleteMultipleLeaves = (req, res) => {
  const { ids } = req.body;

  if (!ids || ids.length === 0) {
    return res.status(400).json({ success: false });
  }

  const query = `DELETE FROM leaves WHERE id IN (?)`;

  db.query(query, [ids], (err, result) => {
    if (err) {
      console.error("Bulk delete error:", err);
      return res.status(500).json({ success: false });
    }

    res.json({
      success: true,
      message: "Leaves deleted successfully",
    });
  });
};
