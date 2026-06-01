import db from "../config/db.js";

export const getDashboardSummary = async (req, res) => {
  try {
    // ================= LAST MONTH =================
    const now = new Date();

    // Example:
    // May running => April data
    // June running => May data

    const firstDayLastMonth = new Date(
      now.getFullYear(),
      now.getMonth() - 1,
      1,
    );

    const lastDayLastMonth = new Date(now.getFullYear(), now.getMonth(), 0);

    const fromDate = firstDayLastMonth.toISOString().split("T")[0];

    const toDate = lastDayLastMonth.toISOString().split("T")[0];

    // ================= TOTAL EMPLOYEES =================
    const [employeeResult] = await db.promise().query(`
    SELECT COUNT(*) AS totalEmployees
    FROM employees
    WHERE role_users_id IS NOT NULL
    AND role_users_id != 1
  `);

    // ================= TOTAL SHIFTS =================
    const [shiftResult] = await db
      .promise()
      .query(`SELECT COUNT(*) AS totalShift FROM office_shifts`);

    // ================= ATTENDANCE =================
    const [attendanceRows] = await db.promise().query(
      `
      SELECT total_work, overtime
      FROM attendances
      WHERE attendance_date BETWEEN ? AND ?
      `,
      [fromDate, toDate],
    );

    // ================= TOTAL CALCULATION =================
    let totalWorkMinutes = 0;
    let totalBonusMinutes = 0;

    attendanceRows.forEach((row) => {
      // ===== WORK =====
      const work = row.total_work || "00:00";

      const workParts = work.split(":").map(Number);

      const wh = workParts[0] || 0;
      const wm = workParts[1] || 0;

      totalWorkMinutes += wh * 60 + wm;

      // ===== BONUS =====
      const bonus = row.overtime || "00:00";

      const bonusParts = bonus.split(":").map(Number);

      const bh = bonusParts[0] || 0;
      const bm = bonusParts[1] || 0;

      totalBonusMinutes += bh * 60 + bm;
    });

    // ================= FORMAT FUNCTION =================
    const formatMinutes = (minutes) => {
      const hrs = String(Math.floor(minutes / 60)).padStart(2, "0");

      const mins = String(minutes % 60).padStart(2, "0");

      return `${hrs}:${mins}`;
    };

    // ================= RESPONSE =================
    return res.status(200).json({
      totalEmployees: employeeResult[0]?.totalEmployees || 0,

      totalShift: shiftResult[0]?.totalShift || 0,

      totalWorkHours: formatMinutes(totalWorkMinutes),

      totalBonusHours: formatMinutes(totalBonusMinutes),
    });
  } catch (error) {
    console.error("Dashboard Summary Error:", error);

    return res.status(500).json({
      success: false,
      message: "Dashboard summary fetch failed",
      error: error.message,
    });
  }
};

// controller

export const getWorkChart = async (req, res) => {
  try {
    const now = new Date();

    // ===== LAST MONTH =====
    const firstDayLastMonth = new Date(
      now.getFullYear(),
      now.getMonth() - 1,
      1,
    );

    const lastDayLastMonth = new Date(now.getFullYear(), now.getMonth(), 0);

    const fromDate = firstDayLastMonth.toISOString().split("T")[0];

    const toDate = lastDayLastMonth.toISOString().split("T")[0];

    // ===== QUERY =====
    const [rows] = await db.promise().query(
      `
      SELECT
        attendance_date,
        total_work
      FROM attendances
      WHERE attendance_date BETWEEN ? AND ?
      ORDER BY attendance_date ASC
      `,
      [fromDate, toDate],
    );

    // ===== GROUP DAYWISE =====
    const grouped = {};

    rows.forEach((row) => {
      const date = row.attendance_date.toISOString().split("T")[0];

      if (!grouped[date]) {
        grouped[date] = 0;
      }

      const work = row.total_work || "00:00";

      const parts = work.split(":").map(Number);

      const h = parts[0] || 0;
      const m = parts[1] || 0;

      grouped[date] += h * 60 + m;
    });

    // ===== FINAL =====
    const result = Object.keys(grouped).map((date) => {
      const totalMinutes = grouped[date];

      const hrs = String(Math.floor(totalMinutes / 60)).padStart(2, "0");

      const mins = String(totalMinutes % 60).padStart(2, "0");

      return {
        date,
        total_work: `${hrs}:${mins}`,
      };
    });

    return res.status(200).json(result);
  } catch (error) {
    console.error("Work Chart Error:", error);

    return res.status(500).json({
      message: "Chart fetch failed",
    });
  }
};
