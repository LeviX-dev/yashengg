import db from "../config/db.js";

// Helper: Execute query as promise
const executeQuery = (query, params = []) => {
  return new Promise((resolve, reject) => {
    db.execute(query, params, (err, results) => {
      if (err) {
        console.error("DB ERROR:", err);
        return reject(err);
      }
      resolve(results || []);
    });
  });
};

// =========================================
// GET EMPLOYEE LEAVE APPLICATIONS
// =========================================
export const getEmployeeLeaves = async (req, res) => {
  try {
    const { employee_id } = req.params;
    
    const sql = `
      SELECT l.*, lt.leave_type 
      FROM leaves l
      LEFT JOIN leave_types lt ON l.leave_type_id = lt.id
      WHERE l.employee_id = ?
      ORDER BY l.created_at DESC
    `;
    const results = await executeQuery(sql, [employee_id]);
    res.json({ success: true, data: results });
  } catch (err) {
    console.error("Get Employee Leaves Error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// =========================================
// APPLY FOR LEAVE
// =========================================
export const applyForLeave = async (req, res) => {
  try {
    const { employee_id, leave_type_id, start_date, end_date, total_days, leave_reason, company_id, department_id } = req.body;
    
    if (!employee_id || !leave_type_id || !start_date || !end_date || !total_days) {
      return res.status(400).json({ success: false, message: "Required fields missing" });
    }
    
    // Check remaining leave balance
    console.log("=== APPLY LEAVE DEBUG ===");
    console.log("Request body:", req.body);
    console.log("employee_id:", employee_id, "leave_type_id:", leave_type_id, "total_days:", total_days);
    
    const balanceCheck = await executeQuery(
      `SELECT leave_type_detail FROM employee_leave_type_details WHERE employee_id = ?`,
      [employee_id]
    );
    
    console.log("Balance check result:", balanceCheck);
    
    if (balanceCheck.length > 0) {
      const rawData = balanceCheck[0].leave_type_detail;
      console.log("Raw leave_type_detail:", rawData);
      
      const leaveDetails = deserializeLeaveDetails(rawData);
      console.log("Deserialized leaveDetails:", leaveDetails);
      console.log("Looking for leave_type_id:", parseInt(leave_type_id));
      
      const leaveType = leaveDetails.find(l => {
        const match = l.leave_type_id === parseInt(leave_type_id);
        console.log(`Comparing l.leave_type_id=${l.leave_type_id} with target=${parseInt(leave_type_id)} => ${match}`);
        return match;
      });
      
      console.log("Found leaveType:", leaveType);
      
      if (leaveType) {
        console.log(`Balance check: remaining=${leaveType.remaining_allocated_day}, requested=${total_days}`);
        console.log(`Condition: ${leaveType.remaining_allocated_day} < ${total_days} = ${leaveType.remaining_allocated_day < total_days}`);
        
        if (leaveType.remaining_allocated_day < total_days) {
          return res.status(400).json({ 
            success: false, 
            message: `Insufficient leave balance. Remaining: ${leaveType.remaining_allocated_day} days` 
          });
        }
      } else {
        console.log("Leave type not found in balance data!");
        console.log("Available leave_type_ids:", leaveDetails.map(l => l.leave_type_id));
      }
    } else {
      console.log("No balance record found for employee:", employee_id);
    }
    
    // Insert leave application
    const sql = `
      INSERT INTO leaves (employee_id, leave_type_id, company_id, department_id, start_date, end_date, total_days, leave_reason, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', NOW(), NOW())
    `;
    
    const result = await executeQuery(sql, [
      employee_id, leave_type_id, company_id || 0, department_id || 0, 
      start_date, end_date, total_days, leave_reason || ''
    ]);
    
    res.json({ success: true, message: "Leave application submitted", id: result.insertId });
  } catch (err) {
    console.error("Apply Leave Error:", err);
    console.error("Request body:", req.body);
    res.status(500).json({ 
      success: false, 
      message: "Server error",
      error: err.message 
    });
  }
};

// =========================================
// GET ALL PENDING LEAVES (for admin)
// =========================================
export const getPendingLeaves = async (req, res) => {
  try {
    const sql = `
      SELECT l.*, lt.leave_type, CONCAT(e.first_name, ' ', e.last_name) as employee_name, e.staff_id
      FROM leaves l
      LEFT JOIN leave_types lt ON l.leave_type_id = lt.id
      LEFT JOIN employees e ON l.employee_id = e.id
      WHERE l.status = 'pending'
      ORDER BY l.created_at DESC
    `;
    const results = await executeQuery(sql);
    res.json({ success: true, data: results });
  } catch (err) {
    console.error("Get Pending Leaves Error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// =========================================
// APPROVE/REJECT LEAVE
// =========================================
export const updateLeaveStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, remarks } = req.body;
    
    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ success: false, message: "Invalid status" });
    }
    
    // Get leave details first
    const leaveSql = `SELECT * FROM leaves WHERE id = ?`;
    const leaveResult = await executeQuery(leaveSql, [id]);
    
    if (leaveResult.length === 0) {
      return res.status(404).json({ success: false, message: "Leave not found" });
    }
    
    const leave = leaveResult[0];
    
    // Update leave status
    const updateSql = `UPDATE leaves SET status = ?, remarks = ?, updated_at = NOW() WHERE id = ?`;
    await executeQuery(updateSql, [status, remarks || '', id]);
    
    // If approved, update employee leave balance
    if (status === 'approved') {
      await deductLeaveBalance(leave.employee_id, leave.leave_type_id, leave.total_days);
      
      // Create attendance records for approved leave days (mark as 'leave' - which counts as present)
      await createLeaveAttendanceRecords(leave.employee_id, leave.start_date, leave.end_date, leave.total_days);
    }
    
    res.json({ success: true, message: `Leave ${status} successfully` });
  } catch (err) {
    console.error("Update Leave Status Error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// =========================================
// GET LEAVE CALENDAR FOR MONTH (approved leaves)
// =========================================
export const getLeaveCalendar = async (req, res) => {
  try {
    const { employee_id, month, year } = req.query;
    
    const sql = `
      SELECT start_date, end_date, total_days, status
      FROM leaves
      WHERE employee_id = ? AND status = 'approved'
        AND (
          (MONTH(start_date) = ? AND YEAR(start_date) = ?)
          OR (MONTH(end_date) = ? AND YEAR(end_date) = ?)
        )
    `;
    const results = await executeQuery(sql, [employee_id, month, year, month, year]);
    res.json({ success: true, data: results });
  } catch (err) {
    console.error("Get Leave Calendar Error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// Helper: Deduct leave balance
async function deductLeaveBalance(employee_id, leave_type_id, total_days) {
  try {
    const sql = `SELECT leave_type_detail FROM employee_leave_type_details WHERE employee_id = ?`;
    const results = await executeQuery(sql, [employee_id]);
    
    if (results.length === 0) return;
    
    const leaveDetails = deserializeLeaveDetails(results[0].leave_type_detail);
    const leaveTypeIndex = leaveDetails.findIndex(l => l.leave_type_id === parseInt(leave_type_id));
    
    if (leaveTypeIndex >= 0) {
      leaveDetails[leaveTypeIndex].remaining_allocated_day -= total_days;
      const serialized = serializeLeaveDetails(leaveDetails);
      
      await executeQuery(
        `UPDATE employee_leave_type_details SET leave_type_detail = ?, updated_at = NOW() WHERE employee_id = ?`,
        [serialized, employee_id]
      );
    }
  } catch (e) {
    console.error("Deduct Leave Balance Error:", e);
  }
}

// Helper: Create attendance records for approved leave (counts as present)
async function createLeaveAttendanceRecords(employee_id, start_date, end_date, total_days) {
  try {
    const start = new Date(start_date);
    const end = new Date(end_date);
    
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      const dateStr = d.toISOString().split('T')[0];
      
      // Check if attendance record exists
      const existing = await executeQuery(
        `SELECT id FROM attendances WHERE employee_id = ? AND attendance_date = ?`,
        [employee_id, dateStr]
      );
      
      if (existing.length === 0) {
        // Insert attendance record as 'leave' (counts toward present days)
        await executeQuery(
          `INSERT INTO attendances (employee_id, attendance_date, attendance_status, clock_in, clock_out, clock_in_ip, clock_out_ip, clock_in_out, total_work, actual_work, created_at)
           VALUES (?, ?, 'leave', '00:00', '00:00', '', '', 0, '00:00', '00:00:00', NOW())`,
          [employee_id, dateStr]
        );
      } else {
        // Update existing record to mark as leave
        await executeQuery(
          `UPDATE attendances SET attendance_status = 'leave' WHERE employee_id = ? AND attendance_date = ?`,
          [employee_id, dateStr]
        );
      }
    }
  } catch (e) {
    console.error("Create Leave Attendance Error:", e);
  }
}

// Helper: Serialize leave details
function serializeLeaveDetails(details) {
  let serialized = `a:${details.length}:{`;
  details.forEach((detail, index) => {
    serialized += `i:${index};a:4:{`;
    serialized += `s:13:"leave_type_id";i:${detail.leave_type_id};`;
    serialized += `s:10:"leave_type";s:${detail.leave_type.length}:"${detail.leave_type}";`;
    serialized += `s:13:"allocated_day";i:${detail.allocated_day};`;
    serialized += `s:23:"remaining_allocated_day";i:${detail.remaining_allocated_day};`;
    serialized += `}`;
  });
  serialized += `}`;
  return serialized;
}

// Helper: Deserialize leave details
function deserializeLeaveDetails(serialized) {
  try {
    const items = [];
    const regex = /i:\d+;a:4:\{s:13:"leave_type_id";i:(\d+);s:10:"leave_type";s:\d+:"([^"]+)";s:13:"allocated_day";i:(\d+);s:23:"remaining_allocated_day";i:(\d+);\}/g;
    let match;
    
    while ((match = regex.exec(serialized)) !== null) {
      items.push({
        leave_type_id: parseInt(match[1]),
        leave_type: match[2],
        allocated_day: parseInt(match[3]),
        remaining_allocated_day: parseInt(match[4])
      });
    }
    
    return items;
  } catch (e) {
    return [];
  }
}
