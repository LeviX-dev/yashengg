import db from "../config/db.js";
import fs from "fs";
import csv from "csv-parser";
import moment from "moment";

export const generateYearAttendance = async (req, res) => {
  const { year } = req.body;

  const [employees] = await db.execute(`SELECT * FROM employees`);

  for (const emp of employees) {
    let date = new Date(`${year}-01-01`);

    while (date.getFullYear() === year) {
      const formatted = date.toISOString().split("T")[0];

      // 🔹 Holiday check
      const [holiday] = await db.execute(
        `SELECT id FROM calendar_events 
         WHERE event_date = ? AND is_holiday_marked = 1`,
        [formatted],
      );

      // 🔹 Shift check
      const day = date
        .toLocaleString("en-US", { weekday: "long" })
        .toLowerCase();

      const [shift] = await db.execute(
        `SELECT ${day}_in FROM office_shifts WHERE id = ?`,
        [emp.office_shift_id],
      );

      let status = "absent";

      if (holiday.length > 0) {
        status = "holiday";
      } else if (!shift[0][`${day}_in`]) {
        status = "weekoff";
      }

      await db.execute(
        `INSERT INTO attendances (employee_id, attendance_date, attendance_status)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE attendance_status = VALUES(attendance_status)`,
        [emp.id, formatted, status],
      );

      date.setDate(date.getDate() + 1);
    }
  }

  res.json({ success: true, message: "Year attendance generated" });
};

export const getTodayShift = async (req, res) => {
  const today = new Date();
  const day = today.toLocaleString("en-US", { weekday: "long" }).toLowerCase();

  const [rows] = await db.execute(`
    SELECT e.name, s.${day}_in, s.${day}_out
    FROM employees e
    LEFT JOIN office_shifts s ON e.office_shift_id = s.id
  `);

  res.json(rows);
};

export const getTodayHoliday = async (req, res) => {
  const today = new Date().toISOString().split("T")[0];

  const [rows] = await db.execute(
    `SELECT title FROM calendar_events 
     WHERE event_date = ? AND is_holiday_marked = 1`,
    [today],
  );

  res.json(rows);
};

// ✅ COMMON FUNCTION

// 🔥 HELPER (Promise wrapper for mysql2 callback)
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

// ✅ COMMON STATUS FUNCTION (SAFE)
const getStatus = async (date, emp) => {
  try {
    if (!date) return "absent";

    // 🔹 Holiday check
    const holiday = await executeQuery(
      `SELECT id FROM calendar_events WHERE event_date = ? AND is_holiday_marked = 1`,
      [date],
    );

    if (holiday.length > 0) return "holiday";

    // 🔹 Day
    const day = new Date(date)
      .toLocaleString("en-US", { weekday: "long" })
      .toLowerCase();

    // 🔹 Shift safe check
    if (!emp.office_shift_id) return "absent";

    const shift = await executeQuery(
      `SELECT ${day}_in FROM office_shifts WHERE id = ?`,
      [emp.office_shift_id],
    );

    if (!shift || !shift[0]) return "weekoff";

    if (!shift[0][`${day}_in`]) return "weekoff";

    return "absent";
  } catch (err) {
    console.error("getStatus ERROR:", err);
    return "absent"; // fallback
  }
};

export const generateTodayAttendance = async () => {
  try {
    const today = new Date().toISOString().split("T")[0];

    console.log("📅 Checking attendance for:", today);

    // 🔥 Check existing entries
    const existing = await executeQuery(
      `SELECT COUNT(*) as total FROM attendances WHERE attendance_date = ?`,
      [today],
    );

    if (existing[0].total > 0) {
      console.log("⚠️ Attendance already exists for today. Skipping...");
      return;
    }

    const employees = await executeQuery(
      `SELECT id, office_shift_id FROM employees`,
    );

    console.log("👥 Total Employees:", employees.length);

    for (const emp of employees) {
      if (!emp.id) continue;

      const status = await getStatus(today, emp);

      await executeQuery(
        `INSERT INTO attendances (employee_id, attendance_date, attendance_status)
         VALUES (?, ?, ?)`,
        [emp.id, today, status],
      );
    }

    console.log("✅ Attendance generated for:", today);
  } catch (err) {
    console.error("❌ ERROR:", err);
  }
};

const formatDate = (d) => {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export const getAttendanceByDate = async (req, res) => {
  try {
    const { date, employee_id, department_id, designation_id } = req.query;

    const user = req.user; // 🔥 JWT user

    console.log("═══════════════════════════════════════");
    console.log("👤 Logged User:", user);

    if (!date) return res.status(400).json({ error: "Date is required" });

    // 🔥 ROLE BASED CONTROL
    let finalEmployeeId = employee_id;

    if (user.role !== "admin") {
      finalEmployeeId = user.employee_id; // 🔒 force restriction
      console.log("🔒 Restricted to employee_id:", finalEmployeeId);
    } else {
      console.log("🟢 Admin access");
    }

    const hasEmployee = !!(
      finalEmployeeId && String(finalEmployeeId).trim() !== ""
    );

    console.log("📅 date:", date);
    console.log("👤 employee_id (final):", finalEmployeeId);
    console.log("🏢 department_id:", department_id);
    console.log("🎯 designation_id:", designation_id);
    console.log("✅ hasEmployee:", hasEmployee);

    // =========================
    // DATE CALCULATION
    // =========================
    const [y, m, d] = date.split("-").map(Number);
    const selectedDate = new Date(y, m - 1, d);
    const monthEnd = new Date(y, m, 0);

    const startDate = formatDate(selectedDate);
    const endDate = formatDate(monthEnd);

    console.log("📆 startDate:", startDate);
    console.log("📆 endDate:", endDate);

    // =========================
    // EMPLOYEE QUERY
    // =========================
    const conditions = [];
    const values = [];

    if (hasEmployee) {
      conditions.push("e.id = ?");
      values.push(Number(finalEmployeeId));
    }

    if (user.role === "admin") {
      if (department_id) {
        conditions.push("e.department_id = ?");
        values.push(Number(department_id));
      }
      if (designation_id) {
        conditions.push("e.designation_id = ?");
        values.push(Number(designation_id));
      }
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const employees = await executeQuery(
      `SELECT 
        e.id as employee_id,
        CONCAT(e.first_name,' ',e.last_name) as employee,
        e.department_id,
        e.designation_id,
        s.*,
        d.department_name,
        des.designation_name,
        r.name AS role_name
       FROM employees e
       LEFT JOIN office_shifts s ON e.office_shift_id = s.id
       LEFT JOIN departments d ON e.department_id = d.id
       LEFT JOIN designations des ON e.designation_id = des.id
       LEFT JOIN roles r ON e.role_users_id = r.id
       ${whereClause}`,
      values,
    );

    // =========================
    // ATTENDANCE QUERY
    // =========================
    let attendance = [];

    if (hasEmployee) {
      attendance = await executeQuery(
        `SELECT * FROM attendances 
         WHERE employee_id = ? 
         AND DATE(attendance_date) BETWEEN ? AND ?`,
        [Number(finalEmployeeId), startDate, endDate],
      );
    } else {
      attendance = await executeQuery(
        `SELECT * FROM attendances 
         WHERE DATE(attendance_date) = ?`,
        [date],
      );
    }

    // =========================
    // LEAVE QUERY
    // =========================
    let leaves = [];

    if (hasEmployee) {
      leaves = await executeQuery(
        `SELECT employee_id,
                DATE(start_date) as start_date,
                DATE(end_date) as end_date
         FROM leaves 
         WHERE employee_id = ?
         AND LOWER(status) = 'approved'
         AND DATE(start_date) <= ?
         AND DATE(end_date) >= ?`,
        [Number(finalEmployeeId), endDate, startDate],
      );
    } else {
      leaves = await executeQuery(
        `SELECT employee_id,
                DATE(start_date) as start_date,
                DATE(end_date) as end_date
         FROM leaves 
         WHERE LOWER(status) = 'approved'
         AND DATE(start_date) <= ?
         AND DATE(end_date) >= ?`,
        [date, date],
      );
    }

    // =========================
    // HOLIDAY QUERY
    // =========================
    const holidays = await executeQuery(
      `SELECT DATE(event_date) as event_date, title 
       FROM calendar_events 
       WHERE is_holiday_marked = 1
       AND DATE(event_date) BETWEEN ? AND ?`,
      hasEmployee ? [startDate, endDate] : [date, date],
    );

    // =========================
    // MAPS
    // =========================
    const attendanceMap = {};
    attendance.forEach((att) => {
      const dt = formatDate(new Date(att.attendance_date));
      attendanceMap[`${att.employee_id}_${dt}`] = att;
    });

    const leaveMap = {};
    leaves.forEach((leave) => {
      if (!leaveMap[leave.employee_id]) {
        leaveMap[leave.employee_id] = [];
      }
      leaveMap[leave.employee_id].push({
        start: formatDate(new Date(leave.start_date)),
        end: formatDate(new Date(leave.end_date)),
      });
    });

    const holidayMap = {};
    holidays.forEach((h) => {
      const dt = formatDate(new Date(h.event_date));
      holidayMap[dt] = h.title;
    });

    const isOnLeave = (empId, checkDate) => {
      const empLeaves = leaveMap[empId] || [];
      return empLeaves.some((l) => checkDate >= l.start && checkDate <= l.end);
    };

    // =========================
    // FINAL RESULT
    // =========================
    const result = [];

    for (const emp of employees) {
      if (!hasEmployee) {
        const key = `${emp.employee_id}_${date}`;
        const record = attendanceMap[key];

        let status = "absent";

        if (holidayMap[date]) status = "holiday";
        else if (isOnLeave(emp.employee_id, date)) status = "leave";
        else if (record) status = record.attendance_status;
        else {
          const day = selectedDate
            .toLocaleString("en-US", { weekday: "long" })
            .toLowerCase();
          if (!emp[`${day}_in`]) status = "weekoff";
        }

        result.push({
          ...emp,
          attendance_date: date,
          attendance_status: status,
        });
      } else {
        let current = new Date(selectedDate);

        while (current <= monthEnd) {
          const dt = formatDate(current);
          const key = `${emp.employee_id}_${dt}`;
          const record = attendanceMap[key];

          let status = "absent";

          if (holidayMap[dt]) status = "holiday";
          else if (isOnLeave(emp.employee_id, dt)) status = "leave";
          else if (record) status = record.attendance_status;
          else {
            const day = current
              .toLocaleString("en-US", { weekday: "long" })
              .toLowerCase();
            if (!emp[`${day}_in`]) status = "weekoff";
          }

          result.push({
            ...emp,
            attendance_date: dt,
            attendance_status: status,
          });

          current.setDate(current.getDate() + 1);
        }
      }
    }

    console.log("📤 Final Result Count:", result.length);
    console.log("═══════════════════════════════════════");

    res.json(result);
  } catch (err) {
    console.error("❌ ERROR:", err);
    res.status(500).json({ error: err.message });
  }
};

export const addAttendanceNewController = async (req, res) => {
  console.log("🔥 FINAL CONTROLLER (WITH REST)");

  try {
    const {
      employee_id,
      attendance_date,
      logs = [],
      attendance_status,
    } = req.body;

    if (!employee_id || !attendance_date) {
      return res.status(400).json({ error: "Invalid data" });
    }

    // =========================
    // 🔥 1. EMPLOYEE SHIFT FETCH
    // =========================
    const empShift = await executeQuery(
      `SELECT os.*
       FROM employees e
       LEFT JOIN office_shifts os ON e.office_shift_id = os.id
       WHERE e.id = ?`,
      [employee_id],
    );

    let shift_start = "09:00";
    let shift_end = "18:00";

    if (empShift.length && empShift[0]) {
      const day = new Date(attendance_date)
        .toLocaleDateString("en-US", { weekday: "long" })
        .toLowerCase();

      const shiftRow = empShift[0];

      let dbStart = shiftRow?.[`${day}_in`];
      let dbEnd = shiftRow?.[`${day}_out`];

      if (dbStart && dbStart.includes(":")) shift_start = dbStart;
      if (dbEnd && dbEnd.includes(":")) shift_end = dbEnd;
    }

    const isNextDayShift = shift_end < shift_start;
    const shiftStartHour = Number(shift_start.split(":")[0]);

    // =========================
    // 🔥 HELPERS
    // =========================
    const combineDateTime = (date, time) => {
      if (!time) return null;

      const logHour = Number(time.split(":")[0]);
      let d = new Date(date);

      if (isNextDayShift && logHour < shiftStartHour) {
        d.setDate(d.getDate() + 1);
      }

      const finalDate = d.toISOString().split("T")[0];
      return `${finalDate} ${time}:00`;
    };

    const formatTime = (minutes) => {
      if (!minutes || isNaN(minutes)) return "00:00";

      const h = String(Math.floor(minutes / 60)).padStart(2, "0");
      const m = String(Math.floor(minutes % 60)).padStart(2, "0");

      return `${h}:${m}`;
    };

    // =========================
    // 🔥 CLEAN LOGS
    // =========================
    const validLogs = logs.filter(
      (l) =>
        l &&
        l.clock_in &&
        l.clock_out &&
        l.clock_in.trim() !== "" &&
        l.clock_out.trim() !== "",
    );

    if (attendance_status !== "present" && validLogs.length === 0) {
      await executeQuery(
        `INSERT INTO attendances 
         (employee_id, attendance_date, attendance_status)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE attendance_status = VALUES(attendance_status)`,
        [employee_id, attendance_date, attendance_status || "absent"],
      );

      return res.json({ message: "Saved (no logs required) ✅" });
    }

    if (validLogs.length === 0) {
      return res.status(400).json({
        error: "At least one valid log required",
      });
    }

    // =========================
    // 📝 INSERT LOGS
    // =========================
    for (const log of validLogs) {
      const clockIn = combineDateTime(attendance_date, log.clock_in);
      const clockOut = combineDateTime(attendance_date, log.clock_out);

      await executeQuery(
        `INSERT INTO attendance_logs 
         (employee_id, attendance_date, clock_in, clock_out)
         VALUES (?, ?, ?, ?)`,
        [employee_id, attendance_date, clockIn, clockOut],
      );
    }

    // =========================
    // 📡 FETCH LOGS
    // =========================
    const allLogs = await executeQuery(
      `SELECT clock_in, clock_out 
       FROM attendance_logs
       WHERE employee_id = ?
       AND (
         DATE(clock_in) = ?
         OR DATE(clock_in) = DATE_ADD(?, INTERVAL 1 DAY)
       )
       ORDER BY clock_in ASC`,
      [employee_id, attendance_date, attendance_date],
    );

    // =========================
    // ⏱️ TOTAL WORK
    // =========================
    let totalMinutes = 0;

    for (const log of allLogs) {
      if (!log.clock_in || !log.clock_out) continue;

      const inDate = new Date(log.clock_in);
      const outDate = new Date(log.clock_out);

      if (isNaN(inDate) || isNaN(outDate)) continue;

      let diff = (outDate - inDate) / (1000 * 60);
      if (diff < 0) diff += 24 * 60;

      totalMinutes += diff;
    }

    const total_work = formatTime(totalMinutes);

    // =========================
    // 🧘 TOTAL REST 🔥
    // =========================
    let restMinutes = 0;

    for (let i = 0; i < allLogs.length - 1; i++) {
      const outTime = new Date(allLogs[i].clock_out);
      const nextIn = new Date(allLogs[i + 1].clock_in);

      if (isNaN(outTime) || isNaN(nextIn)) continue;

      let gap = (nextIn - outTime) / (1000 * 60);

      if (gap > 0) restMinutes += gap;
    }

    const total_rest = formatTime(restMinutes);

    // =========================
    // 🕐 FIRST IN / LAST OUT
    // =========================
    const firstIn = allLogs[0]?.clock_in || null;
    const lastOut = allLogs[allLogs.length - 1]?.clock_out || null;

    // =========================
    // ⏰ SHIFT
    // =========================
    let shiftStart = new Date(`${attendance_date} ${shift_start}:00`);
    let shiftEnd = new Date(`${attendance_date} ${shift_end}:00`);

    if (isNextDayShift) shiftEnd.setDate(shiftEnd.getDate() + 1);

    // =========================
    // 🟡 LATE
    // =========================
    let late = "00:00";
    if (firstIn) {
      let diff = (new Date(firstIn) - shiftStart) / (1000 * 60);
      if (isNaN(diff) || diff < 0) diff = 0;
      late = formatTime(diff);
    }

    // =========================
    // 🔵 EARLY
    // =========================
    let early_leaving = "00:00";
    if (lastOut) {
      let diff = (shiftEnd - new Date(lastOut)) / (1000 * 60);
      if (isNaN(diff) || diff < 0) diff = 0;
      early_leaving = formatTime(diff);
    }

    // =========================
    // 🟣 OVERTIME
    // =========================
    let overtime = "00:00";
    if (lastOut) {
      let diff = (new Date(lastOut) - shiftEnd) / (1000 * 60);
      if (isNaN(diff) || diff < 0) diff = 0;
      overtime = formatTime(diff);
    }

    // =========================
    // 💾 SAVE
    // =========================
    await executeQuery(
      `INSERT INTO attendances 
       (employee_id, attendance_date, clock_in, clock_out, total_work, total_rest, attendance_status, time_late, early_leaving, overtime)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         clock_in = VALUES(clock_in),
         clock_out = VALUES(clock_out),
         total_work = VALUES(total_work),
         total_rest = VALUES(total_rest),
         attendance_status = VALUES(attendance_status),
         time_late = VALUES(time_late),
         early_leaving = VALUES(early_leaving),
         overtime = VALUES(overtime)`,
      [
        employee_id,
        attendance_date,
        firstIn,
        lastOut,
        total_work,
        total_rest,
        attendance_status || "present",
        late,
        early_leaving,
        overtime,
      ],
    );

    res.json({
      message: "Attendance saved successfully ✅",
      summary: {
        total_work,
        total_rest,
        late,
        early_leaving,
        overtime,
      },
    });
  } catch (err) {
    console.error("❌ ERROR:", err);
    res.status(500).json({ error: err.message });
  }
};

export const getAttendanceDetails = async (req, res) => {
  try {
    const { employee_id } = req.params;
    const { date } = req.query;

    console.log("📥 GET ATTENDANCE DETAILS:", employee_id, date);

    if (!employee_id || !date) {
      return res.status(400).json({ error: "employee_id & date required" });
    }

    // =========================
    // 🔥 1. GET ATTENDANCE SUMMARY
    // =========================
    const attendance = await executeQuery(
      `SELECT attendance_status, total_work
       FROM attendances
       WHERE employee_id = ? AND DATE(attendance_date) = ?`,
      [employee_id, date],
    );

    // =========================
    // 🔥 2. GET LOGS
    // =========================
    const logs = await executeQuery(
      `SELECT 
         DATE_FORMAT(clock_in, '%H:%i') as clock_in,
         DATE_FORMAT(clock_out, '%H:%i') as clock_out
       FROM attendance_logs
       WHERE employee_id = ? AND attendance_date = ?
       `,
      [employee_id, date],
    );

    console.log("📊 Logs:", logs);

    // =========================
    // 🔥 3. RESPONSE
    // =========================
    res.json({
      attendance_status: attendance[0]?.attendance_status || "absent",
      total_work: attendance[0]?.total_work || "00:00",
      logs: logs || [],
    });
  } catch (err) {
    console.error("❌ ERROR:", err);
    res.status(500).json({ error: err.message });
  }
};

export const updateAttendanceController = async (req, res) => {
  try {
    const { employee_id, attendance_date, logs, attendance_status } = req.body;

    // 🧹 delete old logs
    await executeQuery(
      `DELETE FROM attendance_logs 
       WHERE employee_id = ? AND attendance_date = ?`,
      [employee_id, attendance_date],
    );

    // 📝 insert updated logs
    for (const log of logs) {
      await executeQuery(
        `INSERT INTO attendance_logs 
         (employee_id, attendance_date, clock_in, clock_out)
         VALUES (?, ?, ?, ?)`,
        [
          employee_id,
          attendance_date,
          `${attendance_date} ${log.clock_in}:00`,
          `${attendance_date} ${log.clock_out}:00`,
        ],
      );
    }

    // 🔥 total calculate (same logic)
    const allLogs = await executeQuery(
      `SELECT clock_in, clock_out FROM attendance_logs 
       WHERE employee_id = ? AND attendance_date = ?`,
      [employee_id, attendance_date],
    );

    let totalMinutes = 0;
    for (const log of allLogs) {
      const diff =
        (new Date(log.clock_out) - new Date(log.clock_in)) / (1000 * 60);
      totalMinutes += Math.max(0, diff);
    }

    const total_work = `${String(Math.floor(totalMinutes / 60)).padStart(2, "0")}:${String(totalMinutes % 60).padStart(2, "0")}`;

    // 💾 update attendance
    await executeQuery(
      `UPDATE attendances 
       SET total_work = ?, attendance_status = ?
       WHERE employee_id = ? AND attendance_date = ?`,
      [total_work, attendance_status, employee_id, attendance_date],
    );

    res.json({ message: "Updated successfully ✅" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
};

export const getAttendanceSummaryByDate = async (req, res) => {
  try {
    const { date } = req.query;

    if (!date) {
      return res.status(400).json({ error: "Date is required" });
    }

    // 🔥 join logs + attendance
    const rows = await executeQuery(
      `
      SELECT 
        e.id as employee_id,
        CONCAT(e.first_name,' ',e.last_name) as employee,
        d.department_name,
        des.designation_name,
        r.name as role_name,
        a.attendance_status,
        a.total_work,

        TIME_FORMAT(MIN(l.clock_in), '%H:%i') as first_clock_in,
        TIME_FORMAT(MAX(l.clock_out), '%H:%i') as last_clock_out

      FROM employees e

      LEFT JOIN attendances a 
        ON e.id = a.employee_id 
        AND DATE(a.attendance_date) = ?

      LEFT JOIN attendance_logs l 
        ON e.id = l.employee_id 
        AND DATE(l.attendance_date) = ?

      LEFT JOIN departments d ON e.department_id = d.id
      LEFT JOIN designations des ON e.designation_id = des.id
      LEFT JOIN roles r ON e.role_users_id = r.id

      GROUP BY e.id
      ORDER BY e.first_name ASC
    `,
      [date, date],
    );

    res.json(rows);
  } catch (err) {
    console.error("❌ ERROR:", err);
    res.status(500).json({ error: err.message });
  }
};

export const getAttendanceRange = async (req, res) => {
  try {
    const { employee_id, from_date, to_date } = req.query;

    if (!employee_id || !from_date || !to_date) {
      return res.status(400).json({ error: "All fields required" });
    }

    const data = await executeQuery(
      `SELECT 
        a.employee_id,

        CONCAT(e.first_name, ' ', e.last_name) AS employee,

        COALESCE(d.department_name, '-') as department_name,
        COALESCE(des.designation_name, '-') as designation_name,
        COALESCE(r.name, '-') as role_name,   -- 🔥 IMPORTANT CHANGE

        a.attendance_date,
        a.attendance_status,
        a.clock_in,
        a.clock_out,
        a.total_work

      FROM attendances a

      LEFT JOIN employees e ON e.id = a.employee_id
      LEFT JOIN departments d ON d.id = e.department_id
      LEFT JOIN designations des ON des.id = e.designation_id
      LEFT JOIN roles r ON r.id = e.role_users_id   -- 🔥 FIX HERE

      WHERE a.employee_id = ?
      AND DATE(a.attendance_date) BETWEEN ? AND ?

      ORDER BY a.attendance_date ASC`,
      [employee_id, from_date, to_date],
    );

    res.json(data);
  } catch (err) {
    console.error("❌ RANGE ERROR:", err);
    res.status(500).json({ error: err.message });
  }
};
// export const getAttendanceByMonth = async (req, res) => {
//   try {
//     const { employee_id, month, year } = req.query;

//     if (!employee_id || !month || !year) {
//       return res.status(400).json({
//         error: "employee_id, month and year are required",
//       });
//     }

//     const rows = await executeQuery(
//       `
//       SELECT
//         e.id AS employee_id,
//         CONCAT(e.first_name, ' ', e.last_name) AS employee,

//         DATE_FORMAT(a.attendance_date, '%Y-%m-%d') AS attendance_date,
//         a.attendance_status,

//         TIME_FORMAT(a.clock_in, '%H:%i') AS first_clock_in,
//         TIME_FORMAT(a.clock_out, '%H:%i') AS last_clock_out,

//         a.time_late,
//         a.early_leaving,
//         a.overtime,
//         a.total_work,
//         a.total_rest

//       FROM attendances a
//       JOIN employees e ON e.id = a.employee_id

//       WHERE
//         a.employee_id = ?
//         AND MONTH(a.attendance_date) = ?
//         AND YEAR(a.attendance_date) = ?

//       ORDER BY a.attendance_date DESC
//       `,
//       [employee_id, month, year],
//     );

//     res.json(rows);
//   } catch (err) {
//     console.error(err);
//     res.status(500).json({ error: err.message });
//   }
// };

export const getAttendanceByMonth1 = async (req, res) => {
  try {
    const { employee_id, month, year } = req.query;

    if (!employee_id || !month || !year) {
      return res.status(400).json({
        error: "employee_id, month and year are required",
      });
    }

    const rows = await executeQuery(
      `
      SELECT 
        e.id AS employee_id,
        CONCAT(e.first_name, ' ', e.last_name) AS employee,

        DATE_FORMAT(al.attendance_date, '%Y-%m-%d') AS attendance_date,

        -- ✅ SAFE STATUS
        COALESCE(a.attendance_status, 'present') AS attendance_status,

        -- ✅ MULTIPLE CLOCK IN (AM/PM)
        GROUP_CONCAT(
          DATE_FORMAT(al.clock_in, '%h:%i %p')
          ORDER BY al.clock_in ASC
          SEPARATOR ', '
        ) AS clock_in_list,

        -- ✅ MULTIPLE CLOCK OUT (AM/PM)
        GROUP_CONCAT(
          DATE_FORMAT(al.clock_out, '%h:%i %p')
          ORDER BY al.clock_out ASC
          SEPARATOR ', '
        ) AS clock_out_list,

        -- ✅ TOTAL WORK (REAL FROM LOGS)
        SEC_TO_TIME(SUM(
          CASE 
            WHEN al.clock_in IS NOT NULL AND al.clock_out IS NOT NULL
            THEN TIME_TO_SEC(TIMEDIFF(al.clock_out, al.clock_in))
            ELSE 0
          END
        )) AS total_work,

        -- ✅ OPTIONAL FIELDS (SAFE)
        COALESCE(a.overtime, '00:00:00') AS overtime,
        COALESCE(a.time_late, '00:00:00') AS time_late,
        COALESCE(a.early_leaving, '00:00:00') AS early_leaving,
        COALESCE(a.total_rest, '00:00:00') AS total_rest

      FROM attendance_logs al

      JOIN employees e 
        ON e.id = al.employee_id

      LEFT JOIN attendances a 
        ON a.employee_id = al.employee_id
        AND a.attendance_date = al.attendance_date

      WHERE 
        al.employee_id = ?
        AND MONTH(al.attendance_date) = ?
        AND YEAR(al.attendance_date) = ?

      GROUP BY 
        al.attendance_date,
        e.id,
        e.first_name,
        e.last_name,
        a.attendance_status,
        a.overtime,
        a.time_late,
        a.early_leaving,
        a.total_rest

      ORDER BY al.attendance_date ASC
      `,
      [employee_id, month, year],
    );

    res.json(rows);
  } catch (err) {
    console.error("❌ Attendance fetch error:", err);
    res.status(500).json({ error: err.message });
  }
};

// export const getAttendanceByMonth = async (req, res) => {
//   try {
//     const { employee_id, month, year } = req.query;

//     if (!employee_id || !month || !year) {
//       return res.status(400).json({
//         error: "employee_id, month and year are required",
//       });
//     }

//     const rows = await executeQuery(
//       `
//       SELECT
//         e.id AS employee_id,
//         CONCAT(e.first_name, ' ', e.last_name) AS employee,

//         DATE_FORMAT(a.attendance_date, '%Y-%m-%d') AS attendance_date,

//         -- ✅ STATUS (REAL)
//         a.attendance_status,

//         -- ✅ MULTIPLE CLOCK IN
//         GROUP_CONCAT(
//           DATE_FORMAT(al.clock_in, '%h:%i %p')
//           ORDER BY al.clock_in ASC
//           SEPARATOR ', '
//         ) AS clock_in_list,

//         -- ✅ MULTIPLE CLOCK OUT
//         GROUP_CONCAT(
//           DATE_FORMAT(al.clock_out, '%h:%i %p')
//           ORDER BY al.clock_out ASC
//           SEPARATOR ', '
//         ) AS clock_out_list,

//         -- ✅ ACTUAL WORK (ONLY LOGS)
//         SEC_TO_TIME(SUM(
//           CASE
//             WHEN al.clock_in IS NOT NULL AND al.clock_out IS NOT NULL
//             THEN TIME_TO_SEC(TIMEDIFF(al.clock_out, al.clock_in))
//             ELSE 0
//           END
//         )) AS actual_work,

//         -- ✅ BONUS
//         COALESCE(a.overtime, '00:00:00') AS overtime,

//         -- ✅ FINAL TOTAL (ACTUAL + BONUS)
//         SEC_TO_TIME(
//           SUM(
//             CASE
//               WHEN al.clock_in IS NOT NULL AND al.clock_out IS NOT NULL
//               THEN TIME_TO_SEC(TIMEDIFF(al.clock_out, al.clock_in))
//               ELSE 0
//             END
//           ) + TIME_TO_SEC(a.overtime)
//         ) AS total_work,

//         -- OPTIONAL
//         COALESCE(a.time_late, '00:00:00') AS time_late,
//         COALESCE(a.early_leaving, '00:00:00') AS early_leaving,
//         COALESCE(a.total_rest, '00:00:00') AS total_rest

//       FROM attendances a

//       JOIN employees e
//         ON e.id = a.employee_id

//       LEFT JOIN attendance_logs al
//         ON al.employee_id = a.employee_id
//         AND al.attendance_date = a.attendance_date

//       WHERE
//         a.employee_id = ?
//         AND MONTH(a.attendance_date) = ?
//         AND YEAR(a.attendance_date) = ?

//       GROUP BY
//         a.attendance_date,
//         e.id,
//         e.first_name,
//         e.last_name,
//         a.attendance_status,
//         a.overtime,
//         a.time_late,
//         a.early_leaving,
//         a.total_rest

//       ORDER BY a.attendance_date ASC
//       `,
//       [employee_id, month, year],
//     );

//     res.json(rows);
//   } catch (err) {
//     console.error("❌ Attendance fetch error:", err);
//     res.status(500).json({ error: err.message });
//   }
// };

// const mergeLogs = (logs) => {
//   if (!logs.length) return [];
//   let merged = [];

//   for (let i = 0; i < logs.length; i++) {
//     let curr = { ...logs[i] };
//     let next = logs[i + 1];

//     if (!next) {
//       merged.push(curr);
//       break;
//     }

//     let currOut = moment(curr.clock_out).valueOf();
//     let nextIn = moment(next.clock_in).valueOf();
//     let diff = (nextIn - currOut) / 60000;

//     if (diff <= 120) {
//       merged.push({
//         clock_in: curr.clock_in,
//         clock_out: next.clock_out,
//       });
//       i++;
//     } else {
//       merged.push(curr);
//     }
//   }

//   return merged;
// };

// // ✅ Math-based, no minute loop, dynamic night window
// const getNightMinutes = (start, end, nightStartHour = 20, nightEndHour = 8) => {
//   let total = 0;
//   const startMs = start.getTime();
//   const endMs = end.getTime();
//   if (startMs >= endMs) return 0;

//   let dayStart = new Date(start);
//   dayStart.setHours(0, 0, 0, 0);

//   while (dayStart.getTime() < endMs) {
//     // Window A: nightStartHour:00 → 24:00
//     const wA_start = new Date(dayStart);
//     wA_start.setHours(nightStartHour, 0, 0, 0);
//     const wA_end = new Date(dayStart);
//     wA_end.setHours(24, 0, 0, 0);

//     // Window B: 00:00 → nightEndHour:00
//     const wB_start = new Date(dayStart);
//     wB_start.setHours(0, 0, 0, 0);
//     const wB_end = new Date(dayStart);
//     wB_end.setHours(nightEndHour, 0, 0, 0);

//     const o1 =
//       Math.min(endMs, wA_end.getTime()) - Math.max(startMs, wA_start.getTime());
//     if (o1 > 0) total += o1 / 60000;

//     const o2 =
//       Math.min(endMs, wB_end.getTime()) - Math.max(startMs, wB_start.getTime());
//     if (o2 > 0) total += o2 / 60000;

//     dayStart.setDate(dayStart.getDate() + 1);
//   }

//   return Math.round(total);
// };

// export const uploadAttendance = async (req, res) => {
//   try {
//     if (!req.file) return res.status(400).json({ error: "No file uploaded" });

//     const formatTime = (t) => {
//       if (!t) return null;
//       let str = t.toString().trim();
//       if (str.includes(":")) return str;
//       let parts = str.split(".");
//       let h = parts[0] || "00";
//       let m = parts[1] || "00";
//       if (m.length === 1) m = m + "0";
//       return `${h.padStart(2, "0")}:${m.padStart(2, "0")}:00`;
//     };

//     const csvTimeToMin = (t) => {
//       if (!t || t.toString().trim() === "") return null;
//       const parts = t.toString().split(".");
//       const h = parseInt(parts[0]) || 0;
//       const m = parts[1] ? parseInt(parts[1].padEnd(2, "0").slice(0, 2)) : 0;
//       return h * 60 + m;
//     };

//     const formatMinutes = (min) => {
//       if (!min && min !== 0) return "00:00:00";
//       const h = Math.floor(min / 60);
//       const m = min % 60;
//       return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00`;
//     };

//     const timeStrToMin = (t) => {
//       if (!t) return 0;
//       const [h, m] = t.split(":").map(Number);
//       return h * 60 + (m || 0);
//     };

//     const filePath = req.file.path;
//     let results = [];

//     fs.createReadStream(filePath)
//       .pipe(csv())
//       .on("data", (d) => results.push(d))
//       .on("end", async () => {
//         try {
//           let minDate = null;
//           let maxDate = null;
//           const empCodes = new Set();

//           // ===== DATE RANGE =====
//           for (let row of results) {
//             const empCode = row["Emp code"];
//             const dateRaw = row["Att Date"];
//             if (!empCode || !dateRaw) continue;
//             const date = moment(dateRaw, "DD-MM-YYYY").format("YYYY-MM-DD");
//             if (!minDate || date < minDate) minDate = date;
//             if (!maxDate || date > maxDate) maxDate = date;
//             empCodes.add(empCode);
//           }

//           // ===== DELETE OLD =====
//           for (let code of empCodes) {
//             const [emp] = await db
//               .promise()
//               .query(
//                 `SELECT id FROM employees WHERE staff_id=? OR emp_id_m=?`,
//                 [code, code],
//               );
//             if (!emp.length) continue;
//             const empId = emp[0].id;
//             await db
//               .promise()
//               .query(
//                 `DELETE FROM attendance_logs WHERE employee_id=? AND DATE(clock_in) BETWEEN ? AND ?`,
//                 [empId, minDate, maxDate],
//               );
//             await db
//               .promise()
//               .query(
//                 `DELETE FROM attendances WHERE employee_id=? AND attendance_date BETWEEN ? AND ?`,
//                 [empId, minDate, maxDate],
//               );
//           }

//           // ===== INSERT LOGS =====
//           for (let row of results) {
//             const empCode = row["Emp code"];
//             const dateRaw = row["Att Date"];
//             const inRaw = row["In Time"];
//             const outRaw = row["Out Time"];
//             if (!empCode || !dateRaw) continue;

//             const [emp] = await db
//               .promise()
//               .query(
//                 `SELECT id FROM employees WHERE staff_id=? OR emp_id_m=?`,
//                 [empCode, empCode],
//               );
//             if (!emp.length) continue;

//             const empId = emp[0].id;
//             const date = moment(dateRaw, "DD-MM-YYYY").format("YYYY-MM-DD");

//             if (inRaw && outRaw) {
//               let inMoment = moment(`${date} ${formatTime(inRaw)}`);
//               let outMoment = moment(`${date} ${formatTime(outRaw)}`);
//               if (outMoment.isBefore(inMoment)) outMoment.add(1, "day");

//               await db.promise().query(
//                 `INSERT INTO attendance_logs (employee_id, attendance_date, clock_in, clock_out)
//                  VALUES (?, ?, ?, ?)`,
//                 [empId, date, inMoment.format(), outMoment.format()],
//               );
//             }
//           }

//           // ===== FETCH SHIFT RULES =====
//           const [shiftRules] = await db
//             .promise()
//             .query(`SELECT * FROM shift_bonus_rules`);

//           // ✅ Night window dynamically from DB
//           const nightRule = shiftRules.find((r) => r.day_type === "Night");

//           const nightStartHour = nightRule
//             ? parseInt(nightRule.start_time.split(":")[0])
//             : 20;

//           // ✅ end_time "07:59" → hour=7, minute=59
//           // night window 00:00 → 07:59 matlab 08:00 tak nahi, sirf 07:59 tak
//           // getNightMinutes mein hum nightEndHour use karte hain as setHours(nightEndHour, 0, 0, 0)
//           // toh 07:59 ke liye nightEndHour=8 sahi hai (08:00 se pehle ka sab count hoga)
//           const nightEndHour = nightRule
//             ? (() => {
//                 const [h, m] = nightRule.end_time.split(":").map(Number);
//                 // 07:59 → effectively 8 (next hour boundary use karo)
//                 return m > 0 ? h + 1 : h;
//               })()
//             : 8;

//           // ===== BONUS MAP =====
//           const bonusMap = {};
//           for (let row of results) {
//             const empCode = row["Emp code"];
//             const dateRaw = row["Att Date"];
//             const dateWise = row["Date wise Work Hrs"];
//             if (!empCode || !dateRaw) continue;
//             const date = moment(dateRaw, "DD-MM-YYYY").format("YYYY-MM-DD");
//             const key = `${empCode}_${date}`;
//             if (!bonusMap[key]) {
//               bonusMap[key] = { empCode, date, min: 0 };
//             }
//             if (dateWise) {
//               bonusMap[key].min = csvTimeToMin(dateWise);
//             }
//           }

//           // ===== BONUS CALCULATION =====
//           // ✅ mergeLogs yahan nahi — bahar se already merged logs aayenge
//           const calculateBonus = (workMin, type, mergedLogs) => {
//             if (!workMin) return "00:00:00";

//             let totalNightMin = 0;
//             mergedLogs.forEach((l) => {
//               totalNightMin += getNightMinutes(
//                 new Date(l.clock_in),
//                 new Date(l.clock_out),
//                 nightStartHour,
//                 nightEndHour,
//               );
//             });

//             const nightThresholdMin = nightRule
//               ? parseFloat(nightRule.min_hours) * 60
//               : 11 * 60;

//             const isNight = totalNightMin >= nightThresholdMin;

//             let applicableRules = shiftRules.filter((r) => {
//               if (r.day_type === "Weekoff" && type === "Weekoff") return true;
//               if (r.day_type === "Night" && isNight) return true;
//               if (r.day_type === "General" && !isNight && type === "General")
//                 return true;
//               return false;
//             });

//             let bestRule = null;
//             for (let r of applicableRules) {
//               const minH = parseFloat(r.min_hours) * 60;
//               const maxH = parseFloat(r.max_hours) * 60;
//               if (workMin >= minH && workMin <= maxH) {
//                 if (!bestRule || minH > parseFloat(bestRule.min_hours) * 60) {
//                   bestRule = r;
//                 }
//               }
//             }

//             if (!bestRule) return "00:00:00";
//             return formatMinutes(timeStrToMin(bestRule.bonus_time));
//           };

//           // ===== INSERT PRESENT =====
//           for (let key in bonusMap) {
//             const e = bonusMap[key];
//             const [emp] = await db
//               .promise()
//               .query(
//                 `SELECT id FROM employees WHERE staff_id=? OR emp_id_m=?`,
//                 [e.empCode, e.empCode],
//               );
//             if (!emp.length) continue;
//             const empId = emp[0].id;

//             // ✅ Current date ke logs
//             const [logs] = await db.promise().query(
//               `SELECT clock_in, clock_out FROM attendance_logs
//                WHERE employee_id=? AND attendance_date=? ORDER BY clock_in`,
//               [empId, e.date],
//             );

//             // ✅ Next day ke early morning logs (00:00 → nightEndHour tak)
//             // Ye woh logs hain jo is shift ke continuation ho sakte hain
//             const nextDate = moment(e.date).add(1, "day").format("YYYY-MM-DD");
//             const nightEndStr = `${String(nightEndHour).padStart(2, "0")}:00:00`;

//             let nextDayLogs = [];
//             if (logs.length) {
//               // ✅ moment se hour nikalo — IST timezone sahi rahega
//               const lastLog = logs[logs.length - 1];
//               const lastOutMoment = moment(lastLog.clock_out);
//               const lastOutHour = lastOutMoment.hours();
//               const lastOutDate = lastOutMoment.format("YYYY-MM-DD");

//               const isLastOutInNight =
//                 lastOutHour >= nightStartHour || lastOutDate > e.date;

//               if (isLastOutInNight) {
//                 const [fetchedNextLogs] = await db.promise().query(
//                   `SELECT clock_in, clock_out FROM attendance_logs
//        WHERE employee_id=?
//          AND attendance_date=?
//          AND TIME(clock_in) < ?
//        ORDER BY clock_in`,
//                   [empId, nextDate, nightEndStr],
//                 );

//                 if (fetchedNextLogs.length) {
//                   // ✅ moment se diff — timezone bug nahi hoga
//                   const lastOutMs = moment(lastLog.clock_out).valueOf();
//                   const nextInMs = moment(
//                     fetchedNextLogs[0].clock_in,
//                   ).valueOf();
//                   const diffMin = (nextInMs - lastOutMs) / 60000;

//                   if (diffMin <= 120) {
//                     nextDayLogs = fetchedNextLogs;
//                   }
//                 }
//               }
//             }

//             const combinedLogs = [...logs, ...nextDayLogs];
//             const mergedLogs = mergeLogs(combinedLogs);

//             let firstIn = "00:00:00";
//             let lastOut = "00:00:00";
//             if (logs.length) {
//               firstIn = logs[0].clock_in;
//               lastOut = logs[logs.length - 1].clock_out;
//             }

//             const hasLogs = logs.length > 0;
//             const isSunday = moment(e.date).day() === 0;
//             let status = "present";
//             let overtime = "00:00:00";

//             if (!hasLogs) {
//               status = isSunday ? "weekoff" : "absent";
//             } else {
//               const type = isSunday ? "Weekoff" : "General";
//               // ✅ mergedLogs pass karo (cross-day included)
//               overtime = calculateBonus(e.min, type, mergedLogs);
//             }

//             await db.promise().query(
//               `INSERT INTO attendances
//                (employee_id, attendance_date, clock_in, clock_out, total_work, overtime, attendance_status)
//                VALUES (?, ?, ?, ?, ?, ?, ?)`,
//               [
//                 empId,
//                 e.date,
//                 firstIn,
//                 lastOut,
//                 formatMinutes(e.min),
//                 overtime,
//                 status,
//               ],
//             );
//           }

//           // ===== ABSENT + WEEKOFF =====
//           const start = moment(minDate);
//           const end = moment(maxDate);
//           const [employees] = await db
//             .promise()
//             .query(`SELECT id FROM employees`);

//           for (let emp of employees) {
//             let d = start.clone();
//             while (d.isSameOrBefore(end)) {
//               const date = d.format("YYYY-MM-DD");
//               const [check] = await db
//                 .promise()
//                 .query(
//                   `SELECT id FROM attendances WHERE employee_id=? AND attendance_date=?`,
//                   [emp.id, date],
//                 );
//               if (!check.length) {
//                 const isSunday = d.day() === 0;
//                 await db.promise().query(
//                   `INSERT INTO attendances
//                    (employee_id, attendance_date, clock_in, clock_out, total_work, overtime, attendance_status)
//                    VALUES (?, ?, ?, ?, ?, ?, ?)`,
//                   [
//                     emp.id,
//                     date,
//                     "00:00:00",
//                     "00:00:00",
//                     "00:00:00",
//                     "00:00:00",
//                     isSunday ? "weekoff" : "absent",
//                   ],
//                 );
//               }
//               d.add(1, "day");
//             }
//           }

//           return res.json({
//             success: true,
//             message: "Attendance + Dynamic Night Logic + Bonus ✅",
//           });
//         } catch (err) {
//           console.error(err);
//           res.status(500).json({ error: "DB error" });
//         }
//       });
//   } catch (err) {
//     res.status(500).json({ error: "Upload error" });
//   }
// };

// const mergeLogs = (logs) => {
//   if (!logs.length) return [];
//   let merged = [];

//   for (let i = 0; i < logs.length; i++) {
//     let curr = { ...logs[i] };
//     let next = logs[i + 1];

//     if (!next) {
//       merged.push(curr);
//       break;
//     }

//     let currOut = moment(curr.clock_out).valueOf();
//     let nextIn = moment(next.clock_in).valueOf();
//     let diff = (nextIn - currOut) / 60000;

//     if (diff <= 120) {
//       merged.push({
//         clock_in: curr.clock_in,
//         clock_out: next.clock_out,
//       });
//       i++;
//     } else {
//       merged.push(curr);
//     }
//   }

//   return merged;
// };

// export const uploadAttendance = async (req, res) => {
//   try {
//     if (!req.file) return res.status(400).json({ error: "No file uploaded" });

//     const formatTime = (t) => {
//       if (!t) return null;
//       let str = t.toString().trim();
//       if (str.includes(":")) return str;
//       let parts = str.split(".");
//       let h = parts[0] || "00";
//       let m = parts[1] || "00";
//       if (m.length === 1) m = m + "0";
//       return `${h.padStart(2, "0")}:${m.padStart(2, "0")}:00`;
//     };

//     const csvTimeToMin = (t) => {
//       if (!t || t.toString().trim() === "") return null;
//       const parts = t.toString().split(".");
//       const h = parseInt(parts[0]) || 0;
//       const m = parts[1] ? parseInt(parts[1].padEnd(2, "0").slice(0, 2)) : 0;
//       return h * 60 + m;
//     };

//     const formatMinutes = (min) => {
//       if (!min && min !== 0) return "00:00:00";
//       const h = Math.floor(min / 60);
//       const m = min % 60;
//       return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00`;
//     };

//     const timeStrToMin = (t) => {
//       if (!t) return 0;
//       const [h, m] = t.split(":").map(Number);
//       return h * 60 + (m || 0);
//     };

//     const filePath = req.file.path;
//     let results = [];

//     fs.createReadStream(filePath)
//       .pipe(csv())
//       .on("data", (d) => results.push(d))
//       .on("end", async () => {
//         try {
//           let minDate = null;
//           let maxDate = null;
//           const empCodes = new Set();

//           // ===== DATE RANGE =====
//           for (let row of results) {
//             const empCode = row["Emp code"];
//             const dateRaw = row["Att Date"];
//             if (!empCode || !dateRaw) continue;
//             const date = moment(dateRaw, "DD-MM-YYYY").format("YYYY-MM-DD");
//             if (!minDate || date < minDate) minDate = date;
//             if (!maxDate || date > maxDate) maxDate = date;
//             empCodes.add(empCode);
//           }

//           // ===== DELETE OLD =====
//           for (let code of empCodes) {
//             const [emp] = await db
//               .promise()
//               .query(
//                 `SELECT id FROM employees WHERE staff_id=? OR emp_id_m=?`,
//                 [code, code],
//               );
//             if (!emp.length) continue;
//             const empId = emp[0].id;
//             await db
//               .promise()
//               .query(
//                 `DELETE FROM attendance_logs WHERE employee_id=? AND DATE(clock_in) BETWEEN ? AND ?`,
//                 [empId, minDate, maxDate],
//               );
//             await db
//               .promise()
//               .query(
//                 `DELETE FROM attendances WHERE employee_id=? AND attendance_date BETWEEN ? AND ?`,
//                 [empId, minDate, maxDate],
//               );
//           }

//           // ===== INSERT LOGS =====
//           for (let row of results) {
//             const empCode = row["Emp code"];
//             const dateRaw = row["Att Date"];
//             const inRaw = row["In Time"];
//             const outRaw = row["Out Time"];
//             if (!empCode || !dateRaw) continue;

//             const [emp] = await db
//               .promise()
//               .query(
//                 `SELECT id FROM employees WHERE staff_id=? OR emp_id_m=?`,
//                 [empCode, empCode],
//               );
//             if (!emp.length) continue;

//             const empId = emp[0].id;
//             const date = moment(dateRaw, "DD-MM-YYYY").format("YYYY-MM-DD");

//             if (inRaw && outRaw) {
//               let inMoment = moment(`${date} ${formatTime(inRaw)}`);
//               let outMoment = moment(`${date} ${formatTime(outRaw)}`);
//               if (outMoment.isBefore(inMoment)) outMoment.add(1, "day");

//               await db.promise().query(
//                 `INSERT INTO attendance_logs (employee_id, attendance_date, clock_in, clock_out)
//                  VALUES (?, ?, ?, ?)`,
//                 [empId, date, inMoment.format(), outMoment.format()],
//               );
//             }
//           }

//           // ===== FETCH SHIFT RULES =====
//           const [shiftRules] = await db
//             .promise()
//             .query(`SELECT * FROM shift_bonus_rules`);

//           // Night rule DB se dynamic
//           const nightRule = shiftRules.find((r) => r.day_type === "Night");

//           // start_time: "20:00" → hour=20, min=0
//           const nightStartHour = nightRule
//             ? parseInt(nightRule.start_time.split(":")[0])
//             : 20;
//           const nightStartMin = nightRule
//             ? parseInt(nightRule.start_time.split(":")[1] || 0)
//             : 0;

//           // end_time: "07:59" → hour=7, min=59
//           const nightEndHour = nightRule
//             ? parseInt(nightRule.end_time.split(":")[0])
//             : 7;
//           const nightEndMin = nightRule
//             ? parseInt(nightRule.end_time.split(":")[1] || 59)
//             : 59;

//           const nightThresholdMin = nightRule
//             ? parseFloat(nightRule.min_hours) * 60
//             : 11 * 60;

//           // ===== NIGHT MINUTES — FIXED FUNCTION =====
//           // Window: attendanceDate 20:00 → next day 07:59
//           // KEY: sirf current date ke logs check karo
//           // Next day continuation logs (merged[1] etc) skip — wo apni date pe count honge
//           // Isse double counting zero aur 25 Apr jaisa bug fix
//           const getNightMinutesForDate = (mergedLogs, attendanceDate) => {
//             const currentDateStr = moment(attendanceDate).format("YYYY-MM-DD");

//             const windowStart = moment(attendanceDate)
//               .hours(nightStartHour)
//               .minutes(nightStartMin)
//               .seconds(0)
//               .milliseconds(0)
//               .valueOf();

//             const windowEnd = moment(attendanceDate)
//               .add(1, "day")
//               .hours(nightEndHour)
//               .minutes(nightEndMin)
//               .seconds(59)
//               .milliseconds(999)
//               .valueOf();

//             let totalNightMin = 0;

//             mergedLogs.forEach((l) => {
//               // ✅ Sirf current date ke logs — next day continuation skip
//               const logDate = moment(l.clock_in).format("YYYY-MM-DD");
//               if (logDate !== currentDateStr) return;

//               const logStart = moment(l.clock_in).valueOf();
//               const logEnd = moment(l.clock_out).valueOf();

//               const overlapStart = Math.max(logStart, windowStart);
//               const overlapEnd = Math.min(logEnd, windowEnd);

//               if (overlapEnd > overlapStart) {
//                 totalNightMin += (overlapEnd - overlapStart) / 60000;
//               }
//             });

//             return Math.round(totalNightMin);
//           };

//           // ===== BONUS CALCULATION =====
//           const calculateBonus = (
//             workMin,
//             type,
//             mergedLogs,
//             attendanceDate,
//           ) => {
//             if (!workMin) return "00:00:00";

//             const totalNightMin = getNightMinutesForDate(
//               mergedLogs,
//               attendanceDate,
//             );
//             const isNight = totalNightMin >= nightThresholdMin;

//             console.log(
//               `[BONUS] Date: ${attendanceDate} | Type: ${type} | WorkMin: ${workMin} | NightMin: ${totalNightMin} | isNight: ${isNight}`,
//             );

//             // Rule selection:
//             // Weekoff  → Sunday rules (Night override nahi hoga Sunday pe)
//             // Night    → isNight true AND General day
//             // General  → normal day, isNight false
//             let applicableRules = shiftRules.filter((r) => {
//               if (r.day_type === "Weekoff" && type === "Weekoff") return true;
//               if (r.day_type === "Night" && isNight && type !== "Weekoff")
//                 return true;
//               if (r.day_type === "General" && !isNight && type === "General")
//                 return true;
//               return false;
//             });

//             // WorkMin ke range mein best (highest min_hours) rule
//             let bestRule = null;
//             for (let r of applicableRules) {
//               const minH = parseFloat(r.min_hours) * 60;
//               const maxH = parseFloat(r.max_hours) * 60;
//               if (workMin >= minH && workMin <= maxH) {
//                 if (!bestRule || minH > parseFloat(bestRule.min_hours) * 60) {
//                   bestRule = r;
//                 }
//               }
//             }

//             console.log(
//               `[BONUS] bestRule: ${bestRule ? bestRule.rule_name : "NONE"} | bonus: ${
//                 bestRule ? bestRule.bonus_time : "00:00:00"
//               }`,
//             );

//             if (!bestRule) return "00:00:00";
//             return formatMinutes(timeStrToMin(bestRule.bonus_time));
//           };

//           // ===== BONUS MAP =====
//           const bonusMap = {};
//           for (let row of results) {
//             const empCode = row["Emp code"];
//             const dateRaw = row["Att Date"];
//             const dateWise = row["Date wise Work Hrs"];
//             if (!empCode || !dateRaw) continue;
//             const date = moment(dateRaw, "DD-MM-YYYY").format("YYYY-MM-DD");
//             const key = `${empCode}_${date}`;
//             if (!bonusMap[key]) {
//               bonusMap[key] = { empCode, date, min: 0 };
//             }
//             if (dateWise) {
//               bonusMap[key].min = csvTimeToMin(dateWise);
//             }
//           }

//           // ===== INSERT PRESENT =====
//           for (let key in bonusMap) {
//             const e = bonusMap[key];
//             const [emp] = await db
//               .promise()
//               .query(
//                 `SELECT id FROM employees WHERE staff_id=? OR emp_id_m=?`,
//                 [e.empCode, e.empCode],
//               );
//             if (!emp.length) continue;
//             const empId = emp[0].id;

//             // Current date ke logs
//             const [logs] = await db.promise().query(
//               `SELECT clock_in, clock_out FROM attendance_logs
//                WHERE employee_id=? AND attendance_date=? ORDER BY clock_in`,
//               [empId, e.date],
//             );

//             // Next day early morning logs
//             const nextDate = moment(e.date).add(1, "day").format("YYYY-MM-DD");
//             const nightEndTimeStr = `${String(nightEndHour).padStart(2, "0")}:${String(
//               nightEndMin,
//             ).padStart(2, "0")}:59`;

//             let nextDayLogs = [];
//             if (logs.length) {
//               const lastLog = logs[logs.length - 1];
//               const lastOutMoment = moment(lastLog.clock_out);
//               const lastOutHour = lastOutMoment.hours();
//               const lastOutDate = lastOutMoment.format("YYYY-MM-DD");

//               // Last checkout raat ke baad ya next day ka hai
//               const isLastOutInNight =
//                 lastOutHour >= nightStartHour || lastOutDate > e.date;

//               if (isLastOutInNight) {
//                 const [fetchedNextLogs] = await db.promise().query(
//                   `SELECT clock_in, clock_out FROM attendance_logs
//                    WHERE employee_id=?
//                      AND attendance_date=?
//                      AND TIME(clock_in) <= ?
//                    ORDER BY clock_in`,
//                   [empId, nextDate, nightEndTimeStr],
//                 );

//                 if (fetchedNextLogs.length) {
//                   const lastOutMs = moment(lastLog.clock_out).valueOf();
//                   const nextInMs = moment(
//                     fetchedNextLogs[0].clock_in,
//                   ).valueOf();
//                   const diffMin = (nextInMs - lastOutMs) / 60000;

//                   console.log(
//                     `[NEXTDAY] Date: ${e.date} | lastOut: ${lastLog.clock_out} | nextIn: ${fetchedNextLogs[0].clock_in} | diffMin: ${diffMin}`,
//                   );

//                   // 120 min se kam gap → same shift continuation
//                   if (diffMin <= 120) {
//                     nextDayLogs = fetchedNextLogs;
//                   }
//                 }
//               }
//             }

//             const combinedLogs = [...logs, ...nextDayLogs];
//             const mergedLogs = mergeLogs(combinedLogs);

//             console.log(
//               `[LOGS] Date: ${e.date} | currentLogs: ${logs.length} | nextDayLogs: ${nextDayLogs.length} | mergedLogs: ${mergedLogs.length}`,
//             );
//             mergedLogs.forEach((l, i) => {
//               console.log(
//                 `  merged[${i}]: ${moment(l.clock_in).format("DD-MM HH:mm")} → ${moment(
//                   l.clock_out,
//                 ).format("DD-MM HH:mm")}`,
//               );
//             });

//             let firstIn = "00:00:00";
//             let lastOut = "00:00:00";
//             if (logs.length) {
//               firstIn = logs[0].clock_in;
//               lastOut = logs[logs.length - 1].clock_out;
//             }

//             const hasLogs = logs.length > 0;
//             const isSunday = moment(e.date).day() === 0;
//             let status = "present";
//             let overtime = "00:00:00";

//             if (!hasLogs) {
//               status = isSunday ? "weekoff" : "absent";
//             } else {
//               const type = isSunday ? "Weekoff" : "General";
//               overtime = calculateBonus(e.min, type, mergedLogs, e.date);
//             }

//             await db.promise().query(
//               `INSERT INTO attendances
//                (employee_id, attendance_date, clock_in, clock_out, total_work, overtime, attendance_status)
//                VALUES (?, ?, ?, ?, ?, ?, ?)`,
//               [
//                 empId,
//                 e.date,
//                 firstIn,
//                 lastOut,
//                 formatMinutes(e.min),
//                 overtime,
//                 status,
//               ],
//             );
//           }

//           // ===== ABSENT + WEEKOFF =====
//           const start = moment(minDate);
//           const end = moment(maxDate);
//           const [employees] = await db
//             .promise()
//             .query(`SELECT id FROM employees`);

//           for (let emp of employees) {
//             let d = start.clone();
//             while (d.isSameOrBefore(end)) {
//               const date = d.format("YYYY-MM-DD");
//               const [check] = await db
//                 .promise()
//                 .query(
//                   `SELECT id FROM attendances WHERE employee_id=? AND attendance_date=?`,
//                   [emp.id, date],
//                 );
//               if (!check.length) {
//                 const isSunday = d.day() === 0;
//                 await db.promise().query(
//                   `INSERT INTO attendances
//                    (employee_id, attendance_date, clock_in, clock_out, total_work, overtime, attendance_status)
//                    VALUES (?, ?, ?, ?, ?, ?, ?)`,
//                   [
//                     emp.id,
//                     date,
//                     "00:00:00",
//                     "00:00:00",
//                     "00:00:00",
//                     "00:00:00",
//                     isSunday ? "weekoff" : "absent",
//                   ],
//                 );
//               }
//               d.add(1, "day");
//             }
//           }

//           return res.json({
//             success: true,
//             message: "Attendance uploaded successfully ✅",
//           });
//         } catch (err) {
//           console.error(err);
//           res.status(500).json({ error: "DB error" });
//         }
//       });
//   } catch (err) {
//     res.status(500).json({ error: "Upload error" });
//   }
// };

export const getMonthlyReport = async (req, res) => {
  try {
    console.log("📥 QUERY:", req.query);

    const { from_date, to_date, employee_id } = req.query;

    // ✅ VALIDATION
    if (!from_date || !to_date) {
      return res.status(400).json({
        error: "From date & To date required",
      });
    }

    // ================= QUERY =================
    let query = `
      SELECT
        e.id AS employee_id,
        e.staff_id,
        CONCAT(e.first_name, ' ', e.last_name) AS employee_name,

        -- ✅ CLEAN TIME FORMAT (NO .000000)
        TIME_FORMAT(
          SEC_TO_TIME(SUM(TIME_TO_SEC(IFNULL(a.total_work,'00:00:00')))),
          '%H:%i:%s'
        ) AS total_work,

        TIME_FORMAT(
          SEC_TO_TIME(SUM(TIME_TO_SEC(IFNULL(a.overtime,'00:00:00')))),
          '%H:%i:%s'
        ) AS total_bonus,

        SUM(CASE WHEN a.attendance_status = 'present' THEN 1 ELSE 0 END) AS present,
        SUM(CASE WHEN a.attendance_status = 'absent' THEN 1 ELSE 0 END) AS absent,
        SUM(CASE WHEN a.attendance_status = 'weekoff' THEN 1 ELSE 0 END) AS weekoff

      FROM attendances a
      JOIN employees e ON e.id = a.employee_id

      WHERE DATE(a.attendance_date) BETWEEN ? AND ?
    `;

    const params = [from_date, to_date];

    // ✅ OPTIONAL FILTER
    if (employee_id) {
      query += " AND a.employee_id = ?";
      params.push(employee_id);
    }

    query += `
      GROUP BY a.employee_id
      ORDER BY e.first_name ASC
    `;

    const [rows] = await db.promise().query(query, params);

    // ================= HELPER =================
    const toSec = (t) => {
      if (!t) return 0;
      const parts = t.split(":").map(Number);
      return parts[0] * 3600 + parts[1] * 60 + (parts[2] || 0);
    };

    const toTime = (sec) => {
      const h = Math.floor(sec / 3600);
      const m = Math.floor((sec % 3600) / 60);
      const s = sec % 60;

      return `${String(h).padStart(2, "0")}:${String(m).padStart(
        2,
        "0",
      )}:${String(s).padStart(2, "0")}`;
    };

    // ================= FINAL RESPONSE =================
    const finalData = rows.map((r) => {
      const work = r.total_work || "00:00:00";
      const bonus = r.total_bonus || "00:00:00";

      return {
        employee_id: r.employee_id,
        staff_id: r.staff_id,
        employee: r.employee_name,

        present: Number(r.present) || 0,
        absent: Number(r.absent) || 0,
        weekoff: Number(r.weekoff) || 0,

        total_work: work,
        total_bonus: bonus,

        // ✅ FINAL TIME SUM
        final_total: toTime(toSec(work) + toSec(bonus)),
      };
    });

    return res.json(finalData);
  } catch (err) {
    console.error("❌ RANGE REPORT ERROR:", err);
    return res.status(500).json({ error: "Server Error" });
  }
};

// export const uploadAttendance = async (req, res) => {
//   try {
//     if (!req.file) {
//       return res.status(400).json({ error: "No file uploaded" });
//     }

//     const formatTime = (t) => {
//       if (!t) return null;

//       let str = t.toString().trim();

//       if (str.includes(":")) return str;

//       let parts = str.split(".");

//       let h = parts[0] || "00";
//       let m = parts[1] || "00";

//       if (m.length === 1) m = m + "0";

//       return `${h.padStart(2, "0")}:${m.padStart(2, "0")}:00`;
//     };

//     const formatMinutes = (min) => {
//       if (!min && min !== 0) return "00:00:00";

//       const h = Math.floor(min / 60);
//       const m = min % 60;

//       return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00`;
//     };

//     const timeStrToMin = (t) => {
//       if (!t) return 0;

//       const [h, m] = t.split(":").map(Number);

//       return h * 60 + (m || 0);
//     };

//     // ===== MERGE LOGS =====

//     const mergeLogs = (logs) => {
//       if (!logs.length) return [];

//       let merged = [];
//       let current = { ...logs[0] };

//       for (let i = 1; i < logs.length; i++) {
//         let next = logs[i];

//         let currOut = moment(current.clock_out);
//         let nextIn = moment(next.clock_in);

//         let diff = nextIn.diff(currOut, "minutes");

//         if (diff <= 5) {
//           current.clock_out = next.clock_out;
//         } else {
//           merged.push(current);
//           current = { ...next };
//         }
//       }

//       merged.push(current);

//       return merged;
//     };

//     const minutesInWindow = (
//       logStart,
//       logEnd,
//       windowStart,
//       windowEnd,
//     ) => {
//       const start = Math.max(
//         logStart.getTime(),
//         windowStart.getTime(),
//       );

//       const end = Math.min(
//         logEnd.getTime(),
//         windowEnd.getTime(),
//       );

//       if (end <= start) return 0;

//       return (end - start) / 60000;
//     };

//     const filePath = req.file.path;

//     let results = [];

//     fs.createReadStream(filePath)
//       .pipe(csv())
//       .on("data", (d) => results.push(d))
//       .on("end", async () => {
//         try {

//           let minDate = null;
//           let maxDate = null;

//           const empCodes = new Set();

//           // ===== DATE RANGE =====

//           for (let row of results) {
//             const empCode = row["Emp code"];
//             const dateRaw = row["Att Date"];

//             if (!empCode || !dateRaw) continue;

//             const date = moment(
//               dateRaw,
//               "DD-MM-YYYY",
//             ).format("YYYY-MM-DD");

//             if (!minDate || date < minDate)
//               minDate = date;

//             if (!maxDate || date > maxDate)
//               maxDate = date;

//             empCodes.add(empCode);
//           }

//           // ===== DELETE OLD =====

//           for (let code of empCodes) {

//             const [emp] = await db
//               .promise()
//               .query(
//                 `SELECT id
//                  FROM employees
//                  WHERE staff_id=? OR emp_id_m=?`,
//                 [code, code],
//               );

//             if (!emp.length) continue;

//             const empId = emp[0].id;

//             await db.promise().query(
//               `DELETE FROM attendance_logs
//                WHERE employee_id=?
//                AND DATE(clock_in) BETWEEN ? AND ?`,
//               [empId, minDate, maxDate],
//             );

//             await db.promise().query(
//               `DELETE FROM attendances
//                WHERE employee_id=?
//                AND attendance_date BETWEEN ? AND ?`,
//               [empId, minDate, maxDate],
//             );
//           }

//           // ===== INSERT LOGS =====

//           for (let row of results) {

//             const empCode = row["Emp code"];
//             const dateRaw = row["Att Date"];
//             const inRaw = row["In Time"];
//             const outRaw = row["Out Time"];

//             if (!empCode || !dateRaw) continue;

//             const [emp] = await db
//               .promise()
//               .query(
//                 `SELECT id
//                  FROM employees
//                  WHERE staff_id=? OR emp_id_m=?`,
//                 [empCode, empCode],
//               );

//             if (!emp.length) continue;

//             const empId = emp[0].id;

//             const date = moment(
//               dateRaw,
//               "DD-MM-YYYY",
//             ).format("YYYY-MM-DD");

//             if (inRaw && outRaw) {

//               let inMoment = moment(
//                 `${date} ${formatTime(inRaw)}`
//               );

//               let outMoment = moment(
//                 `${date} ${formatTime(outRaw)}`
//               );

//               if (outMoment.diff(inMoment, "hours") < 0) {
//                 outMoment.add(1, "day");
//               }

//               await db.promise().query(
//                 `INSERT INTO attendance_logs
//                 (
//                   employee_id,
//                   attendance_date,
//                   clock_in,
//                   clock_out
//                 )
//                 VALUES (?, ?, ?, ?)`,
//                 [
//                   empId,
//                   date,
//                   inMoment.format(),
//                   outMoment.format(),
//                 ],
//               );
//             }
//           }

//           // ===== SHIFT RULES =====

//           const [shiftRules] = await db
//             .promise()
//             .query(`SELECT * FROM shift_bonus_rules`);

//           const nightRule = shiftRules.find(
//             (r) => r.day_type === "Night"
//           );

//           const nightStartHour = nightRule
//             ? parseInt(
//                 nightRule.start_time.split(":")[0]
//               )
//             : 20;

//           const nightEndHour = nightRule
//             ? (() => {
//                 const [h, m] =
//                   nightRule.end_time
//                     .split(":")
//                     .map(Number);

//                 return m > 0 ? h + 1 : h;
//               })()
//             : 8;

//           // ===== BONUS MAP =====

//           const bonusMap = {};

//           for (let row of results) {

//             const empCode = row["Emp code"];
//             const dateRaw = row["Att Date"];

//             if (!empCode || !dateRaw) continue;

//             const date = moment(
//               dateRaw,
//               "DD-MM-YYYY",
//             ).format("YYYY-MM-DD");

//             const key = `${empCode}_${date}`;

//             if (!bonusMap[key]) {
//               bonusMap[key] = {
//                 empCode,
//                 date,
//               };
//             }
//           }

//           // ===== DAY NIGHT CALC =====

//           const calculateActualWork = async (
//             empId,
//             date,
//           ) => {

//             const dayStart = moment(date)
//               .set({
//                 hour: nightEndHour,
//                 minute: 0,
//                 second: 0,
//                 millisecond: 0,
//               })
//               .toDate();

//             const dayEnd = moment(date)
//               .set({
//                 hour: nightStartHour,
//                 minute: 0,
//                 second: 0,
//                 millisecond: 0,
//               })
//               .toDate();

//             const nightStart = moment(date)
//               .set({
//                 hour: nightStartHour,
//                 minute: 0,
//                 second: 0,
//                 millisecond: 0,
//               })
//               .toDate();

//             const nightEnd = moment(date)
//               .add(1, "day")
//               .set({
//                 hour: nightEndHour,
//                 minute: 0,
//                 second: 0,
//                 millisecond: 0,
//               })
//               .toDate();

//             const nextDate = moment(date)
//               .add(1, "day")
//               .format("YYYY-MM-DD");

//             const [dayLogs] = await db.promise().query(
//               `SELECT clock_in, clock_out
//                FROM attendance_logs
//                WHERE employee_id = ?
//                AND attendance_date = ?
//                AND clock_in < ?
//                AND clock_out > ?
//                ORDER BY clock_in`,
//               [
//                 empId,
//                 date,
//                 moment(dayEnd).format(
//                   "YYYY-MM-DD HH:mm:ss"
//                 ),
//                 moment(dayStart).format(
//                   "YYYY-MM-DD HH:mm:ss"
//                 ),
//               ],
//             );

//             const [nightLogs] = await db.promise().query(
//               `SELECT clock_in, clock_out
//                FROM attendance_logs
//                WHERE employee_id = ?
//                AND attendance_date IN (?, ?)
//                AND clock_in < ?
//                AND clock_out > ?
//                ORDER BY clock_in`,
//               [
//                 empId,
//                 date,
//                 nextDate,
//                 moment(nightEnd).format(
//                   "YYYY-MM-DD HH:mm:ss"
//                 ),
//                 moment(nightStart).format(
//                   "YYYY-MM-DD HH:mm:ss"
//                 ),
//               ],
//             );

//             const mergedDay = mergeLogs(dayLogs);
//             const mergedNight = mergeLogs(nightLogs);

//             let dayMin = 0;

//             mergedDay.forEach((l) => {
//               dayMin += minutesInWindow(
//                 new Date(l.clock_in),
//                 new Date(l.clock_out),
//                 dayStart,
//                 dayEnd,
//               );
//             });

//             let nightMin = 0;

//             mergedNight.forEach((l) => {
//               nightMin += minutesInWindow(
//                 new Date(l.clock_in),
//                 new Date(l.clock_out),
//                 nightStart,
//                 nightEnd,
//               );
//             });

//             dayMin = Math.round(dayMin);
//             nightMin = Math.round(nightMin);

//             return {
//               dayMin,
//               nightMin,
//             };
//           };

//           // ===== BONUS FUNCTION =====

//           const calculateBonus = (
//             workMin,
//             type,
//             isNight,
//             shiftWindowMin,
//           ) => {

//             const minutesForRule = isNight
//               ? shiftWindowMin
//               : workMin;

//             if (!minutesForRule)
//               return "00:00:00";

//             let applicableRules =
//               shiftRules.filter((r) => {

//                 if (
//                   r.day_type === "Weekoff" &&
//                   type === "Weekoff"
//                 )
//                   return true;

//                 if (
//                   r.day_type === "Night" &&
//                   isNight
//                 )
//                   return true;

//                 if (
//                   r.day_type === "General" &&
//                   !isNight &&
//                   type === "General"
//                 )
//                   return true;

//                 return false;
//               });

//             let bestRule = null;

//             for (let r of applicableRules) {

//               const minH =
//                 parseFloat(r.min_hours) * 60;

//               const maxH =
//                 parseFloat(r.max_hours) * 60;

//               if (
//                 minutesForRule >= minH &&
//                 minutesForRule <= maxH
//               ) {
//                 if (
//                   !bestRule ||
//                   minH >
//                     parseFloat(
//                       bestRule.min_hours
//                     ) *
//                       60
//                 ) {
//                   bestRule = r;
//                 }
//               }
//             }

//             if (!bestRule)
//               return "00:00:00";

//             return formatMinutes(
//               timeStrToMin(
//                 bestRule.bonus_time
//               )
//             );
//           };

//           // ===== INSERT ATTENDANCE =====

//           const sortedKeys = Object.keys(
//             bonusMap
//           ).sort((a, b) =>
//             bonusMap[a].date.localeCompare(
//               bonusMap[b].date
//             )
//           );

//           for (let key of sortedKeys) {

//             const e = bonusMap[key];

//             const [emp] = await db
//               .promise()
//               .query(
//                 `SELECT id
//                  FROM employees
//                  WHERE staff_id=? OR emp_id_m=?`,
//                 [e.empCode, e.empCode],
//               );

//             if (!emp.length) continue;

//             const empId = emp[0].id;

//             const [logs] = await db.promise().query(
//               `SELECT clock_in, clock_out
//                FROM attendance_logs
//                WHERE employee_id=?
//                AND attendance_date=?
//                ORDER BY clock_in`,
//               [empId, e.date],
//             );

//             let firstIn = "00:00:00";
//             let lastOut = "00:00:00";

//             if (logs.length) {
//               firstIn = logs[0].clock_in;
//               lastOut =
//                 logs[logs.length - 1].clock_out;
//             }

//             const hasLogs = logs.length > 0;

//             const isSunday =
//               moment(e.date).day() === 0;

//             let status = "present";

//             let overtime = "00:00:00";

//             let dayWork = "00:00:00";
//             let nightWork = "00:00:00";

//             let actualMin = 0;

//             if (!hasLogs) {

//               status = isSunday
//                 ? "weekoff"
//                 : "absent";

//             } else {

//               // ===== DAY NIGHT WORK =====

//               const { dayMin, nightMin } =
//                 await calculateActualWork(
//                   empId,
//                   e.date,
//                 );

//               dayWork =
//                 formatMinutes(dayMin);

//               nightWork =
//                 formatMinutes(nightMin);

//               // ===== EXACT CSV TOTAL =====

//               logs.forEach((l) => {

//                 const inTime = moment(
//                   l.clock_in
//                 );

//                 const outTime = moment(
//                   l.clock_out
//                 );

//                 actualMin += outTime.diff(
//                   inTime,
//                   "minutes"
//                 );
//               });

//               // ===== BONUS =====

//               const nightThresholdMin =
//                 nightRule
//                   ? parseFloat(
//                       nightRule.min_hours
//                     ) * 60
//                   : 11 * 60;

//               const isNight =
//                 nightMin >=
//                 nightThresholdMin;

//               const type = isSunday
//                 ? "Weekoff"
//                 : "General";

//               overtime = calculateBonus(
//                 actualMin,
//                 type,
//                 isNight,
//                 nightMin,
//               );
//             }

//             await db.promise().query(
//               `INSERT INTO attendances
//               (
//                 employee_id,
//                 attendance_date,
//                 clock_in,
//                 clock_out,
//                 total_work,
//                 overtime,
//                 attendance_status,
//                 day_work,
//                 night_work
//               )
//               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
//               [
//                 empId,
//                 e.date,
//                 firstIn,
//                 lastOut,
//                 formatMinutes(actualMin),
//                 overtime,
//                 status,
//                 dayWork,
//                 nightWork,
//               ],
//             );
//           }

//           return res.json({
//             success: true,
//             message:
//               "Attendance uploaded successfully ✅",
//           });

//         } catch (err) {

//           console.error(err);

//           return res.status(500).json({
//             error: "DB error",
//           });
//         }
//       });

//   } catch (err) {

//     console.error(err);

//     return res.status(500).json({
//       error: "Upload error",
//     });
//   }
// };

export const uploadAttendance1 = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded" });
    }

    const formatTime = (t) => {
      if (!t) return null;
      let str = t.toString().trim();
      if (str.includes(":")) return str;
      let parts = str.split(".");
      let h = parts[0] || "00";
      let m = parts[1] || "00";
      if (m.length === 1) m = m + "0";
      return `${h.padStart(2, "0")}:${m.padStart(2, "0")}:00`;
    };

    const formatMinutes = (min) => {
      if (!min && min !== 0) return "00:00:00";
      const h = Math.floor(min / 60);
      const m = min % 60;
      return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00`;
    };

    const timeStrToMin = (t) => {
      if (!t) return 0;
      const [h, m] = t.split(":").map(Number);
      return h * 60 + (m || 0);
    };

    const mergeLogs = (logs) => {
      if (!logs.length) return [];
      let merged = [];
      let current = { ...logs[0] };
      for (let i = 1; i < logs.length; i++) {
        let next = logs[i];
        let currOut = moment(current.clock_out);
        let nextIn = moment(next.clock_in);
        let diff = nextIn.diff(currOut, "minutes");
        if (diff <= 5) {
          current.clock_out = next.clock_out;
        } else {
          merged.push(current);
          current = { ...next };
        }
      }
      merged.push(current);
      return merged;
    };

    const minutesInWindow = (logStart, logEnd, windowStart, windowEnd) => {
      const start = Math.max(logStart.getTime(), windowStart.getTime());
      const end = Math.min(logEnd.getTime(), windowEnd.getTime());
      if (end <= start) return 0;
      return (end - start) / 60000;
    };

    const filePath = req.file.path;
    let results = [];

    fs.createReadStream(filePath)
      .pipe(csv())
      .on("data", (d) => results.push(d))
      .on("end", async () => {
        try {
          let minDate = null;
          let maxDate = null;
          const empCodes = new Set();

          // ===== DATE RANGE =====
          for (let row of results) {
            const empCode = row["Emp code"];
            const dateRaw = row["Att Date"];
            if (!empCode || !dateRaw) continue;
            const date = moment(dateRaw, "DD-MM-YYYY").format("YYYY-MM-DD");
            if (!minDate || date < minDate) minDate = date;
            if (!maxDate || date > maxDate) maxDate = date;
            empCodes.add(empCode);
          }

          // ===== DELETE OLD =====
          for (let code of empCodes) {
            const [emp] = await db
              .promise()
              .query(
                `SELECT id FROM employees WHERE staff_id=? OR emp_id_m=?`,
                [code, code],
              );
            if (!emp.length) continue;
            const empId = emp[0].id;
            await db
              .promise()
              .query(
                `DELETE FROM attendance_logs WHERE employee_id=? AND DATE(clock_in) BETWEEN ? AND ?`,
                [empId, minDate, maxDate],
              );
            await db
              .promise()
              .query(
                `DELETE FROM attendances WHERE employee_id=? AND attendance_date BETWEEN ? AND ?`,
                [empId, minDate, maxDate],
              );
          }

          // ===== INSERT LOGS =====
          for (let row of results) {
            const empCode = row["Emp code"];
            const dateRaw = row["Att Date"];
            const inRaw = row["In Time"];
            const outRaw = row["Out Time"];
            if (!empCode || !dateRaw) continue;

            const [emp] = await db
              .promise()
              .query(
                `SELECT id FROM employees WHERE staff_id=? OR emp_id_m=?`,
                [empCode, empCode],
              );
            if (!emp.length) continue;

            const empId = emp[0].id;
            const date = moment(dateRaw, "DD-MM-YYYY").format("YYYY-MM-DD");

            if (inRaw && outRaw) {
              let inMoment = moment(`${date} ${formatTime(inRaw)}`);
              let outMoment = moment(`${date} ${formatTime(outRaw)}`);
              if (outMoment.diff(inMoment, "hours") < 0) {
                outMoment.add(1, "day");
              }
              await db
                .promise()
                .query(
                  `INSERT INTO attendance_logs (employee_id, attendance_date, clock_in, clock_out) VALUES (?, ?, ?, ?)`,
                  [empId, date, inMoment.format(), outMoment.format()],
                );
            }
          }

          // ===== SHIFT RULES =====
          const [shiftRules] = await db
            .promise()
            .query(`SELECT * FROM shift_bonus_rules`);

          const nightRule = shiftRules.find((r) => r.day_type === "Night");

          const nightStartHour = nightRule
            ? parseInt(nightRule.start_time.split(":")[0])
            : 20;

          const nightEndHour = nightRule
            ? (() => {
                const [h, m] = nightRule.end_time.split(":").map(Number);
                return m > 0 ? h + 1 : h;
              })()
            : 8;

          // ===== BONUS MAP =====
          const bonusMap = {};
          for (let row of results) {
            const empCode = row["Emp code"];
            const dateRaw = row["Att Date"];
            if (!empCode || !dateRaw) continue;
            const date = moment(dateRaw, "DD-MM-YYYY").format("YYYY-MM-DD");
            const key = `${empCode}_${date}`;
            if (!bonusMap[key]) {
              bonusMap[key] = { empCode, date };
            }
          }

          // ===== DAY NIGHT CALC =====
          const calculateActualWork = async (empId, date) => {
            const dayStart = moment(date)
              .set({ hour: nightEndHour, minute: 0, second: 0, millisecond: 0 })
              .toDate();
            const dayEnd = moment(date)
              .set({
                hour: nightStartHour,
                minute: 0,
                second: 0,
                millisecond: 0,
              })
              .toDate();
            const nightStart = moment(date)
              .set({
                hour: nightStartHour,
                minute: 0,
                second: 0,
                millisecond: 0,
              })
              .toDate();
            const nightEnd = moment(date)
              .add(1, "day")
              .set({ hour: nightEndHour, minute: 0, second: 0, millisecond: 0 })
              .toDate();
            const nextDate = moment(date).add(1, "day").format("YYYY-MM-DD");

            const [dayLogs] = await db.promise().query(
              `SELECT clock_in, clock_out FROM attendance_logs
               WHERE employee_id = ? AND attendance_date = ?
               AND clock_in < ? AND clock_out > ?
               ORDER BY clock_in`,
              [
                empId,
                date,
                moment(dayEnd).format("YYYY-MM-DD HH:mm:ss"),
                moment(dayStart).format("YYYY-MM-DD HH:mm:ss"),
              ],
            );

            const [nightLogs] = await db.promise().query(
              `SELECT clock_in, clock_out FROM attendance_logs
               WHERE employee_id = ? AND attendance_date IN (?, ?)
               AND clock_in < ? AND clock_out > ?
               ORDER BY clock_in`,
              [
                empId,
                date,
                nextDate,
                moment(nightEnd).format("YYYY-MM-DD HH:mm:ss"),
                moment(nightStart).format("YYYY-MM-DD HH:mm:ss"),
              ],
            );

            const mergedDay = mergeLogs(dayLogs);
            const mergedNight = mergeLogs(nightLogs);

            let dayMin = 0;
            mergedDay.forEach((l) => {
              dayMin += minutesInWindow(
                new Date(l.clock_in),
                new Date(l.clock_out),
                dayStart,
                dayEnd,
              );
            });

            let nightMin = 0;
            mergedNight.forEach((l) => {
              nightMin += minutesInWindow(
                new Date(l.clock_in),
                new Date(l.clock_out),
                nightStart,
                nightEnd,
              );
            });

            return {
              dayMin,
              nightMin,
            };
          };

          // ===== BONUS FUNCTION =====
          const calculateBonus = (
            bonusMin, // dayMin + nightMin (window-clipped)
            type,
            isNight,
            nightMin,
            dayMin,
          ) => {
            // Sunday = dayMin, Night = nightMin, General = bonusMin
            let minutesForRule;
            if (isNight) {
              minutesForRule = nightMin;
            } else if (type === "Weekoff") {
              minutesForRule = dayMin;
            } else {
              minutesForRule = bonusMin;
            }

            if (!minutesForRule) return "00:00:00";

            let applicableRules = shiftRules.filter((r) => {
              if (r.day_type === "Weekoff" && type === "Weekoff") return true;
              if (r.day_type === "Night" && isNight) return true;
              if (r.day_type === "General" && !isNight && type === "General")
                return true;
              return false;
            });

            let bestRule = null;
            for (let r of applicableRules) {
              const minH = parseFloat(r.min_hours) * 60;
              const maxH = parseFloat(r.max_hours) * 60;
              if (minutesForRule >= minH && minutesForRule <= maxH) {
                if (!bestRule || minH > parseFloat(bestRule.min_hours) * 60) {
                  bestRule = r;
                }
              }
            }

            if (!bestRule) return "00:00:00";
            return formatMinutes(timeStrToMin(bestRule.bonus_time));
          };

          // ===== INSERT ATTENDANCE =====
          const sortedKeys = Object.keys(bonusMap).sort((a, b) =>
            bonusMap[a].date.localeCompare(bonusMap[b].date),
          );

          for (let key of sortedKeys) {
            const e = bonusMap[key];

            const [emp] = await db
              .promise()
              .query(
                `SELECT id FROM employees WHERE staff_id=? OR emp_id_m=?`,
                [e.empCode, e.empCode],
              );
            if (!emp.length) continue;

            const empId = emp[0].id;

            const [logs] = await db.promise().query(
              `SELECT clock_in, clock_out FROM attendance_logs
               WHERE employee_id=? AND attendance_date=?
               ORDER BY clock_in`,
              [empId, e.date],
            );

            let firstIn = "00:00:00";
            let lastOut = "00:00:00";
            if (logs.length) {
              firstIn = logs[0].clock_in;
              lastOut = logs[logs.length - 1].clock_out;
            }

            const hasLogs = logs.length > 0;
            const isSunday = moment(e.date).day() === 0;

            let status = "present";
            let overtime = "00:00:00";
            let dayWork = "00:00:00";
            let nightWork = "00:00:00";
            let actualMin = 0;

            if (!hasLogs) {
              status = isSunday ? "weekoff" : "absent";
            } else {
              // ===== DAY NIGHT WORK =====
              const { dayMin, nightMin } = await calculateActualWork(
                empId,
                e.date,
              );

              dayWork = formatMinutes(dayMin);
              nightWork = formatMinutes(nightMin);

              // ===== ACTUAL TOTAL (DB ke liye) =====
              logs.forEach((l) => {
                const inTime = moment(l.clock_in);
                const outTime = moment(l.clock_out);
                actualMin += outTime.diff(inTime, "minutes");
              });

              // ===== BONUS =====
              const nightThresholdMin = nightRule
                ? parseFloat(nightRule.min_hours) * 60
                : 11 * 60;

              const isNight = nightMin >= nightThresholdMin;
              const type = isSunday ? "Weekoff" : "General";

              // ✅ bonusMin = sirf window-clipped minutes, DB actualMin alag
              const bonusMin = dayMin + nightMin;

              overtime = calculateBonus(
                bonusMin,
                type,
                isNight,
                nightMin,
                dayMin,
              );
            }

            await db.promise().query(
              `INSERT INTO attendances
              (employee_id, attendance_date, clock_in, clock_out, total_work, overtime, attendance_status, day_work, night_work)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              [
                empId,
                e.date,
                firstIn,
                lastOut,
                formatMinutes(actualMin),
                overtime,
                status,
                dayWork,
                nightWork,
              ],
            );
          }

          return res.json({
            success: true,
            message: "Attendance uploaded successfully ✅",
          });
        } catch (err) {
          console.error(err);
          return res.status(500).json({ error: "DB error" });
        }
      });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Upload error" });
  }
};

// export const uploadAttendance = async (req, res) => {
//   try {
//     if (!req.file) {
//       return res.status(400).json({ error: "No file uploaded" });
//     }

//     const formatTime = (t) => {
//       if (!t) return null;
//       let str = t.toString().trim();
//       if (str.includes(":")) return str;
//       let parts = str.split(".");
//       let h = parts[0] || "00";
//       let m = parts[1] || "00";
//       if (m.length === 1) m = m + "0";
//       return `${h.padStart(2, "0")}:${m.padStart(2, "0")}:00`;
//     };

//     const formatMinutes = (min) => {
//       if (!min && min !== 0) return "00:00:00";
//       const h = Math.floor(min / 60);
//       const m = min % 60;
//       return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00`;
//     };

//     const timeStrToMin = (t) => {
//       if (!t) return 0;
//       const [h, m] = t.split(":").map(Number);
//       return h * 60 + (m || 0);
//     };

//     const mergeLogs = (logs) => {
//       if (!logs.length) return [];
//       let merged = [];
//       let current = { ...logs[0] };
//       for (let i = 1; i < logs.length; i++) {
//         let next = logs[i];
//         let currOut = moment(current.clock_out);
//         let nextIn = moment(next.clock_in);
//         let diff = nextIn.diff(currOut, "minutes");
//         if (diff <= 5) {
//           current.clock_out = next.clock_out;
//         } else {
//           merged.push(current);
//           current = { ...next };
//         }
//       }
//       merged.push(current);
//       return merged;
//     };

//     const minutesInWindow = (logStart, logEnd, windowStart, windowEnd) => {
//       const start = Math.max(logStart.getTime(), windowStart.getTime());
//       const end = Math.min(logEnd.getTime(), windowEnd.getTime());
//       if (end <= start) return 0;
//       return (end - start) / 60000;
//     };

//     const filePath = req.file.path;
//     let results = [];

//     fs.createReadStream(filePath)
//       .pipe(csv())
//       .on("data", (d) => results.push(d))
//       .on("end", async () => {
//         try {
//           let minDate = null;
//           let maxDate = null;
//           const empCodes = new Set();

//           // ===== DATE RANGE =====
//           for (let row of results) {
//             const empCode = row["Emp code"];
//             const dateRaw = row["Att Date"];
//             if (!empCode || !dateRaw) continue;
//             const date = moment(dateRaw, "DD-MM-YYYY").format("YYYY-MM-DD");
//             if (!minDate || date < minDate) minDate = date;
//             if (!maxDate || date > maxDate) maxDate = date;
//             empCodes.add(empCode);
//           }

//           // ===== DELETE OLD =====
//           for (let code of empCodes) {
//             const [emp] = await db
//               .promise()
//               .query(
//                 `SELECT id FROM employees WHERE staff_id=? OR emp_id_m=?`,
//                 [code, code],
//               );
//             if (!emp.length) continue;
//             const empId = emp[0].id;
//             await db
//               .promise()
//               .query(
//                 `DELETE FROM attendance_logs WHERE employee_id=? AND DATE(clock_in) BETWEEN ? AND ?`,
//                 [empId, minDate, maxDate],
//               );
//             await db
//               .promise()
//               .query(
//                 `DELETE FROM attendances WHERE employee_id=? AND attendance_date BETWEEN ? AND ?`,
//                 [empId, minDate, maxDate],
//               );
//           }

//           // ===== INSERT LOGS =====
//           for (let row of results) {
//             const empCode = row["Emp code"];
//             const dateRaw = row["Att Date"];
//             const inRaw = row["In Time"];
//             const outRaw = row["Out Time"];
//             if (!empCode || !dateRaw) continue;

//             const [emp] = await db
//               .promise()
//               .query(
//                 `SELECT id FROM employees WHERE staff_id=? OR emp_id_m=?`,
//                 [empCode, empCode],
//               );
//             if (!emp.length) continue;

//             const empId = emp[0].id;
//             const date = moment(dateRaw, "DD-MM-YYYY").format("YYYY-MM-DD");

//             if (inRaw && outRaw) {
//               let inMoment = moment(`${date} ${formatTime(inRaw)}`);
//               let outMoment = moment(`${date} ${formatTime(outRaw)}`);
//               if (outMoment.diff(inMoment, "hours") < 0) {
//                 outMoment.add(1, "day");
//               }
//               await db
//                 .promise()
//                 .query(
//                   `INSERT INTO attendance_logs (employee_id, attendance_date, clock_in, clock_out) VALUES (?, ?, ?, ?)`,
//                   [empId, date, inMoment.format(), outMoment.format()],
//                 );
//             }
//           }

//           // ===== SHIFT RULES =====
//           const [shiftRules] = await db
//             .promise()
//             .query(`SELECT * FROM shift_bonus_rules`);

//           const nightRule = shiftRules.find((r) => r.day_type === "Night");

//           const nightStartHour = nightRule
//             ? parseInt(nightRule.start_time.split(":")[0])
//             : 20;

//           const nightEndHour = nightRule
//             ? (() => {
//                 const [h, m] = nightRule.end_time.split(":").map(Number);
//                 return m > 0 ? h + 1 : h;
//               })()
//             : 8;

//           // ===== BONUS MAP =====
//           const bonusMap = {};
//           for (let row of results) {
//             const empCode = row["Emp code"];
//             const dateRaw = row["Att Date"];
//             if (!empCode || !dateRaw) continue;
//             const date = moment(dateRaw, "DD-MM-YYYY").format("YYYY-MM-DD");
//             const key = `${empCode}_${date}`;
//             if (!bonusMap[key]) {
//               bonusMap[key] = { empCode, date };
//             }
//           }

//           // ===== DAY NIGHT CALC =====
//           const calculateActualWork = async (empId, date) => {
//             // ===== FULL DAY =====
//             const dayStart = moment(date).startOf("day").toDate();

//             const dayEnd = moment(date).endOf("day").toDate();

//             // ===== SATURDAY CHECK =====
//             const isSaturday = moment(date).day() === 6;

//             // ===== NIGHT WINDOW =====
//             const nightStart = moment(date)
//               .set({
//                 hour: nightStartHour,
//                 minute: 0,
//                 second: 0,
//                 millisecond: 0,
//               })
//               .toDate();

//             // Saturday:
//             // 08 PM → 11:59 PM
//             //
//             // Other Days:
//             // 08 PM → Next Day 08 AM
//             const nightEnd = isSaturday
//               ? moment(date).endOf("day").toDate()
//               : moment(date)
//                   .add(1, "day")
//                   .set({
//                     hour: nightEndHour,
//                     minute: 0,
//                     second: 0,
//                     millisecond: 0,
//                   })
//                   .toDate();

//             const nextDate = moment(date).add(1, "day").format("YYYY-MM-DD");

//             // ===== DAY LOGS =====
//             const [dayLogs] = await db.promise().query(
//               `SELECT clock_in, clock_out FROM attendance_logs
//      WHERE employee_id = ?
//      AND attendance_date = ?
//      AND clock_in < ?
//      AND clock_out > ?
//      ORDER BY clock_in`,
//               [
//                 empId,
//                 date,
//                 moment(dayEnd).format("YYYY-MM-DD HH:mm:ss"),
//                 moment(dayStart).format("YYYY-MM-DD HH:mm:ss"),
//               ],
//             );

//             // ===== NIGHT LOGS =====
//             const [nightLogs] = await db.promise().query(
//               `SELECT clock_in, clock_out FROM attendance_logs
//      WHERE employee_id = ?
//      AND attendance_date IN (?, ?)
//      AND clock_in < ?
//      AND clock_out > ?
//      ORDER BY clock_in`,
//               [
//                 empId,
//                 date,
//                 nextDate,
//                 moment(nightEnd).format("YYYY-MM-DD HH:mm:ss"),
//                 moment(nightStart).format("YYYY-MM-DD HH:mm:ss"),
//               ],
//             );

//             // ===== MERGE =====
//             const mergedDay = mergeLogs(dayLogs);
//             const mergedNight = mergeLogs(nightLogs);

//             // ===== DAY MIN =====
//             let dayMin = 0;

//             mergedDay.forEach((l) => {
//               dayMin += minutesInWindow(
//                 new Date(l.clock_in),
//                 new Date(l.clock_out),
//                 dayStart,
//                 dayEnd,
//               );
//             });

//             // ===== NIGHT MIN =====
//             let nightMin = 0;

//             mergedNight.forEach((l) => {
//               nightMin += minutesInWindow(
//                 new Date(l.clock_in),
//                 new Date(l.clock_out),
//                 nightStart,
//                 nightEnd,
//               );
//             });

//             return {
//               dayMin: Math.round(dayMin),
//               nightMin: Math.round(nightMin),
//             };
//           };

//           // ===== BONUS FUNCTION =====
//           const calculateBonus = (
//             // bonusMin,  // dayMin + nightMin (window-clipped)
//             type,
//             isNight,
//             nightMin,
//             dayMin,
//           ) => {
//             // Sunday = dayMin, Night = nightMin, General = bonusMin
//             let minutesForRule;
//             if (isNight) {
//               minutesForRule = nightMin;
//             } else if (type === "Weekoff") {
//               minutesForRule = dayMin;
//             } else {
//               minutesForRule = dayMin;
//             }

//             if (!minutesForRule) return "00:00:00";

//             let applicableRules = shiftRules.filter((r) => {
//               if (r.day_type === "Weekoff" && type === "Weekoff") return true;
//               if (r.day_type === "Night" && isNight) return true;
//               if (r.day_type === "General" && !isNight && type === "General")
//                 return true;
//               return false;
//             });

//             let bestRule = null;
//             for (let r of applicableRules) {
//               const minH = parseFloat(r.min_hours) * 60;
//               const maxH = parseFloat(r.max_hours) * 60;
//               if (minutesForRule >= minH && minutesForRule <= maxH) {
//                 if (!bestRule || minH > parseFloat(bestRule.min_hours) * 60) {
//                   bestRule = r;
//                 }
//               }
//             }

//             if (!bestRule) return "00:00:00";
//             return formatMinutes(timeStrToMin(bestRule.bonus_time));
//           };

//           // ===== INSERT ATTENDANCE =====
//           const sortedKeys = Object.keys(bonusMap).sort((a, b) =>
//             bonusMap[a].date.localeCompare(bonusMap[b].date),
//           );

//           for (let key of sortedKeys) {
//             const e = bonusMap[key];

//             const [emp] = await db
//               .promise()
//               .query(
//                 `SELECT id FROM employees WHERE staff_id=? OR emp_id_m=?`,
//                 [e.empCode, e.empCode],
//               );
//             if (!emp.length) continue;

//             const empId = emp[0].id;

//             const [logs] = await db.promise().query(
//               `SELECT clock_in, clock_out FROM attendance_logs
//                WHERE employee_id=? AND attendance_date=?
//                ORDER BY clock_in`,
//               [empId, e.date],
//             );

//             let firstIn = "00:00:00";
//             let lastOut = "00:00:00";
//             if (logs.length) {
//               firstIn = logs[0].clock_in;
//               lastOut = logs[logs.length - 1].clock_out;
//             }

//             const hasLogs = logs.length > 0;
//             const isSunday = moment(e.date).day() === 0;

//             let status = "present";
//             let overtime = "00:00:00";
//             let dayWork = "00:00:00";
//             let nightWork = "00:00:00";
//             let actualMin = 0;

//             if (!hasLogs) {
//               status = isSunday ? "weekoff" : "absent";
//             } else {
//               // ===== DAY NIGHT WORK =====
//               // ===== DAY NIGHT WORK =====
//               const { dayMin, nightMin } = await calculateActualWork(
//                 empId,
//                 e.date,
//               );

//               // ===== ACTUAL TOTAL (DB ke liye) =====
//               logs.forEach((l) => {
//                 const inTime = moment(l.clock_in);
//                 const outTime = moment(l.clock_out);

//                 actualMin += outTime.diff(inTime, "minutes");
//               });

//               // ===== NIGHT RULE CHECK =====
//               const nightThresholdMin = nightRule
//                 ? parseFloat(nightRule.min_hours) * 60
//                 : 11 * 60;

//               const isNight = nightMin >= nightThresholdMin;

//               // ===== DAY / NIGHT DISPLAY =====
//               if (isNight) {
//                 // Night rule apply
//                 // Day hours me se night hours remove
//                 dayWork = formatMinutes(Math.max(dayMin - nightMin, 0));

//                 nightWork = formatMinutes(nightMin);
//               } else {
//                 // General shift
//                 // Full work day me hi count hoga
//                 dayWork = formatMinutes(dayMin);

//                 // Night separate nahi dikhana
//                 nightWork = "00:00:00";
//               }

//               // ===== BONUS =====
//               const type = isSunday ? "Weekoff" : "General";

//               overtime = calculateBonus(type, isNight, nightMin, dayMin);
//             }

//             await db.promise().query(
//               `INSERT INTO attendances
//               (employee_id, attendance_date, clock_in, clock_out, total_work, overtime, attendance_status, day_work, night_work)
//               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
//               [
//                 empId,
//                 e.date,
//                 firstIn,
//                 lastOut,
//                 formatMinutes(actualMin),
//                 overtime,
//                 status,
//                 dayWork,
//                 nightWork,
//               ],
//             );
//           }

//           return res.json({
//             success: true,
//             message: "Attendance uploaded successfully ✅",
//           });
//         } catch (err) {
//           console.error(err);
//           return res.status(500).json({ error: "DB error" });
//         }
//       });
//   } catch (err) {
//     console.error(err);
//     return res.status(500).json({ error: "Upload error" });
//   }
// };

export const uploadAttendancelatest = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded" });
    }

    const formatTime = (t) => {
      if (!t) return null;
      let str = t.toString().trim();
      if (str.includes(":")) return str;
      let parts = str.split(".");
      let h = parts[0] || "00";
      let m = parts[1] || "00";
      if (m.length === 1) m = m + "0";
      return `${h.padStart(2, "0")}:${m.padStart(2, "0")}:00`;
    };

    const formatMinutes = (min) => {
      if (!min && min !== 0) return "00:00:00";
      const h = Math.floor(min / 60);
      const m = min % 60;
      return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00`;
    };

    const timeStrToMin = (t) => {
      if (!t) return 0;
      const [h, m] = t.split(":").map(Number);
      return h * 60 + (m || 0);
    };

    const mergeLogs = (logs) => {
      if (!logs.length) return [];
      let merged = [];
      let current = { ...logs[0] };
      for (let i = 1; i < logs.length; i++) {
        let next = logs[i];
        let currOut = moment(current.clock_out);
        let nextIn = moment(next.clock_in);
        let diff = nextIn.diff(currOut, "minutes");
        if (diff <= 5) {
          current.clock_out = next.clock_out;
        } else {
          merged.push(current);
          current = { ...next };
        }
      }
      merged.push(current);
      return merged;
    };

    const minutesInWindow = (logStart, logEnd, windowStart, windowEnd) => {
      const start = Math.max(logStart.getTime(), windowStart.getTime());
      const end = Math.min(logEnd.getTime(), windowEnd.getTime());
      if (end <= start) return 0;
      return (end - start) / 60000;
    };

    const filePath = req.file.path;
    let results = [];

    fs.createReadStream(filePath)
      .pipe(csv())
      .on("data", (d) => results.push(d))
      .on("end", async () => {
        try {
          let minDate = null;
          let maxDate = null;
          const empCodes = new Set();

          // ===== DATE RANGE =====
          for (let row of results) {
            const empCode = row["Emp code"];
            const dateRaw = row["Att Date"];
            if (!empCode || !dateRaw) continue;
            const date = moment(dateRaw, "DD-MM-YYYY").format("YYYY-MM-DD");
            if (!minDate || date < minDate) minDate = date;
            if (!maxDate || date > maxDate) maxDate = date;
            empCodes.add(empCode);
          }

          // ===== DELETE OLD =====
          for (let code of empCodes) {
            const [emp] = await db
              .promise()
              .query(
                `SELECT id FROM employees WHERE staff_id=? OR emp_id_m=?`,
                [code, code],
              );
            if (!emp.length) continue;
            const empId = emp[0].id;
            await db
              .promise()
              .query(
                `DELETE FROM attendance_logs WHERE employee_id=? AND DATE(clock_in) BETWEEN ? AND ?`,
                [empId, minDate, maxDate],
              );
            await db
              .promise()
              .query(
                `DELETE FROM attendances WHERE employee_id=? AND attendance_date BETWEEN ? AND ?`,
                [empId, minDate, maxDate],
              );
          }

          // ===== INSERT LOGS =====
          for (let row of results) {
            const empCode = row["Emp code"];
            const dateRaw = row["Att Date"];
            const inRaw = row["In Time"];
            const outRaw = row["Out Time"];
            if (!empCode || !dateRaw) continue;

            const [emp] = await db
              .promise()
              .query(
                `SELECT id FROM employees WHERE staff_id=? OR emp_id_m=?`,
                [empCode, empCode],
              );
            if (!emp.length) continue;

            const empId = emp[0].id;
            const date = moment(dateRaw, "DD-MM-YYYY").format("YYYY-MM-DD");

            if (inRaw && outRaw) {
              let inMoment = moment(`${date} ${formatTime(inRaw)}`);
              let outMoment = moment(`${date} ${formatTime(outRaw)}`);
              if (outMoment.diff(inMoment, "hours") < 0) {
                outMoment.add(1, "day");
              }
              await db
                .promise()
                .query(
                  `INSERT INTO attendance_logs (employee_id, attendance_date, clock_in, clock_out) VALUES (?, ?, ?, ?)`,
                  [empId, date, inMoment.format(), outMoment.format()],
                );
            }
          }

          // ===== SHIFT RULES =====
          const [shiftRules] = await db
            .promise()
            .query(`SELECT * FROM shift_bonus_rules`);

          const nightRule = shiftRules.find((r) => r.day_type === "Night");

          const nightStartHour = nightRule
            ? parseInt(nightRule.start_time.split(":")[0])
            : 20;

          const nightEndHour = nightRule
            ? (() => {
                const [h, m] = nightRule.end_time.split(":").map(Number);
                return m > 0 ? h + 1 : h;
              })()
            : 8;

          // ===== BONUS MAP =====
          const bonusMap = {};
          for (let row of results) {
            const empCode = row["Emp code"];
            const dateRaw = row["Att Date"];
            if (!empCode || !dateRaw) continue;
            const date = moment(dateRaw, "DD-MM-YYYY").format("YYYY-MM-DD");
            const key = `${empCode}_${date}`;
            if (!bonusMap[key]) {
              bonusMap[key] = { empCode, date };
            }
          }

          // ===== DAY NIGHT CALC =====
          const calculateActualWork = async (empId, date) => {
            // ===== FULL DAY =====
            const dayStart = moment(date).startOf("day").toDate();

            const dayEnd = moment(date).endOf("day").toDate();

            // ===== SATURDAY CHECK =====
            const isSaturday = moment(date).day() === 6;

            const isSunday = moment(date).day() === 0;

            // ===== NIGHT WINDOW =====
            const nightStart = moment(date)
              .set({
                hour: nightStartHour,
                minute: 0,
                second: 0,
                millisecond: 0,
              })
              .toDate();

            // Saturday:
            // 08 PM → 11:59 PM
            //
            // Other Days:
            // 08 PM → Next Day 08 AM
            const nightEnd = isSaturday
              ? moment(date).endOf("day").toDate()
              : moment(date)
                  .add(1, "day")
                  .set({
                    hour: nightEndHour,
                    minute: 0,
                    second: 0,
                    millisecond: 0,
                  })
                  .toDate();

            const nextDate = moment(date).add(1, "day").format("YYYY-MM-DD");

            // ===== DAY LOGS =====
            const [dayLogs] = await db.promise().query(
              `SELECT clock_in, clock_out FROM attendance_logs
     WHERE employee_id = ?
     AND attendance_date = ?
     AND clock_in < ?
     AND clock_out > ?
     ORDER BY clock_in`,
              [
                empId,
                date,
                moment(dayEnd).format("YYYY-MM-DD HH:mm:ss"),
                moment(dayStart).format("YYYY-MM-DD HH:mm:ss"),
              ],
            );

            // ===== NIGHT LOGS =====
            const [nightLogs] = await db.promise().query(
              `SELECT clock_in, clock_out FROM attendance_logs
     WHERE employee_id = ?
     AND attendance_date IN (?, ?)
     AND clock_in < ?
     AND clock_out > ?
     ORDER BY clock_in`,
              [
                empId,
                date,
                nextDate,
                moment(nightEnd).format("YYYY-MM-DD HH:mm:ss"),
                moment(nightStart).format("YYYY-MM-DD HH:mm:ss"),
              ],
            );

            // ===== MERGE =====
            const mergedDay = mergeLogs(dayLogs);
            const mergedNight = mergeLogs(nightLogs);

            // ===== DAY MIN =====
            let dayMin = 0;

            for (const l of mergedDay) {
              let start = new Date(l.clock_in);

              let end = new Date(l.clock_out);

              // ===== PREVIOUS NIGHT BONUS CHECK =====
              // Agar previous date pe already
              // night bonus mil gaya hai
              // to current date ka
              // 12 AM → 08 AM
              // General bonus me count nahi hoga

              if (!isSunday) {
                const isEarlyMorning = start.getHours() < nightEndHour;

                if (isEarlyMorning) {
                  const prevDate = moment(date)
                    .subtract(1, "day")
                    .format("YYYY-MM-DD");

                  // ===== PREVIOUS NIGHT WINDOW =====

                  const prevNightStart = moment(prevDate)
                    .set({
                      hour: nightStartHour,
                      minute: 0,
                      second: 0,
                      millisecond: 0,
                    })
                    .toDate();

                  const prevNightEnd = moment(prevDate)
                    .add(1, "day")
                    .set({
                      hour: nightEndHour,
                      minute: 0,
                      second: 0,
                      millisecond: 0,
                    })
                    .toDate();

                  // ===== PREVIOUS NIGHT LOGS =====

                  const [prevNightLogs] = await db.promise().query(
                    `SELECT clock_in, clock_out
           FROM attendance_logs
           WHERE employee_id = ?
           AND attendance_date IN (?, ?)
           ORDER BY clock_in`,
                    [empId, prevDate, date],
                  );

                  // ===== PREVIOUS NIGHT MIN =====

                  let prevNightMin = 0;

                  prevNightLogs.forEach((p) => {
                    prevNightMin += minutesInWindow(
                      new Date(p.clock_in),
                      new Date(p.clock_out),
                      prevNightStart,
                      prevNightEnd,
                    );
                  });

                  // ===== PREVIOUS NIGHT QUALIFIED =====

                  const prevNightQualified =
                    prevNightMin >= parseFloat(nightRule.min_hours) * 60;

                  // ===== SKIP DUPLICATE BONUS =====

                  if (prevNightQualified) {
                    const cutoff = moment(start)
                      .set({
                        hour: nightEndHour,
                        minute: 0,
                        second: 0,
                        millisecond: 0,
                      })
                      .toDate();

                    // pura previous night ka hai

                    if (end <= cutoff) {
                      continue;
                    }

                    // cutoff ke baad hi count karo

                    start = cutoff;
                  }
                }
              }

              dayMin += minutesInWindow(start, end, dayStart, dayEnd);
            }

            // ===== NIGHT MIN =====
            let nightMin = 0;

            mergedNight.forEach((l) => {
              nightMin += minutesInWindow(
                new Date(l.clock_in),
                new Date(l.clock_out),
                nightStart,
                nightEnd,
              );
            });

            return {
              dayMin: Math.round(dayMin),
              nightMin: Math.round(nightMin),
            };
          };

          // ===== BONUS FUNCTION =====
          const calculateBonus = (
            // bonusMin,  // dayMin + nightMin (window-clipped)
            type,
            isNight,
            nightMin,
            dayMin,
          ) => {
            // Sunday = dayMin, Night = nightMin, General = bonusMin
            let minutesForRule;
            if (isNight) {
              minutesForRule = nightMin;
            } else if (type === "Weekoff") {
              minutesForRule = dayMin;
            } else {
              minutesForRule = dayMin;
            }

            if (!minutesForRule) return "00:00:00";

            let applicableRules = shiftRules.filter((r) => {
              if (r.day_type === "Weekoff" && type === "Weekoff") return true;
              if (r.day_type === "Night" && isNight) return true;
              if (r.day_type === "General" && !isNight && type === "General")
                return true;
              return false;
            });

            let bestRule = null;
            for (let r of applicableRules) {
              const minH = parseFloat(r.min_hours) * 60;
              const maxH = parseFloat(r.max_hours) * 60;
              if (minutesForRule >= minH && minutesForRule <= maxH) {
                if (!bestRule || minH > parseFloat(bestRule.min_hours) * 60) {
                  bestRule = r;
                }
              }
            }

            if (!bestRule) return "00:00:00";
            return formatMinutes(timeStrToMin(bestRule.bonus_time));
          };

          // ===== INSERT ATTENDANCE =====
          const sortedKeys = Object.keys(bonusMap).sort((a, b) =>
            bonusMap[a].date.localeCompare(bonusMap[b].date),
          );

          for (let key of sortedKeys) {
            const e = bonusMap[key];

            const [emp] = await db
              .promise()
              .query(
                `SELECT id FROM employees WHERE staff_id=? OR emp_id_m=?`,
                [e.empCode, e.empCode],
              );
            if (!emp.length) continue;

            const empId = emp[0].id;

            const [logs] = await db.promise().query(
              `SELECT clock_in, clock_out FROM attendance_logs
               WHERE employee_id=? AND attendance_date=?
               ORDER BY clock_in`,
              [empId, e.date],
            );

            let firstIn = "00:00:00";
            let lastOut = "00:00:00";
            if (logs.length) {
              firstIn = logs[0].clock_in;
              lastOut = logs[logs.length - 1].clock_out;
            }

            const hasLogs = logs.length > 0;
            const isSunday = moment(e.date).day() === 0;

            let status = "present";
            let overtime = "00:00:00";
            let dayWork = "00:00:00";
            let nightWork = "00:00:00";
            let actualMin = 0;

            if (!hasLogs) {
              status = isSunday ? "weekoff" : "absent";
            } else {
              // ===== DAY NIGHT WORK =====
              // ===== DAY NIGHT WORK =====
              const { dayMin, nightMin } = await calculateActualWork(
                empId,
                e.date,
              );

              // ===== ACTUAL TOTAL (DB ke liye) =====
              logs.forEach((l) => {
                const inTime = moment(l.clock_in);
                const outTime = moment(l.clock_out);

                actualMin += outTime.diff(inTime, "minutes");
              });

              // ===== NIGHT RULE CHECK =====
              const nightThresholdMin = nightRule
                ? parseFloat(nightRule.min_hours) * 60
                : 11 * 60;

              const isNight = nightMin >= nightThresholdMin;

              // ===== DAY / NIGHT DISPLAY =====
              if (isNight) {
                // Night rule apply
                // Day hours me se night hours remove
                dayWork = formatMinutes(Math.max(dayMin - nightMin, 0));

                nightWork = formatMinutes(nightMin);
              } else {
                // General shift
                // Full work day me hi count hoga
                dayWork = formatMinutes(dayMin);

                // Night separate nahi dikhana
                nightWork = "00:00:00";
              }

              // ===== BONUS =====
              const type = isSunday ? "Weekoff" : "General";

              overtime = calculateBonus(type, isNight, nightMin, dayMin);
            }

            await db.promise().query(
              `INSERT INTO attendances
              (employee_id, attendance_date, clock_in, clock_out, total_work, overtime, attendance_status, day_work, night_work)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              [
                empId,
                e.date,
                firstIn,
                lastOut,
                formatMinutes(actualMin),
                overtime,
                status,
                dayWork,
                nightWork,
              ],
            );
          }

          return res.json({
            success: true,
            message: "Attendance uploaded successfully ✅",
          });
        } catch (err) {
          console.error(err);
          return res.status(500).json({ error: "DB error" });
        }
      });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Upload error" });
  }
};

export const uploadAttendancefinal = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded" });
    }

    const formatTime = (t) => {
      if (!t) return null;
      let str = t.toString().trim();
      if (str.includes(":")) return str;
      let parts = str.split(".");
      let h = parts[0] || "00";
      let m = parts[1] || "00";
      if (m.length === 1) m = m + "0";
      return `${h.padStart(2, "0")}:${m.padStart(2, "0")}:00`;
    };

    const formatMinutes = (min) => {
      if (!min && min !== 0) return "00:00:00";
      const h = Math.floor(min / 60);
      const m = min % 60;
      return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00`;
    };

    const timeStrToMin = (t) => {
      if (!t) return 0;
      const [h, m] = t.split(":").map(Number);
      return h * 60 + (m || 0);
    };

    const mergeLogs = (logs) => {
      if (!logs.length) return [];
      let merged = [];
      let current = { ...logs[0] };
      for (let i = 1; i < logs.length; i++) {
        let next = logs[i];
        let currOut = moment(current.clock_out);
        let nextIn = moment(next.clock_in);
        let diff = nextIn.diff(currOut, "minutes");
        if (diff <= 5) {
          current.clock_out = next.clock_out;
        } else {
          merged.push(current);
          current = { ...next };
        }
      }
      merged.push(current);
      return merged;
    };

    const minutesInWindow = (logStart, logEnd, windowStart, windowEnd) => {
      const start = Math.max(logStart.getTime(), windowStart.getTime());
      const end = Math.min(logEnd.getTime(), windowEnd.getTime());
      if (end <= start) return 0;
      return (end - start) / 60000;
    };

    const filePath = req.file.path;
    let results = [];

    fs.createReadStream(filePath)
      .pipe(csv())
      .on("data", (d) => results.push(d))
      .on("end", async () => {
        try {
          let minDate = null;
          let maxDate = null;
          const empCodes = new Set();

          // ===== DATE RANGE =====
          for (let row of results) {
            const empCode = row["Emp code"];
            const dateRaw = row["Att Date"];
            if (!empCode || !dateRaw) continue;
            const date = moment(dateRaw, "DD-MM-YYYY").format("YYYY-MM-DD");
            if (!minDate || date < minDate) minDate = date;
            if (!maxDate || date > maxDate) maxDate = date;
            empCodes.add(empCode);
          }

          // ===== DELETE OLD =====
          for (let code of empCodes) {
            const [emp] = await db
              .promise()
              .query(
                `SELECT id FROM employees WHERE staff_id=? OR emp_id_m=?`,
                [code, code],
              );
            if (!emp.length) continue;
            const empId = emp[0].id;
            await db
              .promise()
              .query(
                `DELETE FROM attendance_logs WHERE employee_id=? AND DATE(clock_in) BETWEEN ? AND ?`,
                [empId, minDate, maxDate],
              );
            await db
              .promise()
              .query(
                `DELETE FROM attendances WHERE employee_id=? AND attendance_date BETWEEN ? AND ?`,
                [empId, minDate, maxDate],
              );
          }

          // ===== INSERT LOGS =====
          for (let row of results) {
            const empCode = row["Emp code"];
            const dateRaw = row["Att Date"];
            const inRaw = row["In Time"];
            const outRaw = row["Out Time"];
            if (!empCode || !dateRaw) continue;

            const [emp] = await db
              .promise()
              .query(
                `SELECT id FROM employees WHERE staff_id=? OR emp_id_m=?`,
                [empCode, empCode],
              );
            if (!emp.length) continue;

            const empId = emp[0].id;
            const date = moment(dateRaw, "DD-MM-YYYY").format("YYYY-MM-DD");

            if (inRaw && outRaw) {
              let inMoment = moment(`${date} ${formatTime(inRaw)}`);
              let outMoment = moment(`${date} ${formatTime(outRaw)}`);
              if (outMoment.diff(inMoment, "hours") < 0) {
                outMoment.add(1, "day");
              }
              await db
                .promise()
                .query(
                  `INSERT INTO attendance_logs (employee_id, attendance_date, clock_in, clock_out) VALUES (?, ?, ?, ?)`,
                  [empId, date, inMoment.format(), outMoment.format()],
                );
            }
          }

          // ===== SHIFT RULES =====
          const [shiftRules] = await db
            .promise()
            .query(`SELECT * FROM shift_bonus_rules`);

          const nightRule = shiftRules.find((r) => r.day_type === "Night");

          const nightStartHour = nightRule
            ? parseInt(nightRule.start_time.split(":")[0])
            : 20;

          const nightEndHour = nightRule
            ? (() => {
                const [h, m] = nightRule.end_time.split(":").map(Number);
                return m > 0 ? h + 1 : h;
              })()
            : 8;

          // ===== BONUS MAP =====
          const bonusMap = {};
          for (let row of results) {
            const empCode = row["Emp code"];
            const dateRaw = row["Att Date"];
            if (!empCode || !dateRaw) continue;
            const date = moment(dateRaw, "DD-MM-YYYY").format("YYYY-MM-DD");
            const key = `${empCode}_${date}`;
            if (!bonusMap[key]) {
              bonusMap[key] = { empCode, date };
            }
          }

          // ===== DAY NIGHT CALC =====

          const calculateActualWork = async (empId, date) => {
            // ===== FULL DAY =====

            const dayStart = moment(date).startOf("day").toDate();

            const dayEnd = moment(date).endOf("day").toDate();

            // ===== DAY CHECKS =====

            const isSaturday = moment(date).day() === 6;

            const isSunday = moment(date).day() === 0;

            // ===== NIGHT WINDOW =====

            const nightStart = moment(date)
              .set({
                hour: nightStartHour,
                minute: 0,
                second: 0,
                millisecond: 0,
              })
              .toDate();

            // Saturday:
            // 08 PM → 11:59 PM
            //
            // Other Days:
            // 08 PM → Next Day 08 AM

            const nightEnd = isSaturday
              ? moment(date).endOf("day").toDate()
              : moment(date)
                  .add(1, "day")
                  .set({
                    hour: nightEndHour,
                    minute: 0,
                    second: 0,
                    millisecond: 0,
                  })
                  .toDate();

            const nextDate = moment(date).add(1, "day").format("YYYY-MM-DD");

            // ===== DAY LOGS =====

            const [dayLogs] = await db.promise().query(
              `SELECT clock_in, clock_out
     FROM attendance_logs
     WHERE employee_id = ?
     AND attendance_date = ?
     AND clock_in < ?
     AND clock_out > ?
     ORDER BY clock_in`,
              [
                empId,
                date,
                moment(dayEnd).format("YYYY-MM-DD HH:mm:ss"),
                moment(dayStart).format("YYYY-MM-DD HH:mm:ss"),
              ],
            );

            // ===== NIGHT LOGS =====

            const [nightLogs] = await db.promise().query(
              `SELECT clock_in, clock_out
       FROM attendance_logs
       WHERE employee_id = ?
       AND attendance_date IN (?, ?)
       AND clock_in < ?
       AND clock_out > ?
       ORDER BY clock_in`,
              [
                empId,
                date,
                nextDate,
                moment(nightEnd).format("YYYY-MM-DD HH:mm:ss"),
                moment(nightStart).format("YYYY-MM-DD HH:mm:ss"),
              ],
            );

            // ===== MERGE =====

            const mergedDay = mergeLogs(dayLogs);

            const mergedNight = mergeLogs(nightLogs);

            // ===== NIGHT MIN =====

            let nightMin = 0;

            mergedNight.forEach((l) => {
              nightMin += minutesInWindow(
                new Date(l.clock_in),
                new Date(l.clock_out),
                nightStart,
                nightEnd,
              );
            });

            // ===== NIGHT QUALIFIED =====

            const nightThresholdMin = nightRule
              ? parseFloat(nightRule.min_hours) * 60
              : 11 * 60;

            const isNightQualified = nightMin >= nightThresholdMin;

            // ===== DAY MIN =====

            let dayMin = 0;

            for (const l of mergedDay) {
              let start = new Date(l.clock_in);

              let end = new Date(l.clock_out);

              // =========================================
              // CASE 1:
              // Previous day already got Night Bonus
              // then current day
              // 12 AM → 08 AM skip
              // =========================================

              if (!isSunday) {
                const isEarlyMorning = start.getHours() < nightEndHour;

                if (isEarlyMorning) {
                  const prevDate = moment(date)
                    .subtract(1, "day")
                    .format("YYYY-MM-DD");

                  const prevNightStart = moment(prevDate)
                    .set({
                      hour: nightStartHour,
                      minute: 0,
                      second: 0,
                      millisecond: 0,
                    })
                    .toDate();

                  const prevNightEnd = moment(prevDate)
                    .add(1, "day")
                    .set({
                      hour: nightEndHour,
                      minute: 0,
                      second: 0,
                      millisecond: 0,
                    })
                    .toDate();

                  const [prevNightLogs] = await db.promise().query(
                    `SELECT clock_in, clock_out
             FROM attendance_logs
             WHERE employee_id = ?
             AND attendance_date IN (?, ?)
             ORDER BY clock_in`,
                    [empId, prevDate, date],
                  );

                  let prevNightMin = 0;

                  prevNightLogs.forEach((p) => {
                    prevNightMin += minutesInWindow(
                      new Date(p.clock_in),
                      new Date(p.clock_out),
                      prevNightStart,
                      prevNightEnd,
                    );
                  });

                  const prevNightQualified =
                    prevNightMin >= parseFloat(nightRule.min_hours) * 60;

                  // previous date already rewarded

                  if (prevNightQualified) {
                    const cutoff = moment(start)
                      .set({
                        hour: nightEndHour,
                        minute: 0,
                        second: 0,
                        millisecond: 0,
                      })
                      .toDate();

                    // full previous night

                    if (end <= cutoff) {
                      continue;
                    }

                    // count only after 08 AM

                    start = cutoff;
                  }
                }
              }

              // =========================================
              // CASE 2:
              // Current date itself qualified
              // for Night Bonus
              //
              // then same date
              // 08 PM onward
              // General me count nahi hoga
              // =========================================

              if (isNightQualified && !isSunday) {
                const sameDateNightCutoff = moment(date)
                  .set({
                    hour: nightStartHour,
                    minute: 0,
                    second: 0,
                    millisecond: 0,
                  })
                  .toDate();

                // pura night part hai

                if (start >= sameDateNightCutoff) {
                  continue;
                }

                // overlap hai

                if (end > sameDateNightCutoff) {
                  end = sameDateNightCutoff;
                }
              }

              dayMin += minutesInWindow(start, end, dayStart, dayEnd);
            }

            return {
              dayMin: Math.round(dayMin),
              nightMin: Math.round(nightMin),
            };
          };
          // ===== BONUS FUNCTION =====
          const calculateBonus = (
            // bonusMin,  // dayMin + nightMin (window-clipped)
            type,
            isNight,
            nightMin,
            dayMin,
          ) => {
            // Sunday = dayMin, Night = nightMin, General = bonusMin
            let minutesForRule;
            if (isNight) {
              minutesForRule = nightMin;
            } else if (type === "Weekoff") {
              minutesForRule = dayMin;
            } else {
              minutesForRule = dayMin;
            }

            if (!minutesForRule) return "00:00:00";

            let applicableRules = shiftRules.filter((r) => {
              if (r.day_type === "Weekoff" && type === "Weekoff") return true;
              if (r.day_type === "Night" && isNight) return true;
              if (r.day_type === "General" && !isNight && type === "General")
                return true;
              return false;
            });

            let bestRule = null;
            for (let r of applicableRules) {
              const minH = parseFloat(r.min_hours) * 60;
              const maxH = parseFloat(r.max_hours) * 60;
              if (minutesForRule >= minH && minutesForRule <= maxH) {
                if (!bestRule || minH > parseFloat(bestRule.min_hours) * 60) {
                  bestRule = r;
                }
              }
            }

            if (!bestRule) return "00:00:00";
            return formatMinutes(timeStrToMin(bestRule.bonus_time));
          };

          // ===== INSERT ATTENDANCE =====
          const sortedKeys = Object.keys(bonusMap).sort((a, b) =>
            bonusMap[a].date.localeCompare(bonusMap[b].date),
          );

          for (let key of sortedKeys) {
            const e = bonusMap[key];

            const [emp] = await db
              .promise()
              .query(
                `SELECT id FROM employees WHERE staff_id=? OR emp_id_m=?`,
                [e.empCode, e.empCode],
              );
            if (!emp.length) continue;

            const empId = emp[0].id;

            const [logs] = await db.promise().query(
              `SELECT clock_in, clock_out FROM attendance_logs
               WHERE employee_id=? AND attendance_date=?
               ORDER BY clock_in`,
              [empId, e.date],
            );

            let firstIn = "00:00:00";
            let lastOut = "00:00:00";
            if (logs.length) {
              firstIn = logs[0].clock_in;
              lastOut = logs[logs.length - 1].clock_out;
            }

            const hasLogs = logs.length > 0;
            const isSunday = moment(e.date).day() === 0;

            let status = "present";
            let overtime = "00:00:00";
            let dayWork = "00:00:00";
            let nightWork = "00:00:00";
            let actualMin = 0;

            if (!hasLogs) {
              status = isSunday ? "weekoff" : "absent";
            } else {
              // ===== DAY NIGHT WORK =====
              // ===== DAY NIGHT WORK =====
              const { dayMin, nightMin } = await calculateActualWork(
                empId,
                e.date,
              );

              // ===== ACTUAL TOTAL (DB ke liye) =====
              logs.forEach((l) => {
                const inTime = moment(l.clock_in);
                const outTime = moment(l.clock_out);

                actualMin += outTime.diff(inTime, "minutes");
              });

              // ===== NIGHT RULE CHECK =====
              const nightThresholdMin = nightRule
                ? parseFloat(nightRule.min_hours) * 60
                : 11 * 60;

              const isNight = nightMin >= nightThresholdMin;

              // ===== DAY / NIGHT DISPLAY =====
              if (isNight) {
                // Night rule apply
                // Day hours me se night hours remove
                dayWork = formatMinutes(Math.max(dayMin - nightMin, 0));

                nightWork = formatMinutes(nightMin);
              } else {
                // General shift
                // Full work day me hi count hoga
                dayWork = formatMinutes(dayMin);

                // Night separate nahi dikhana
                nightWork = "00:00:00";
              }

              // ===== BONUS =====
              const type = isSunday ? "Weekoff" : "General";

              overtime = calculateBonus(type, isNight, nightMin, dayMin);
            }

            await db.promise().query(
              `INSERT INTO attendances
              (employee_id, attendance_date, clock_in, clock_out, total_work, overtime, attendance_status, day_work, night_work)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              [
                empId,
                e.date,
                firstIn,
                lastOut,
                formatMinutes(actualMin),
                overtime,
                status,
                dayWork,
                nightWork,
              ],
            );
          }

          return res.json({
            success: true,
            message: "Attendance uploaded successfully ✅",
          });
        } catch (err) {
          console.error(err);
          return res.status(500).json({ error: "DB error" });
        }
      });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Upload error" });
  }
};

// ========================= UPLOAD ATTENDANCE =========================

// export const uploadAttendance = async (req, res) => {
//   try {
//     if (!req.file) {
//       return res.status(400).json({ error: "No file uploaded" });
//     }

//     const formatTime = (t) => {
//       if (!t) return null;

//       let str = t.toString().trim();

//       if (str.includes(":")) return str;

//       let parts = str.split(".");

//       let h = parts[0] || "00";
//       let m = parts[1] || "00";

//       if (m.length === 1) m = m + "0";

//       return `${h.padStart(2, "0")}:${m.padStart(2, "0")}:00`;
//     };

//     const formatMinutes = (min) => {
//       if (!min && min !== 0) return "00:00:00";

//       const h = Math.floor(min / 60);

//       const m = min % 60;

//       return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00`;
//     };

//     const timeStrToMin = (t) => {
//       if (!t) return 0;

//       const [h, m] = t.split(":").map(Number);

//       return h * 60 + (m || 0);
//     };

//     const mergeLogs = (logs) => {
//       if (!logs.length) return [];

//       let merged = [];

//       let current = { ...logs[0] };

//       for (let i = 1; i < logs.length; i++) {
//         let next = logs[i];

//         let currOut = moment(current.clock_out);

//         let nextIn = moment(next.clock_in);

//         let diff = nextIn.diff(currOut, "minutes");

//         if (diff <= 5) {
//           current.clock_out = next.clock_out;
//         } else {
//           merged.push(current);
//           current = { ...next };
//         }
//       }

//       merged.push(current);

//       return merged;
//     };

//     const minutesInWindow = (logStart, logEnd, windowStart, windowEnd) => {
//       const start = Math.max(logStart.getTime(), windowStart.getTime());

//       const end = Math.min(logEnd.getTime(), windowEnd.getTime());

//       if (end <= start) return 0;

//       return (end - start) / 60000;
//     };

//     const filePath = req.file.path;

//     let results = [];

//     fs.createReadStream(filePath)
//       .pipe(csv())
//       .on("data", (d) => results.push(d))
//       .on("end", async () => {
//         try {
//           let minDate = null;
//           let maxDate = null;

//           const empCodes = new Set();

//           // ================= DATE RANGE =================

//           for (let row of results) {
//             const empCode = row["Emp code"];

//             const dateRaw = row["Att Date"];

//             if (!empCode || !dateRaw) continue;

//             const date = moment(dateRaw, "DD-MM-YYYY").format("YYYY-MM-DD");

//             if (!minDate || date < minDate) minDate = date;

//             if (!maxDate || date > maxDate) maxDate = date;

//             empCodes.add(empCode);
//           }

//           // ================= DELETE OLD =================

//           for (let code of empCodes) {
//             const [emp] = await db.promise().query(
//               `
//               SELECT id
//               FROM employees
//               WHERE staff_id=? OR emp_id_m=?
//             `,
//               [code, code],
//             );

//             if (!emp.length) continue;

//             const empId = emp[0].id;

//             await db.promise().query(
//               `
//               DELETE FROM attendance_logs
//               WHERE employee_id=?
//               AND DATE(clock_in) BETWEEN ? AND ?
//             `,
//               [empId, minDate, maxDate],
//             );

//             await db.promise().query(
//               `
//               DELETE FROM attendances
//               WHERE employee_id=?
//               AND attendance_date BETWEEN ? AND ?
//             `,
//               [empId, minDate, maxDate],
//             );
//           }

//           // ================= INSERT LOGS =================

//           for (let row of results) {
//             const empCode = row["Emp code"];

//             const dateRaw = row["Att Date"];

//             const inRaw = row["In Time"];

//             const outRaw = row["Out Time"];

//             if (!empCode || !dateRaw) continue;

//             const [emp] = await db.promise().query(
//               `
//               SELECT id
//               FROM employees
//               WHERE staff_id=? OR emp_id_m=?
//             `,
//               [empCode, empCode],
//             );

//             if (!emp.length) continue;

//             const empId = emp[0].id;

//             const date = moment(dateRaw, "DD-MM-YYYY").format("YYYY-MM-DD");

//             if (inRaw && outRaw) {
//               let inMoment = moment(`${date} ${formatTime(inRaw)}`);

//               let outMoment = moment(`${date} ${formatTime(outRaw)}`);

//               // cross midnight

//               if (outMoment.diff(inMoment, "hours") < 0) {
//                 outMoment.add(1, "day");
//               }

//               await db.promise().query(
//                 `
//                 INSERT INTO attendance_logs
//                 (
//                   employee_id,
//                   attendance_date,
//                   clock_in,
//                   clock_out
//                 )
//                 VALUES (?, ?, ?, ?)
//               `,
//                 [empId, date, inMoment.format(), outMoment.format()],
//               );
//             }
//           }

//           // ================= SHIFT RULES =================

//           const [shiftRules] = await db.promise().query(`
//               SELECT *
//               FROM shift_bonus_rules
//             `);

//           const nightRule = shiftRules.find((r) => r.day_type === "Night");

//           const nightStartHour = nightRule
//             ? parseInt(nightRule.start_time.split(":")[0])
//             : 20;

//           const nightEndHour = nightRule
//             ? (() => {
//                 const [h, m] = nightRule.end_time.split(":").map(Number);

//                 return m > 0 ? h + 1 : h;
//               })()
//             : 8;

//           // ================= BONUS MAP =================

//           const bonusMap = {};

//           for (let row of results) {
//             const empCode = row["Emp code"];

//             const dateRaw = row["Att Date"];

//             if (!empCode || !dateRaw) continue;

//             const date = moment(dateRaw, "DD-MM-YYYY").format("YYYY-MM-DD");

//             const key = `${empCode}_${date}`;

//             if (!bonusMap[key]) {
//               bonusMap[key] = {
//                 empCode,
//                 date,
//               };
//             }
//           }

//           // =========================================================
//           // ================= EXISTING BONUS LOGIC ==================
//           // =========================================================

//           // ⚠️ IS FUNCTION KO TOUCH NAHI KIYA
//           // BONUS SAME RAHEGA

//           const calculateActualWork = async (empId, date) => {
//             const dayStart = moment(date).startOf("day").toDate();

//             const dayEnd = moment(date).endOf("day").toDate();

//             const isSaturday = moment(date).day() === 6;

//             const isSunday = moment(date).day() === 0;

//             const nightStart = moment(date)
//               .set({
//                 hour: nightStartHour,
//                 minute: 0,
//                 second: 0,
//                 millisecond: 0,
//               })
//               .toDate();

//             const nightEnd = isSaturday
//               ? moment(date).endOf("day").toDate()
//               : moment(date)
//                   .add(1, "day")
//                   .set({
//                     hour: nightEndHour,
//                     minute: 0,
//                     second: 0,
//                     millisecond: 0,
//                   })
//                   .toDate();

//             const nextDate = moment(date).add(1, "day").format("YYYY-MM-DD");

//             // ===== DAY LOGS =====

//             const [dayLogs] = await db.promise().query(
//               `
//               SELECT clock_in, clock_out
//               FROM attendance_logs
//               WHERE employee_id = ?
//               AND attendance_date = ?
//               AND clock_in < ?
//               AND clock_out > ?
//               ORDER BY clock_in
//             `,
//               [
//                 empId,
//                 date,
//                 moment(dayEnd).format("YYYY-MM-DD HH:mm:ss"),
//                 moment(dayStart).format("YYYY-MM-DD HH:mm:ss"),
//               ],
//             );

//             // ===== NIGHT LOGS =====

//             const [nightLogs] = await db.promise().query(
//               `
//                 SELECT clock_in, clock_out
//                 FROM attendance_logs
//                 WHERE employee_id = ?
//                 AND attendance_date IN (?, ?)
//                 AND clock_in < ?
//                 AND clock_out > ?
//                 ORDER BY clock_in
//               `,
//               [
//                 empId,
//                 date,
//                 nextDate,
//                 moment(nightEnd).format("YYYY-MM-DD HH:mm:ss"),
//                 moment(nightStart).format("YYYY-MM-DD HH:mm:ss"),
//               ],
//             );

//             const mergedDay = mergeLogs(dayLogs);

//             const mergedNight = mergeLogs(nightLogs);

//             let nightMin = 0;

//             mergedNight.forEach((l) => {
//               nightMin += minutesInWindow(
//                 new Date(l.clock_in),
//                 new Date(l.clock_out),
//                 nightStart,
//                 nightEnd,
//               );
//             });

//             const nightThresholdMin = nightRule
//               ? parseFloat(nightRule.min_hours) * 60
//               : 11 * 60;

//             const isNightQualified = nightMin >= nightThresholdMin;

//             let dayMin = 0;

//             for (const l of mergedDay) {
//               let start = new Date(l.clock_in);

//               let end = new Date(l.clock_out);

//               // ===== PREVIOUS NIGHT BONUS =====

//               if (!isSunday) {
//                 const isEarlyMorning = start.getHours() < nightEndHour;

//                 if (isEarlyMorning) {
//                   const prevDate = moment(date)
//                     .subtract(1, "day")
//                     .format("YYYY-MM-DD");

//                   const prevNightStart = moment(prevDate)
//                     .set({
//                       hour: nightStartHour,
//                       minute: 0,
//                       second: 0,
//                       millisecond: 0,
//                     })
//                     .toDate();

//                   const prevNightEnd = moment(prevDate)
//                     .add(1, "day")
//                     .set({
//                       hour: nightEndHour,
//                       minute: 0,
//                       second: 0,
//                       millisecond: 0,
//                     })
//                     .toDate();

//                   const [prevNightLogs] = await db.promise().query(
//                     `
//                       SELECT clock_in, clock_out
//                       FROM attendance_logs
//                       WHERE employee_id = ?
//                       AND attendance_date IN (?, ?)
//                       ORDER BY clock_in
//                     `,
//                     [empId, prevDate, date],
//                   );

//                   let prevNightMin = 0;

//                   prevNightLogs.forEach((p) => {
//                     prevNightMin += minutesInWindow(
//                       new Date(p.clock_in),
//                       new Date(p.clock_out),
//                       prevNightStart,
//                       prevNightEnd,
//                     );
//                   });

//                   const prevNightQualified =
//                     prevNightMin >= parseFloat(nightRule.min_hours) * 60;

//                   if (prevNightQualified) {
//                     const cutoff = moment(start)
//                       .set({
//                         hour: nightEndHour,
//                         minute: 0,
//                         second: 0,
//                         millisecond: 0,
//                       })
//                       .toDate();

//                     if (end <= cutoff) {
//                       continue;
//                     }

//                     start = cutoff;
//                   }
//                 }
//               }

//               // ===== SAME DAY NIGHT BONUS =====

//               if (isNightQualified && !isSunday) {
//                 const sameDateNightCutoff = moment(date)
//                   .set({
//                     hour: nightStartHour,
//                     minute: 0,
//                     second: 0,
//                     millisecond: 0,
//                   })
//                   .toDate();

//                 if (start >= sameDateNightCutoff) {
//                   continue;
//                 }

//                 if (end > sameDateNightCutoff) {
//                   end = sameDateNightCutoff;
//                 }
//               }

//               dayMin += minutesInWindow(start, end, dayStart, dayEnd);
//             }

//             return {
//               dayMin: Math.round(dayMin),
//               nightMin: Math.round(nightMin),
//             };
//           };

//           // =========================================================
//           // ================= REAL DISPLAY WORK =====================
//           // =========================================================

//           // ⚠️ SIRF DISPLAY KE LIYE
//           // BONUS LOGIC KO TOUCH NAHI KARTA

//           const calculateRealWorkSplit = async (empId, date) => {
//             // =========================================
//             // CURRENT DATE ONLY
//             // =========================================

//             const dayStart = moment(date).startOf("day").toDate();

//             const dayEnd = moment(date).endOf("day").toDate();

//             // 08:00 AM
//             const dayWindowStart = moment(date)
//               .set({
//                 hour: 8,
//                 minute: 0,
//                 second: 0,
//                 millisecond: 0,
//               })
//               .toDate();

//             // 08:00 PM
//             const dayWindowEnd = moment(date)
//               .set({
//                 hour: 20,
//                 minute: 0,
//                 second: 0,
//                 millisecond: 0,
//               })
//               .toDate();

//             // =========================================
//             // ONLY CURRENT DATE LOGS
//             // =========================================

//             const [logs] = await db.promise().query(
//               `       SELECT clock_in, clock_out
//       FROM attendance_logs
//       WHERE employee_id = ?
//       AND attendance_date = ?
//       ORDER BY clock_in
//     `,
//               [empId, date],
//             );

//             const mergedLogs = mergeLogs(logs);

//             let realDayMin = 0;

//             let realNightMin = 0;

//             mergedLogs.forEach((l) => {
//               const start = new Date(l.clock_in);

//               const end = new Date(l.clock_out);

//               // =========================================
//               // MORNING CONTINUATION
//               // =========================================
//               // 12 AM se jo shift continue hui
//               // usko pura NIGHT count karenge

//               const isMorningContinuation = start.getHours() < 8;

//               if (isMorningContinuation) {
//                 realNightMin += (end - start) / 60000;
//               } else {
//                 // =========================================
//                 // DAY
//                 // 08 AM → 08 PM
//                 // =========================================

//                 realDayMin += minutesInWindow(
//                   start,
//                   end,
//                   dayWindowStart,
//                   dayWindowEnd,
//                 );

//                 // =========================================
//                 // NIGHT
//                 // 08 PM → 11:59 PM
//                 // =========================================

//                 realNightMin += minutesInWindow(
//                   start,
//                   end,
//                   dayWindowEnd,
//                   dayEnd,
//                 );
//               }
//             });

//             return {
//               realDayMin: Math.round(realDayMin),

//               realNightMin: Math.round(realNightMin),

//               totalReal: Math.round(realDayMin + realNightMin),
//             };
//           };

//           // =========================================================
//           // ================= BONUS FUNCTION ========================
//           // =========================================================

//           // ⚠️ TOUCH MAT KARNA

//           const calculateBonus = (type, isNight, nightMin, dayMin) => {
//             let minutesForRule;

//             if (isNight) {
//               minutesForRule = nightMin;
//             } else if (type === "Weekoff") {
//               minutesForRule = dayMin;
//             } else {
//               minutesForRule = dayMin;
//             }

//             if (!minutesForRule) return "00:00:00";

//             let applicableRules = shiftRules.filter((r) => {
//               if (r.day_type === "Weekoff" && type === "Weekoff") return true;

//               if (r.day_type === "Night" && isNight) return true;

//               if (r.day_type === "General" && !isNight && type === "General")
//                 return true;

//               return false;
//             });

//             let bestRule = null;

//             for (let r of applicableRules) {
//               const minH = parseFloat(r.min_hours) * 60;

//               const maxH = parseFloat(r.max_hours) * 60;

//               if (minutesForRule >= minH && minutesForRule <= maxH) {
//                 if (!bestRule || minH > parseFloat(bestRule.min_hours) * 60) {
//                   bestRule = r;
//                 }
//               }
//             }

//             if (!bestRule) return "00:00:00";

//             return formatMinutes(timeStrToMin(bestRule.bonus_time));
//           };

//           // =========================================================
//           // ================= INSERT ATTENDANCE =====================
//           // =========================================================

//           const sortedKeys = Object.keys(bonusMap).sort((a, b) =>
//             bonusMap[a].date.localeCompare(bonusMap[b].date),
//           );

//           for (let key of sortedKeys) {
//             const e = bonusMap[key];

//             const [emp] = await db.promise().query(
//               `       SELECT *
//       FROM employees
//       WHERE staff_id=? OR emp_id_m=?
//     `,
//               [e.empCode, e.empCode],
//             );

//             if (!emp.length) continue;

//             const employee = emp[0];

//             const empId = employee.id;

//             const [logs] = await db.promise().query(
//               `       SELECT clock_in, clock_out
//       FROM attendance_logs
//       WHERE employee_id=?
//       AND attendance_date=?
//       ORDER BY clock_in
//     `,
//               [empId, e.date],
//             );

//             let firstIn = "00:00:00";

//             let lastOut = "00:00:00";

//             if (logs.length) {
//               firstIn = logs[0].clock_in;

//               lastOut = logs[logs.length - 1].clock_out;
//             }

//             const hasLogs = logs.length > 0;

//             const isSunday = moment(e.date).day() === 0;

//             let status = "present";

//             let overtime = "00:00:00";

//             let dayWork = "00:00:00";

//             let nightWork = "00:00:00";

//             let actualWork = "00:00:00";

//             let payableWork = "00:00:00";

//             let actualMin = 0;

//             // =========================================
//             // PAYMENT VARIABLES
//             // =========================================

//             let payableDayMinutes = 0;

//             let payableNightMinutes = 0;

//             let bonusMinutes = 0;

//             let paymentType = "DAY";

//             let dayAmount = 0;

//             let nightAmount = 0;

//             let bonusAmount = 0;

//             let totalAmount = 0;

//             if (!hasLogs) {
//               status = isSunday ? "weekoff" : "absent";
//             } else {
//               // =========================================
//               // BONUS LOGIC
//               // =========================================

//               const { dayMin, nightMin } = await calculateActualWork(
//                 empId,
//                 e.date,
//               );

//               // =========================================
//               // REAL DISPLAY
//               // =========================================

//               const { realDayMin, realNightMin, totalReal } =
//                 await calculateRealWorkSplit(empId, e.date);

//               actualMin = totalReal;

//               // =========================================
//               // NIGHT QUALIFIED
//               // =========================================

//               const nightThresholdMin = nightRule
//                 ? parseFloat(nightRule.min_hours) * 60
//                 : 11 * 60;

//               const isNight = nightMin >= nightThresholdMin;

//               // =========================================
//               // BONUS
//               // =========================================

//               const type = isSunday ? "Weekoff" : "General";

//               overtime = calculateBonus(type, isNight, nightMin, dayMin);

//               // =========================================
//               // DISPLAY
//               // =========================================

//               actualWork = formatMinutes(actualMin);

//               dayWork = formatMinutes(realDayMin);

//               nightWork = formatMinutes(realNightMin);

//               // =========================================
//               // PAYABLE
//               // =========================================

//               const payableMin = actualMin + timeStrToMin(overtime);

//               payableWork = formatMinutes(payableMin);

//               // =========================================
//               // PAYABLE MINUTES
//               // =========================================

//               payableDayMinutes = realDayMin;

//               payableNightMinutes = realNightMin;

//               bonusMinutes = timeStrToMin(overtime);

//               // =========================================
//               // PAYMENT TYPE
//               // =========================================

//               paymentType = realNightMin > realDayMin ? "NIGHT" : "DAY";

//               // =========================================
//               // DAY AMOUNT
//               // =========================================

//               dayAmount = (
//                 (payableDayMinutes / 60) *
//                 parseFloat(employee.day_pay_per_hour || 0)
//               ).toFixed(2);

//               // =========================================
//               // NIGHT RATE
//               // =========================================

//               let nightRate = parseFloat(employee.night_pay_8hr || 0);

//               // =========================================
//               // 19 NIGHT SLAB
//               // =========================================

//               if (employee.is_night_bonus_applicable) {
//                 const [nightCountRows] = await db.promise().query(
//                   `
//         SELECT COUNT(*) as totalNight
//         FROM attendances
//         WHERE employee_id=?
//         AND payment_type='NIGHT'
//         AND MONTH(attendance_date)=MONTH(?)
//         AND YEAR(attendance_date)=YEAR(?)
//       `,
//                   [empId, e.date, e.date],
//                 );

//                 const totalNightShift = nightCountRows[0]?.totalNight || 0;

//                 if (totalNightShift >= 19) {
//                   nightRate = parseFloat(employee.night_pay_19days || 0);
//                 }
//               }

//               // =========================================
//               // NIGHT AMOUNT
//               // =========================================

//               nightAmount = (
//                 (payableNightMinutes / (8 * 60)) *
//                 nightRate
//               ).toFixed(2);

//               // =========================================
//               // BONUS AMOUNT
//               // =========================================

//               bonusAmount = (
//                 (bonusMinutes / 60) *
//                 parseFloat(employee.bonus_pay_per_hour || 0)
//               ).toFixed(2);

//               // =========================================
//               // TOTAL
//               // =========================================

//               totalAmount = (
//                 parseFloat(dayAmount) +
//                 parseFloat(nightAmount) +
//                 parseFloat(bonusAmount)
//               ).toFixed(2);
//             }

//             // =========================================
//             // INSERT
//             // =========================================

//             await db.promise().query(
//               `       INSERT INTO attendances
//       (
//         employee_id,
//         attendance_date,
//         clock_in,
//         clock_out,
//         total_work,
//         actual_work,
//         payable_work,
//         overtime,
//         attendance_status,
//         day_work,
//         night_work,
//         payable_day_minutes,
//         payable_night_minutes,
//         bonus_minutes,
//         payment_type,
//         day_amount,
//         night_amount,
//         bonus_amount,
//         total_amount
//       )
//       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
//     `,
//               [
//                 empId,
//                 e.date,
//                 firstIn,
//                 lastOut,
//                 actualWork,
//                 actualWork,
//                 payableWork,
//                 overtime,
//                 status,
//                 dayWork,
//                 nightWork,
//                 payableDayMinutes,
//                 payableNightMinutes,
//                 bonusMinutes,
//                 paymentType,
//                 dayAmount,
//                 nightAmount,
//                 bonusAmount,
//                 totalAmount,
//               ],
//             );
//           }

//           return res.json({
//             success: true,
//             message: "Attendance uploaded successfully ✅",
//           });
//         } catch (err) {
//           console.error(err);

//           return res.status(500).json({
//             error: "DB error",
//           });
//         }
//       });
//   } catch (err) {
//     console.error(err);

//     return res.status(500).json({
//       error: "Upload error",
//     });
//   }
// };

export const uploadAttendance11 = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded" });
    }

    const formatTime = (t) => {
      if (!t) return null;

      let str = t.toString().trim();

      if (str.includes(":")) return str;

      let parts = str.split(".");

      let h = parts[0] || "00";
      let m = parts[1] || "00";

      if (m.length === 1) m = m + "0";

      return `${h.padStart(2, "0")}:${m.padStart(2, "0")}:00`;
    };

    const formatMinutes = (min) => {
      if (!min && min !== 0) return "00:00:00";

      const h = Math.floor(min / 60);

      const m = min % 60;

      return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00`;
    };

    const timeStrToMin = (t) => {
      if (!t) return 0;

      const [h, m] = t.split(":").map(Number);

      return h * 60 + (m || 0);
    };

    const mergeLogs = (logs) => {
      if (!logs.length) return [];

      let merged = [];

      let current = { ...logs[0] };

      for (let i = 1; i < logs.length; i++) {
        let next = logs[i];

        let currOut = moment(current.clock_out);

        let nextIn = moment(next.clock_in);

        let diff = nextIn.diff(currOut, "minutes");

        if (diff <= 5) {
          current.clock_out = next.clock_out;
        } else {
          merged.push(current);
          current = { ...next };
        }
      }

      merged.push(current);

      return merged;
    };

    const minutesInWindow = (logStart, logEnd, windowStart, windowEnd) => {
      const start = Math.max(logStart.getTime(), windowStart.getTime());

      const end = Math.min(logEnd.getTime(), windowEnd.getTime());

      if (end <= start) return 0;

      return (end - start) / 60000;
    };

    const filePath = req.file.path;

    let results = [];

    fs.createReadStream(filePath)
      .pipe(csv())
      .on("data", (d) => results.push(d))
      .on("end", async () => {
        try {
          let minDate = null;
          let maxDate = null;

          const empCodes = new Set();

          // ================= DATE RANGE =================

          for (let row of results) {
            const empCode = row["Emp code"];

            const dateRaw = row["Att Date"];

            if (!empCode || !dateRaw) continue;

            const date = moment(dateRaw, "DD-MM-YYYY").format("YYYY-MM-DD");

            if (!minDate || date < minDate) minDate = date;

            if (!maxDate || date > maxDate) maxDate = date;

            empCodes.add(empCode);
          }

          // ================= DELETE OLD =================

          for (let code of empCodes) {
            const [emp] = await db.promise().query(
              `
              SELECT id
              FROM employees
              WHERE staff_id=? OR emp_id_m=?
            `,
              [code, code],
            );

            if (!emp.length) continue;

            const empId = emp[0].id;

            await db.promise().query(
              `
              DELETE FROM attendance_logs
              WHERE employee_id=?
              AND DATE(clock_in) BETWEEN ? AND ?
            `,
              [empId, minDate, maxDate],
            );

            await db.promise().query(
              `
              DELETE FROM attendances
              WHERE employee_id=?
              AND attendance_date BETWEEN ? AND ?
            `,
              [empId, minDate, maxDate],
            );
          }

          // ================= INSERT LOGS =================

          for (let row of results) {
            const empCode = row["Emp code"];

            const dateRaw = row["Att Date"];

            const inRaw = row["In Time"];

            const outRaw = row["Out Time"];

            if (!empCode || !dateRaw) continue;

            const [emp] = await db.promise().query(
              `
              SELECT id
              FROM employees
              WHERE staff_id=? OR emp_id_m=?
            `,
              [empCode, empCode],
            );

            if (!emp.length) continue;

            const empId = emp[0].id;

            const date = moment(dateRaw, "DD-MM-YYYY").format("YYYY-MM-DD");

            if (inRaw && outRaw) {
              let inMoment = moment(`${date} ${formatTime(inRaw)}`);

              let outMoment = moment(`${date} ${formatTime(outRaw)}`);

              // cross midnight

              if (outMoment.diff(inMoment, "hours") < 0) {
                outMoment.add(1, "day");
              }

              await db.promise().query(
                `
                INSERT INTO attendance_logs
                (
                  employee_id,
                  attendance_date,
                  clock_in,
                  clock_out
                )
                VALUES (?, ?, ?, ?)
              `,
                [empId, date, inMoment.format(), outMoment.format()],
              );
            }
          }

          // ================= SHIFT RULES =================

          const [shiftRules] = await db.promise().query(`
              SELECT *
              FROM shift_bonus_rules
            `);

          const nightRule = shiftRules.find((r) => r.day_type === "Night");

          const nightStartHour = nightRule
            ? parseInt(nightRule.start_time.split(":")[0])
            : 20;

          const nightEndHour = nightRule
            ? (() => {
                const [h, m] = nightRule.end_time.split(":").map(Number);

                return m > 0 ? h + 1 : h;
              })()
            : 8;

          // ================= BONUS MAP =================

          const bonusMap = {};

          for (let row of results) {
            const empCode = row["Emp code"];

            const dateRaw = row["Att Date"];

            if (!empCode || !dateRaw) continue;

            const date = moment(dateRaw, "DD-MM-YYYY").format("YYYY-MM-DD");

            const key = `${empCode}_${date}`;

            if (!bonusMap[key]) {
              bonusMap[key] = {
                empCode,
                date,
              };
            }
          }

          // =========================================================
          // ================= EXISTING BONUS LOGIC ==================
          // =========================================================

          // ⚠️ IS FUNCTION KO TOUCH NAHI KIYA
          // BONUS SAME RAHEGA

          const calculateActualWork = async (empId, date) => {
            const dayStart = moment(date).startOf("day").toDate();

            const dayEnd = moment(date).endOf("day").toDate();

            const isSaturday = moment(date).day() === 6;

            const isSunday = moment(date).day() === 0;

            const nightStart = moment(date)
              .set({
                hour: nightStartHour,
                minute: 0,
                second: 0,
                millisecond: 0,
              })
              .toDate();

            const nightEnd = isSaturday
              ? moment(date).endOf("day").toDate()
              : moment(date)
                  .add(1, "day")
                  .set({
                    hour: nightEndHour,
                    minute: 0,
                    second: 0,
                    millisecond: 0,
                  })
                  .toDate();

            const nextDate = moment(date).add(1, "day").format("YYYY-MM-DD");

            // ===== DAY LOGS =====

            const [dayLogs] = await db.promise().query(
              `
              SELECT clock_in, clock_out
              FROM attendance_logs
              WHERE employee_id = ?
              AND attendance_date = ?
              AND clock_in < ?
              AND clock_out > ?
              ORDER BY clock_in
            `,
              [
                empId,
                date,
                moment(dayEnd).format("YYYY-MM-DD HH:mm:ss"),
                moment(dayStart).format("YYYY-MM-DD HH:mm:ss"),
              ],
            );

            // ===== NIGHT LOGS =====

            const [nightLogs] = await db.promise().query(
              `
                SELECT clock_in, clock_out
                FROM attendance_logs
                WHERE employee_id = ?
                AND attendance_date IN (?, ?)
                AND clock_in < ?
                AND clock_out > ?
                ORDER BY clock_in
              `,
              [
                empId,
                date,
                nextDate,
                moment(nightEnd).format("YYYY-MM-DD HH:mm:ss"),
                moment(nightStart).format("YYYY-MM-DD HH:mm:ss"),
              ],
            );

            const mergedDay = mergeLogs(dayLogs);

            const mergedNight = mergeLogs(nightLogs);

            let nightMin = 0;

            mergedNight.forEach((l) => {
              nightMin += minutesInWindow(
                new Date(l.clock_in),
                new Date(l.clock_out),
                nightStart,
                nightEnd,
              );
            });

            const nightThresholdMin = nightRule
              ? parseFloat(nightRule.min_hours) * 60
              : 11 * 60;

            const isNightQualified = nightMin >= nightThresholdMin;

            let dayMin = 0;

            for (const l of mergedDay) {
              let start = new Date(l.clock_in);

              let end = new Date(l.clock_out);

              // ===== PREVIOUS NIGHT BONUS =====

              if (!isSunday) {
                const isEarlyMorning = start.getHours() < nightEndHour;

                if (isEarlyMorning) {
                  const prevDate = moment(date)
                    .subtract(1, "day")
                    .format("YYYY-MM-DD");

                  const prevNightStart = moment(prevDate)
                    .set({
                      hour: nightStartHour,
                      minute: 0,
                      second: 0,
                      millisecond: 0,
                    })
                    .toDate();

                  const prevNightEnd = moment(prevDate)
                    .add(1, "day")
                    .set({
                      hour: nightEndHour,
                      minute: 0,
                      second: 0,
                      millisecond: 0,
                    })
                    .toDate();

                  const [prevNightLogs] = await db.promise().query(
                    `
                      SELECT clock_in, clock_out
                      FROM attendance_logs
                      WHERE employee_id = ?
                      AND attendance_date IN (?, ?)
                      ORDER BY clock_in
                    `,
                    [empId, prevDate, date],
                  );

                  let prevNightMin = 0;

                  prevNightLogs.forEach((p) => {
                    prevNightMin += minutesInWindow(
                      new Date(p.clock_in),
                      new Date(p.clock_out),
                      prevNightStart,
                      prevNightEnd,
                    );
                  });

                  const prevNightQualified =
                    prevNightMin >= parseFloat(nightRule.min_hours) * 60;

                  if (prevNightQualified) {
                    const cutoff = moment(start)
                      .set({
                        hour: nightEndHour,
                        minute: 0,
                        second: 0,
                        millisecond: 0,
                      })
                      .toDate();

                    if (end <= cutoff) {
                      continue;
                    }

                    start = cutoff;
                  }
                }
              }

              // ===== SAME DAY NIGHT BONUS =====

              if (isNightQualified && !isSunday) {
                const sameDateNightCutoff = moment(date)
                  .set({
                    hour: nightStartHour,
                    minute: 0,
                    second: 0,
                    millisecond: 0,
                  })
                  .toDate();

                if (start >= sameDateNightCutoff) {
                  continue;
                }

                if (end > sameDateNightCutoff) {
                  end = sameDateNightCutoff;
                }
              }

              dayMin += minutesInWindow(start, end, dayStart, dayEnd);
            }

            return {
              dayMin: Math.round(dayMin),
              nightMin: Math.round(nightMin),
            };
          };

          // =========================================================
          // ================= REAL DISPLAY WORK =====================
          // =========================================================

          // ⚠️ SIRF DISPLAY KE LIYE
          // BONUS LOGIC KO TOUCH NAHI KARTA

          const calculateRealWorkSplit = async (empId, date) => {
            // =========================================
            // CURRENT DATE ONLY
            // =========================================

            const dayStart = moment(date).startOf("day").toDate();

            const dayEnd = moment(date).endOf("day").toDate();

            // 08:00 AM
            const dayWindowStart = moment(date)
              .set({
                hour: 8,
                minute: 0,
                second: 0,
                millisecond: 0,
              })
              .toDate();

            // 08:00 PM
            const dayWindowEnd = moment(date)
              .set({
                hour: 20,
                minute: 0,
                second: 0,
                millisecond: 0,
              })
              .toDate();

            // =========================================
            // ONLY CURRENT DATE LOGS
            // =========================================

            const [logs] = await db.promise().query(
              `       SELECT clock_in, clock_out
      FROM attendance_logs
      WHERE employee_id = ?
      AND attendance_date = ?
      ORDER BY clock_in
    `,
              [empId, date],
            );

            const mergedLogs = mergeLogs(logs);

            let realDayMin = 0;

            let realNightMin = 0;

            mergedLogs.forEach((l) => {
              const start = new Date(l.clock_in);

              const end = new Date(l.clock_out);

              // =========================================
              // MORNING CONTINUATION
              // =========================================
              // 12 AM se jo shift continue hui
              // usko pura NIGHT count karenge

              const isMorningContinuation = start.getHours() < 8;

              if (isMorningContinuation) {
                realNightMin += (end - start) / 60000;
              } else {
                // =========================================
                // DAY
                // 08 AM → 08 PM
                // =========================================

                realDayMin += minutesInWindow(
                  start,
                  end,
                  dayWindowStart,
                  dayWindowEnd,
                );

                // =========================================
                // NIGHT
                // 08 PM → 11:59 PM
                // =========================================

                realNightMin += minutesInWindow(
                  start,
                  end,
                  dayWindowEnd,
                  dayEnd,
                );
              }
            });

            return {
              realDayMin: Math.round(realDayMin),

              realNightMin: Math.round(realNightMin),

              totalReal: Math.round(realDayMin + realNightMin),
            };
          };

          // =========================================================
          // ================= BONUS FUNCTION ========================
          // =========================================================

          // ⚠️ TOUCH MAT KARNA

          const calculateBonus = (type, isNight, nightMin, dayMin) => {
            let minutesForRule;

            if (isNight) {
              minutesForRule = nightMin;
            } else if (type === "Weekoff") {
              minutesForRule = dayMin;
            } else {
              minutesForRule = dayMin;
            }

            if (!minutesForRule) return "00:00:00";

            let applicableRules = shiftRules.filter((r) => {
              if (r.day_type === "Weekoff" && type === "Weekoff") return true;

              if (r.day_type === "Night" && isNight) return true;

              if (r.day_type === "General" && !isNight && type === "General")
                return true;

              return false;
            });

            let bestRule = null;

            for (let r of applicableRules) {
              const minH = parseFloat(r.min_hours) * 60;

              const maxH = parseFloat(r.max_hours) * 60;

              if (minutesForRule >= minH && minutesForRule <= maxH) {
                if (!bestRule || minH > parseFloat(bestRule.min_hours) * 60) {
                  bestRule = r;
                }
              }
            }

            if (!bestRule) return "00:00:00";

            return formatMinutes(timeStrToMin(bestRule.bonus_time));
          };

          // =========================================================
          // ================= INSERT ATTENDANCE =====================
          // =========================================================

          const sortedKeys = Object.keys(bonusMap).sort((a, b) =>
            bonusMap[a].date.localeCompare(bonusMap[b].date),
          );

          for (let key of sortedKeys) {
            const e = bonusMap[key];

            const [emp] = await db.promise().query(
              `       SELECT *
      FROM employees
      WHERE staff_id=? OR emp_id_m=?
    `,
              [e.empCode, e.empCode],
            );

            if (!emp.length) continue;

            const employee = emp[0];

            const empId = employee.id;

            const [logs] = await db.promise().query(
              `       SELECT clock_in, clock_out
      FROM attendance_logs
      WHERE employee_id=?
      AND attendance_date=?
      ORDER BY clock_in
    `,
              [empId, e.date],
            );

            let firstIn = "00:00:00";

            let lastOut = "00:00:00";

            if (logs.length) {
              firstIn = logs[0].clock_in;

              lastOut = logs[logs.length - 1].clock_out;
            }

            const hasLogs = logs.length > 0;

            const isSunday = moment(e.date).day() === 0;

            let status = "present";

            let overtime = "00:00:00";

            let dayWork = "00:00:00";

            let nightWork = "00:00:00";

            let actualWork = "00:00:00";

            let payableWork = "00:00:00";

            let actualMin = 0;

            // =========================================
            // PAYMENT VARIABLES
            // =========================================

            let payableDayMinutes = 0;

            let payableNightMinutes = 0;

            let bonusMinutes = 0;

            let paymentType = "DAY";

            let dayAmount = 0;

            let nightAmount = 0;

            let bonusAmount = 0;

            let totalAmount = 0;

            if (!hasLogs) {
              status = isSunday ? "weekoff" : "absent";
            } else {
              // =========================================
              // BONUS LOGIC
              // =========================================

              const { dayMin, nightMin } = await calculateActualWork(
                empId,
                e.date,
              );

              // =========================================
              // REAL DISPLAY
              // =========================================

              const { realDayMin, realNightMin, totalReal } =
                await calculateRealWorkSplit(empId, e.date);

              actualMin = totalReal;

              // =========================================
              // NIGHT QUALIFIED
              // =========================================

              const nightThresholdMin = nightRule
                ? parseFloat(nightRule.min_hours) * 60
                : 11 * 60;

              const isNight = nightMin >= nightThresholdMin;

              // =========================================
              // BONUS
              // =========================================

              const type = isSunday ? "Weekoff" : "General";

              overtime = calculateBonus(type, isNight, nightMin, dayMin);

              // =========================================
              // DISPLAY
              // =========================================

              actualWork = formatMinutes(actualMin);

              dayWork = formatMinutes(realDayMin);

              nightWork = formatMinutes(realNightMin);

              // =========================================
              // PAYABLE
              // =========================================

              const payableMin = actualMin + timeStrToMin(overtime);

              payableWork = formatMinutes(payableMin);

              // =========================================
              // PAYABLE MINUTES
              // =========================================

              payableDayMinutes = realDayMin;

              payableNightMinutes = realNightMin;

              bonusMinutes = timeStrToMin(overtime);

              // =========================================
              // PAYMENT TYPE
              // =========================================

              // ❌ OLD
              // paymentType = realNightMin > realDayMin ? "NIGHT" : "DAY";

              // ✅ NEW
              paymentType = isNight ? "NIGHT" : "DAY";

              // =========================================
              // DAY AMOUNT
              // =========================================

              dayAmount = (
                (payableDayMinutes / 60) *
                parseFloat(employee.day_pay_per_hour || 0)
              ).toFixed(2);

              // =========================================
              // NIGHT RATE
              // =========================================

              let nightRate = parseFloat(employee.night_pay_8hr || 0);

              // =========================================
              // 19 NIGHT SLAB
              // =========================================

              if (
                employee.is_night_bonus_applicable &&
                paymentType === "NIGHT"
              ) {
                const [nightCountRows] = await db.promise().query(
                  `
      SELECT COUNT(*) as totalNight
      FROM attendances
      WHERE employee_id=?
      AND payment_type='NIGHT'
      AND MONTH(attendance_date)=MONTH(?)
      AND YEAR(attendance_date)=YEAR(?)
    `,
                  [empId, e.date, e.date],
                );

                const totalNightShift = nightCountRows[0]?.totalNight || 0;

                // Current shift include karne ke liye
                const currentNightCount = totalNightShift + 1;

                if (currentNightCount >= 19) {
                  nightRate = parseFloat(employee.night_pay_19days || 0);
                }
              }

              // =========================================
              // NIGHT AMOUNT
              // =========================================

              nightAmount = (
                (payableNightMinutes / (8 * 60)) *
                nightRate
              ).toFixed(2);

              // =========================================
              // BONUS AMOUNT
              // =========================================

              bonusAmount = (
                (bonusMinutes / 60) *
                parseFloat(employee.bonus_pay_per_hour || 0)
              ).toFixed(2);

              // =========================================
              // TOTAL
              // =========================================

              totalAmount = (
                parseFloat(dayAmount) +
                parseFloat(nightAmount) +
                parseFloat(bonusAmount)
              ).toFixed(2);
            }

            // =========================================
            // INSERT
            // =========================================

            await db.promise().query(
              `       INSERT INTO attendances
      (
        employee_id,
        attendance_date,
        clock_in,
        clock_out,
        total_work,
        actual_work,
        payable_work,
        overtime,
        attendance_status,
        day_work,
        night_work,
        payable_day_minutes,
        payable_night_minutes,
        bonus_minutes,
        payment_type,
        day_amount,
        night_amount,
        bonus_amount,
        total_amount
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
              [
                empId,
                e.date,
                firstIn,
                lastOut,
                actualWork,
                actualWork,
                payableWork,
                overtime,
                status,
                dayWork,
                nightWork,
                payableDayMinutes,
                payableNightMinutes,
                bonusMinutes,
                paymentType,
                dayAmount,
                nightAmount,
                bonusAmount,
                totalAmount,
              ],
            );
          }

          return res.json({
            success: true,
            message: "Attendance uploaded successfully ✅",
          });
        } catch (err) {
          console.error(err);

          return res.status(500).json({
            error: "DB error",
          });
        }
      });
  } catch (err) {
    console.error(err);

    return res.status(500).json({
      error: "Upload error",
    });
  }
};

export const uploadAttendance = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded" });
    }

    const formatTime = (t) => {
      if (!t) return null;

      let str = t.toString().trim();

      if (str.includes(":")) return str;

      let parts = str.split(".");

      let h = parts[0] || "00";
      let m = parts[1] || "00";

      if (m.length === 1) m = m + "0";

      return `${h.padStart(2, "0")}:${m.padStart(2, "0")}:00`;
    };

    const formatMinutes = (min) => {
      if (!min && min !== 0) return "00:00:00";

      const h = Math.floor(min / 60);

      const m = min % 60;

      return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00`;
    };

    const timeStrToMin = (t) => {
      if (!t) return 0;

      const [h, m] = t.split(":").map(Number);

      return h * 60 + (m || 0);
    };

    const mergeLogs = (logs) => {
      if (!logs.length) return [];

      let merged = [];

      let current = { ...logs[0] };

      for (let i = 1; i < logs.length; i++) {
        let next = logs[i];

        let currOut = moment(current.clock_out);

        let nextIn = moment(next.clock_in);

        let diff = nextIn.diff(currOut, "minutes");

        if (diff <= 5) {
          current.clock_out = next.clock_out;
        } else {
          merged.push(current);
          current = { ...next };
        }
      }

      merged.push(current);

      return merged;
    };

    const minutesInWindow = (logStart, logEnd, windowStart, windowEnd) => {
      const start = Math.max(logStart.getTime(), windowStart.getTime());

      const end = Math.min(logEnd.getTime(), windowEnd.getTime());

      if (end <= start) return 0;

      return (end - start) / 60000;
    };

    const filePath = req.file.path;

    let results = [];

    fs.createReadStream(filePath)
      .pipe(csv())
      .on("data", (d) => results.push(d))
      .on("end", async () => {
        try {
          let minDate = null;
          let maxDate = null;

          const empCodes = new Set();

          // ================= DATE RANGE =================

          for (let row of results) {
            const empCode = row["Emp code"];

            const dateRaw = row["Att Date"];

            if (!empCode || !dateRaw) continue;

            const date = moment(dateRaw, "DD-MM-YYYY").format("YYYY-MM-DD");

            if (!minDate || date < minDate) minDate = date;

            if (!maxDate || date > maxDate) maxDate = date;

            empCodes.add(empCode);
          }

          // ================= DELETE OLD =================

          for (let code of empCodes) {
            const [emp] = await db.promise().query(
              `
              SELECT id
              FROM employees
              WHERE staff_id=? OR emp_id_m=?
            `,
              [code, code],
            );

            if (!emp.length) continue;

            const empId = emp[0].id;

            await db.promise().query(
              `
              DELETE FROM attendance_logs
              WHERE employee_id=?
              AND DATE(clock_in) BETWEEN ? AND ?
            `,
              [empId, minDate, maxDate],
            );

            await db.promise().query(
              `
              DELETE FROM attendances
              WHERE employee_id=?
              AND attendance_date BETWEEN ? AND ?
            `,
              [empId, minDate, maxDate],
            );
          }

          // ================= INSERT LOGS =================

          for (let row of results) {
            const empCode = row["Emp code"];

            const dateRaw = row["Att Date"];

            const inRaw = row["In Time"];

            const outRaw = row["Out Time"];

            if (!empCode || !dateRaw) continue;

            const [emp] = await db.promise().query(
              `
              SELECT id
              FROM employees
              WHERE staff_id=? OR emp_id_m=?
            `,
              [empCode, empCode],
            );

            if (!emp.length) continue;

            const empId = emp[0].id;

            const date = moment(dateRaw, "DD-MM-YYYY").format("YYYY-MM-DD");

            if (inRaw && outRaw) {
              let inMoment = moment(`${date} ${formatTime(inRaw)}`);

              let outMoment = moment(`${date} ${formatTime(outRaw)}`);

              // cross midnight

              if (outMoment.diff(inMoment, "hours") < 0) {
                outMoment.add(1, "day");
              }

              await db.promise().query(
                `
                INSERT INTO attendance_logs
                (
                  employee_id,
                  attendance_date,
                  clock_in,
                  clock_out
                )
                VALUES (?, ?, ?, ?)
              `,
                [empId, date, inMoment.format(), outMoment.format()],
              );
            }
          }

          // ================= SHIFT RULES =================

          const [shiftRules] = await db.promise().query(`
              SELECT *
              FROM shift_bonus_rules
            `);

          const nightRule = shiftRules.find((r) => r.day_type === "Night");

          const nightStartHour = nightRule
            ? parseInt(nightRule.start_time.split(":")[0])
            : 20;

          const nightEndHour = nightRule
            ? (() => {
                const [h, m] = nightRule.end_time.split(":").map(Number);

                return m > 0 ? h + 1 : h;
              })()
            : 8;

          // ================= BONUS MAP =================

          const bonusMap = {};

          for (let row of results) {
            const empCode = row["Emp code"];

            const dateRaw = row["Att Date"];

            if (!empCode || !dateRaw) continue;

            const date = moment(dateRaw, "DD-MM-YYYY").format("YYYY-MM-DD");

            const key = `${empCode}_${date}`;

            if (!bonusMap[key]) {
              bonusMap[key] = {
                empCode,
                date,
              };
            }
          }

          // =========================================================
          // ================= EXISTING BONUS LOGIC ==================
          // =========================================================

          // ⚠️ IS FUNCTION KO TOUCH NAHI KIYA
          // BONUS SAME RAHEGA

          const calculateActualWork = async (empId, date) => {
            const dayStart = moment(date).startOf("day").toDate();

            const dayEnd = moment(date).endOf("day").toDate();

            const isSaturday = moment(date).day() === 6;

            const isSunday = moment(date).day() === 0;

            const nightStart = moment(date)
              .set({
                hour: nightStartHour,
                minute: 0,
                second: 0,
                millisecond: 0,
              })
              .toDate();

            const nightEnd = isSaturday
              ? moment(date).endOf("day").toDate()
              : moment(date)
                  .add(1, "day")
                  .set({
                    hour: nightEndHour,
                    minute: 0,
                    second: 0,
                    millisecond: 0,
                  })
                  .toDate();

            const nextDate = moment(date).add(1, "day").format("YYYY-MM-DD");

            // ===== DAY LOGS =====

            const [dayLogs] = await db.promise().query(
              `
              SELECT clock_in, clock_out
              FROM attendance_logs
              WHERE employee_id = ?
              AND attendance_date = ?
              AND clock_in < ?
              AND clock_out > ?
              ORDER BY clock_in
            `,
              [
                empId,
                date,
                moment(dayEnd).format("YYYY-MM-DD HH:mm:ss"),
                moment(dayStart).format("YYYY-MM-DD HH:mm:ss"),
              ],
            );

            // ===== NIGHT LOGS =====

            const [nightLogs] = await db.promise().query(
              `
                SELECT clock_in, clock_out
                FROM attendance_logs
                WHERE employee_id = ?
                AND attendance_date IN (?, ?)
                AND clock_in < ?
                AND clock_out > ?
                ORDER BY clock_in
              `,
              [
                empId,
                date,
                nextDate,
                moment(nightEnd).format("YYYY-MM-DD HH:mm:ss"),
                moment(nightStart).format("YYYY-MM-DD HH:mm:ss"),
              ],
            );

            const mergedDay = mergeLogs(dayLogs);

            const mergedNight = mergeLogs(nightLogs);

            let nightMin = 0;

            mergedNight.forEach((l) => {
              nightMin += minutesInWindow(
                new Date(l.clock_in),
                new Date(l.clock_out),
                nightStart,
                nightEnd,
              );
            });

            const nightThresholdMin = nightRule
              ? parseFloat(nightRule.min_hours) * 60
              : 11 * 60;

            const isNightQualified = nightMin >= nightThresholdMin;

            let dayMin = 0;

            for (const l of mergedDay) {
              let start = new Date(l.clock_in);

              let end = new Date(l.clock_out);

              // ===== PREVIOUS NIGHT BONUS =====

              if (!isSunday) {
                const isEarlyMorning = start.getHours() < nightEndHour;

                if (isEarlyMorning) {
                  const prevDate = moment(date)
                    .subtract(1, "day")
                    .format("YYYY-MM-DD");

                  const prevNightStart = moment(prevDate)
                    .set({
                      hour: nightStartHour,
                      minute: 0,
                      second: 0,
                      millisecond: 0,
                    })
                    .toDate();

                  const prevNightEnd = moment(prevDate)
                    .add(1, "day")
                    .set({
                      hour: nightEndHour,
                      minute: 0,
                      second: 0,
                      millisecond: 0,
                    })
                    .toDate();

                  const [prevNightLogs] = await db.promise().query(
                    `
                      SELECT clock_in, clock_out
                      FROM attendance_logs
                      WHERE employee_id = ?
                      AND attendance_date IN (?, ?)
                      ORDER BY clock_in
                    `,
                    [empId, prevDate, date],
                  );

                  let prevNightMin = 0;

                  prevNightLogs.forEach((p) => {
                    prevNightMin += minutesInWindow(
                      new Date(p.clock_in),
                      new Date(p.clock_out),
                      prevNightStart,
                      prevNightEnd,
                    );
                  });

                  const prevNightQualified =
                    prevNightMin >= parseFloat(nightRule.min_hours) * 60;

                  if (prevNightQualified) {
                    const cutoff = moment(start)
                      .set({
                        hour: nightEndHour,
                        minute: 0,
                        second: 0,
                        millisecond: 0,
                      })
                      .toDate();

                    if (end <= cutoff) {
                      continue;
                    }

                    start = cutoff;
                  }
                }
              }

              // ===== SAME DAY NIGHT BONUS =====

              if (isNightQualified && !isSunday) {
                const sameDateNightCutoff = moment(date)
                  .set({
                    hour: nightStartHour,
                    minute: 0,
                    second: 0,
                    millisecond: 0,
                  })
                  .toDate();

                if (start >= sameDateNightCutoff) {
                  continue;
                }

                if (end > sameDateNightCutoff) {
                  end = sameDateNightCutoff;
                }
              }

              dayMin += minutesInWindow(start, end, dayStart, dayEnd);
            }

            return {
              dayMin: Math.round(dayMin),
              nightMin: Math.round(nightMin),
            };
          };

          // =========================================================
          // ================= REAL DISPLAY WORK =====================
          // =========================================================

          // ⚠️ SIRF DISPLAY KE LIYE
          // BONUS LOGIC KO TOUCH NAHI KARTA

          const calculateRealWorkSplit = async (empId, date) => {
            // =========================================
            // CURRENT DATE ONLY
            // =========================================

            const dayStart = moment(date).startOf("day").toDate();

            const dayEnd = moment(date).endOf("day").toDate();

            // 08:00 AM
            const dayWindowStart = moment(date)
              .set({
                hour: 8,
                minute: 0,
                second: 0,
                millisecond: 0,
              })
              .toDate();

            // 08:00 PM
            const dayWindowEnd = moment(date)
              .set({
                hour: 20,
                minute: 0,
                second: 0,
                millisecond: 0,
              })
              .toDate();

            // =========================================
            // ONLY CURRENT DATE LOGS
            // =========================================

            const [logs] = await db.promise().query(
              `       SELECT clock_in, clock_out
      FROM attendance_logs
      WHERE employee_id = ?
      AND attendance_date = ?
      ORDER BY clock_in
    `,
              [empId, date],
            );

            const mergedLogs = mergeLogs(logs);

            let realDayMin = 0;

            let realNightMin = 0;

            mergedLogs.forEach((l) => {
              const start = new Date(l.clock_in);

              const end = new Date(l.clock_out);

              // =========================================
              // MORNING CONTINUATION
              // =========================================
              // 12 AM se jo shift continue hui
              // usko pura NIGHT count karenge

              const isMorningContinuation = start.getHours() < 8;

              if (isMorningContinuation) {
                realNightMin += (end - start) / 60000;
              } else {
                // =========================================
                // DAY
                // 08 AM → 08 PM
                // =========================================

                realDayMin += minutesInWindow(
                  start,
                  end,
                  dayWindowStart,
                  dayWindowEnd,
                );

                // =========================================
                // NIGHT
                // 08 PM → 11:59 PM
                // =========================================

                realNightMin += minutesInWindow(
                  start,
                  end,
                  dayWindowEnd,
                  dayEnd,
                );
              }
            });

            return {
              realDayMin,

              realNightMin,

              totalReal: realDayMin + realNightMin,
            };
          };

          // =========================================================
          // ================= BONUS FUNCTION ========================
          // =========================================================

          // ⚠️ TOUCH MAT KARNA

          const calculateBonus = (type, isNight, nightMin, dayMin) => {
            let minutesForRule;

            if (isNight) {
              minutesForRule = nightMin;
            } else if (type === "Weekoff") {
              minutesForRule = dayMin;
            } else {
              minutesForRule = dayMin;
            }

            if (!minutesForRule) return "00:00:00";

            let applicableRules = shiftRules.filter((r) => {
              if (r.day_type === "Weekoff" && type === "Weekoff") return true;

              if (r.day_type === "Night" && isNight) return true;

              if (r.day_type === "General" && !isNight && type === "General")
                return true;

              return false;
            });

            let bestRule = null;

            for (let r of applicableRules) {
              const minH = parseFloat(r.min_hours) * 60;

              const maxH = parseFloat(r.max_hours) * 60;

              if (minutesForRule >= minH && minutesForRule <= maxH) {
                if (!bestRule || minH > parseFloat(bestRule.min_hours) * 60) {
                  bestRule = r;
                }
              }
            }

            if (!bestRule) return "00:00:00";

            return formatMinutes(timeStrToMin(bestRule.bonus_time));
          };

          // =========================================================
          // ================= INSERT ATTENDANCE =====================
          // =========================================================

          const sortedKeys = Object.keys(bonusMap).sort((a, b) =>
            bonusMap[a].date.localeCompare(bonusMap[b].date),
          );

          for (let key of sortedKeys) {
            const e = bonusMap[key];

            const [emp] = await db.promise().query(
              `       SELECT *
      FROM employees
      WHERE staff_id=? OR emp_id_m=?
    `,
              [e.empCode, e.empCode],
            );

            if (!emp.length) continue;

            const employee = emp[0];

            const empId = employee.id;

            const [logs] = await db.promise().query(
              `       SELECT clock_in, clock_out
      FROM attendance_logs
      WHERE employee_id=?
      AND attendance_date=?
      ORDER BY clock_in
    `,
              [empId, e.date],
            );

            let firstIn = "00:00:00";

            let lastOut = "00:00:00";

            if (logs.length) {
              firstIn = logs[0].clock_in;

              lastOut = logs[logs.length - 1].clock_out;
            }

            const hasLogs = logs.length > 0;

            const isSunday = moment(e.date).day() === 0;

            let status = "present";

            let overtime = "00:00:00";

            let dayWork = "00:00:00";

            let nightWork = "00:00:00";

            let actualWork = "00:00:00";

            let payableWork = "00:00:00";

            let actualMin = 0;

            // =========================================
            // PAYMENT VARIABLES
            // =========================================

            let payableDayMinutes = 0;

            let payableNightMinutes = 0;

            let bonusMinutes = 0;

            let paymentType = "DAY";

            let dayAmount = 0;

            let nightAmount = 0;

            let bonusAmount = 0;

            let totalAmount = 0;

            if (!hasLogs) {
              status = isSunday ? "weekoff" : "absent";
            } else {
              // =========================================
              // BONUS LOGIC
              // =========================================

              const { dayMin, nightMin } = await calculateActualWork(
                empId,
                e.date,
              );

              // =========================================
              // REAL DISPLAY
              // =========================================

              const { realDayMin, realNightMin, totalReal } =
                await calculateRealWorkSplit(empId, e.date);

              actualMin = totalReal;

              // =========================================
              // NIGHT QUALIFIED
              // =========================================

              const nightThresholdMin = nightRule
                ? parseFloat(nightRule.min_hours) * 60
                : 11 * 60;

              const isNight = nightMin >= nightThresholdMin;

              // =========================================
              // BONUS
              // =========================================

              const type = isSunday ? "Weekoff" : "General";

              overtime = calculateBonus(type, isNight, nightMin, dayMin);

              // =========================================
              // DISPLAY
              // =========================================

              actualWork = formatMinutes(actualMin);

              dayWork = formatMinutes(realDayMin);

              nightWork = formatMinutes(realNightMin);

              // =========================================
              // PAYABLE
              // =========================================

              const payableMin = actualMin;

              payableWork = formatMinutes(payableMin);

              // =========================================
              // PAYABLE MINUTES
              // =========================================

              payableDayMinutes = realDayMin;

              payableNightMinutes = realNightMin;

              bonusMinutes = timeStrToMin(overtime);

              // =========================================
              // PAYMENT TYPE
              // =========================================

              // ❌ OLD
              // paymentType = realNightMin > realDayMin ? "NIGHT" : "DAY";

              // ✅ NEW
              paymentType = isNight ? "NIGHT" : "DAY";

              // =========================================
              // DAY AMOUNT
              // =========================================

              dayAmount = (
                (payableDayMinutes / 60) *
                parseFloat(employee.day_pay_per_hour || 0)
              ).toFixed(2);

              // =========================================
              // NIGHT RATE
              // =========================================

              let nightRate = parseFloat(employee.night_pay_8hr || 0);

              let totalNightShift = 0;

              // =========================================
              // 19 NIGHT SLAB
              // =========================================

              if (
                employee.is_night_bonus_applicable &&
                paymentType === "NIGHT"
              ) {
                const [nightCountRows] = await db.promise().query(
                  `
      SELECT COUNT(*) as totalNight
      FROM attendances
      WHERE employee_id=?
      AND payment_type='NIGHT'
      AND MONTH(attendance_date)=MONTH(?)
      AND YEAR(attendance_date)=YEAR(?)
    `,
                  [empId, e.date, e.date],
                );

                totalNightShift = nightCountRows[0]?.totalNight || 0;

                // CURRENT SHIFT INCLUDE

                totalNightShift += 1;

                if (totalNightShift >= 19) {
                  nightRate = parseFloat(employee.night_pay_19days || 0);
                }
              }

              // =========================================
              // NIGHT AMOUNT
              // =========================================

              nightAmount = (
                (payableNightMinutes / (8 * 60)) *
                nightRate
              ).toFixed(2);

              // =========================================
              // BONUS RATE
              // =========================================

              let bonusRate = 0;

              if (bonusMinutes > 0) {
                // 19+ NIGHT SHIFT

                if (totalNightShift >= 19) {
                  bonusRate = 40;
                } else {
                  bonusRate = 20;
                }
              }

              // =========================================
              // BONUS AMOUNT
              // =========================================

              bonusAmount = (bonusMinutes / 60) * bonusRate;

              // =========================================
              // TOTAL
              // =========================================

              totalAmount =
                parseFloat(dayAmount || 0) +
                parseFloat(nightAmount || 0) +
                parseFloat(bonusAmount || 0);

              // =========================================
              // FINAL DECIMAL
              // =========================================

              dayAmount = Number(dayAmount).toFixed(2);

              nightAmount = Number(nightAmount).toFixed(2);

              bonusAmount = Number(bonusAmount).toFixed(2);

              totalAmount = Number(totalAmount).toFixed(2);
            }

            // =========================================
            // INSERT
            // =========================================

            await db.promise().query(
              `       INSERT INTO attendances
      (
        employee_id,
        attendance_date,
        clock_in,
        clock_out,
        total_work,
        actual_work,
        payable_work,
        overtime,
        attendance_status,
        day_work,
        night_work,
        payable_day_minutes,
        payable_night_minutes,
        bonus_minutes,
        payment_type,
        day_amount,
        night_amount,
        bonus_amount,
        total_amount
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
              [
                empId,
                e.date,
                firstIn,
                lastOut,
                actualWork,
                actualWork,
                payableWork,
                overtime,
                status,
                dayWork,
                nightWork,
                payableDayMinutes,
                payableNightMinutes,
                bonusMinutes,
                paymentType,
                dayAmount,
                nightAmount,
                bonusAmount,
                totalAmount,
              ],
            );
          }

          return res.json({
            success: true,
            message: "Attendance uploaded successfully ✅",
          });
        } catch (err) {
          console.error(err);

          return res.status(500).json({
            error: "DB error",
          });
        }
      });
  } catch (err) {
    console.error(err);

    return res.status(500).json({
      error: "Upload error",
    });
  }
};

export const getAttendanceByMonth = async (req, res) => {
  try {
    const { employee_id, month, year } = req.query;

    if (!employee_id || !month || !year) {
      return res.status(400).json({
        error: "employee_id, month and year are required",
      });
    }

    // ===== FETCH SHIFT RULES =====
    const [shiftRules] = await db
      .promise()
      .query(`SELECT * FROM shift_bonus_rules`);

    const nightRule = shiftRules.find((r) => r.day_type === "Night");

    const nightStartHour = nightRule
      ? parseInt(nightRule.start_time.split(":")[0])
      : 20;

    const nightEndHour = nightRule
      ? (() => {
          const [h, m] = nightRule.end_time.split(":").map(Number);
          return m > 0 ? h + 1 : h;
        })()
      : 8;

    const nightStartStr = `${String(nightStartHour).padStart(2, "0")}:00:00`;
    const nightEndStr = `${String(nightEndHour).padStart(2, "0")}:00:00`;

    // ===== STEP 1: Fetch attendance rows =====
    const rows = await executeQuery(
      `
      SELECT
        e.id                                              AS employee_id,
        CONCAT(e.first_name, ' ', e.last_name)           AS employee,
        DATE_FORMAT(a.attendance_date, '%Y-%m-%d')        AS attendance_date,
        a.attendance_status,

        COALESCE(a.overtime,     '00:00:00') AS overtime,
        COALESCE(a.day_work,     '00:00:00') AS day_work,
        COALESCE(a.night_work,   '00:00:00') AS night_work,
        COALESCE(a.total_work,   '00:00:00') AS actual_work,
        COALESCE(a.time_late,    '00:00:00') AS time_late,
        COALESCE(a.early_leaving,'00:00:00') AS early_leaving,
        COALESCE(a.total_rest,   '00:00:00') AS total_rest,

        SEC_TO_TIME(
          TIME_TO_SEC(COALESCE(a.total_work, '00:00:00'))
          + TIME_TO_SEC(COALESCE(a.overtime, '00:00:00'))
        ) AS total_work,

        -- ✅ DAY logs: current date, clock_in < 20:00
        (
          SELECT GROUP_CONCAT(
            DATE_FORMAT(al2.clock_in, '%h:%i %p')
            ORDER BY al2.clock_in ASC
            SEPARATOR ', '
          )
          FROM attendance_logs al2
          WHERE al2.employee_id     = a.employee_id
            AND al2.attendance_date = a.attendance_date
            AND al2.clock_out       > CONCAT(DATE_FORMAT(a.attendance_date, '%Y-%m-%d '), ?)
            AND TIME(al2.clock_in)  < ?
        ) AS day_clock_in_list,

        (
          SELECT GROUP_CONCAT(
            DATE_FORMAT(al2.clock_out, '%h:%i %p')
            ORDER BY al2.clock_out ASC
            SEPARATOR ', '
          )
          FROM attendance_logs al2
          WHERE al2.employee_id     = a.employee_id
            AND al2.attendance_date = a.attendance_date
            AND al2.clock_out       > CONCAT(DATE_FORMAT(a.attendance_date, '%Y-%m-%d '), ?)
            AND TIME(al2.clock_in)  < ?
        ) AS day_clock_out_list,

        -- ✅ NIGHT part1: current date, clock_in >= 20:00
        (
          SELECT GROUP_CONCAT(
            DATE_FORMAT(al3.clock_in, '%h:%i %p')
            ORDER BY al3.clock_in ASC
            SEPARATOR ', '
          )
          FROM attendance_logs al3
          WHERE al3.employee_id     = a.employee_id
            AND al3.attendance_date = a.attendance_date
            AND TIME(al3.clock_in)  >= ?
        ) AS night_curr_in_list,

        (
          SELECT GROUP_CONCAT(
            DATE_FORMAT(al3.clock_out, '%h:%i %p')
            ORDER BY al3.clock_in ASC
            SEPARATOR ', '
          )
          FROM attendance_logs al3
          WHERE al3.employee_id     = a.employee_id
            AND al3.attendance_date = a.attendance_date
            AND TIME(al3.clock_in)  >= ?
        ) AS night_curr_out_list,

        -- ✅ NIGHT part2: next date, clock_in < 08:00
        (
          SELECT GROUP_CONCAT(
            DATE_FORMAT(al4.clock_in, '%h:%i %p')
            ORDER BY al4.clock_in ASC
            SEPARATOR ', '
          )
          FROM attendance_logs al4
          WHERE al4.employee_id     = a.employee_id
            AND al4.attendance_date = DATE_ADD(a.attendance_date, INTERVAL 1 DAY)
            AND TIME(al4.clock_in)  < ?
        ) AS night_next_in_list,

        (
          SELECT GROUP_CONCAT(
            DATE_FORMAT(al4.clock_out, '%h:%i %p')
            ORDER BY al4.clock_in ASC
            SEPARATOR ', '
          )
          FROM attendance_logs al4
          WHERE al4.employee_id     = a.employee_id
            AND al4.attendance_date = DATE_ADD(a.attendance_date, INTERVAL 1 DAY)
            AND TIME(al4.clock_in)  < ?
        ) AS night_next_out_list

      FROM attendances a
      JOIN employees e ON e.id = a.employee_id

      WHERE
        a.employee_id              = ?
        AND MONTH(a.attendance_date) = ?
        AND YEAR(a.attendance_date)  = ?

      ORDER BY a.attendance_date ASC
      `,
      [
        // day_clock_in_list
        nightEndStr,
        nightStartStr,
        // day_clock_out_list
        nightEndStr,
        nightStartStr,
        // night_curr_in_list
        nightStartStr,
        // night_curr_out_list
        nightStartStr,
        // night_next_in_list
        nightEndStr,
        // night_next_out_list
        nightEndStr,
        // WHERE
        employee_id,
        month,
        year,
      ],
    );

    // ===== STEP 2: Merge night_curr + night_next in JS =====
    // No UNION ALL in SQL — combine in Node.js instead
    const result = rows.map((row) => {
      const currIns = row.night_curr_in_list
        ? row.night_curr_in_list.split(", ")
        : [];
      const currOuts = row.night_curr_out_list
        ? row.night_curr_out_list.split(", ")
        : [];
      const nextIns = row.night_next_in_list
        ? row.night_next_in_list.split(", ")
        : [];
      const nextOuts = row.night_next_out_list
        ? row.night_next_out_list.split(", ")
        : [];

      // Combine: current date night logs first, then next date early morning logs
      const nightIns = [...currIns, ...nextIns].join(", ");
      const nightOuts = [...currOuts, ...nextOuts].join(", ");

      return {
        employee_id: row.employee_id,
        employee: row.employee,
        attendance_date: row.attendance_date,
        attendance_status: row.attendance_status,
        overtime: row.overtime,
        day_work: row.day_work,
        night_work: row.night_work,
        actual_work: row.actual_work,
        total_work: row.total_work,
        time_late: row.time_late,
        early_leaving: row.early_leaving,
        total_rest: row.total_rest,
        day_clock_in_list: row.day_clock_in_list || null,
        day_clock_out_list: row.day_clock_out_list || null,
        night_clock_in_list: nightIns || null,
        night_clock_out_list: nightOuts || null,
      };
    });

    res.json(result);
  } catch (err) {
    console.error("❌ Attendance fetch error:", err);
    res.status(500).json({ error: err.message });
  }
};

