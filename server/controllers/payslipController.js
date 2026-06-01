import db from "../config/db.js";

// Helper: Execute query as promise (matching existing codebase pattern)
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

// Helper: Format currency
const fmtCurrency = (n) => {
  return `₹ ${Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

// Helper: Get month name
const getMonthName = (month) => {
  const months = ["", "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"];
  return months[month] || "";
};

// Helper: Generate attendance records for a month if not already present.
// This gives preview/generate flows a complete month baseline to count from.
const generateMonthAttendanceIfMissing = async (month, year) => {
  try {
    const monthYear = `${year}-${String(month).padStart(2, "0")}`;

    const existing = await executeQuery(
      `SELECT COUNT(*) as count FROM attendances WHERE MONTH(attendance_date) = ? AND YEAR(attendance_date) = ?`,
      [month, year],
    );

    if ((existing[0]?.count || 0) > 0) {
      console.log(`✅ Attendance already exists for ${monthYear}`);
      return;
    }

    console.log(`📅 Generating attendance baseline for ${monthYear}...`);

    const employees = await executeQuery(
      `SELECT id, office_shift_id FROM employees WHERE is_active = 1`,
    );

    const daysInMonth = new Date(year, month, 0).getDate();

    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      const holidays = await executeQuery(
        `SELECT id FROM calendar_events WHERE event_date = ? AND is_holiday_marked = 1`,
        [dateStr],
      );

      const dayOfWeek = new Date(year, month - 1, day)
        .toLocaleString("en-US", { weekday: "long" })
        .toLowerCase();

      for (const emp of employees) {
        let status = "present";

        if (holidays.length > 0) {
          status = "holiday";
        } else {
          const shifts = await executeQuery(
            `SELECT ${dayOfWeek}_in FROM office_shifts WHERE id = ?`,
            [emp.office_shift_id],
          );

          if (shifts.length === 0 || !shifts[0][`${dayOfWeek}_in`]) {
            status = "weekoff";
          }
        }

        await executeQuery(
          `INSERT INTO attendances (employee_id, attendance_date, attendance_status, clock_in_out)
           VALUES (?, ?, ?, 0)
           ON DUPLICATE KEY UPDATE attendance_status = VALUES(attendance_status)`,
          [emp.id, dateStr, status],
        );
      }
    }

    console.log(`✅ Attendance baseline generated for ${monthYear}`);
  } catch (err) {
    console.error("Generate month attendance error:", err);
  }
};

// =========================================
// GET AVAILABLE EMPLOYEES (no payslip yet for month/year)
// =========================================
export const getAvailableEmployees = async (req, res) => {
  try {
    const { month, year } = req.query;

    if (!month || !year) {
      return res.status(400).json({ success: false, message: "Month and year required" });
    }

    // Get employees who have monthly salary (gross_salary or total_gross > 0) 
    // and don't have payslip for this month/year
    const monthYear = `${year}-${month.toString().padStart(2, '0')}`;
    const sql = `
      SELECT 
        e.id,
        CONCAT(e.first_name, ' ', e.last_name) AS name,
        e.staff_id
      FROM employees e
      LEFT JOIN employee_salary_policies esp ON esp.employee_id = e.id AND esp.is_active = 1
      WHERE e.is_active = 1
        AND COALESCE(esp.monthly_gross, e.gross_salary, e.total_gross, e.basic_salary, 0) > 0
        AND NOT EXISTS (
          SELECT 1 FROM payslips p 
          WHERE p.employee_id = e.id 
            AND p.month_year = ?
        )
      ORDER BY e.first_name ASC
    `;

    const results = await executeQuery(sql, [monthYear]);

    res.json({ success: true, data: results });
  } catch (err) {
    console.error("Get Available Employees Error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// =========================================
// GET PAYSIP PREVIEW (without saving)
// =========================================
export const getPayslipPreview = async (req, res) => {
  try {
    const { employee_id, month, year } = req.query;

    if (!employee_id || !month || !year) {
      return res.status(400).json({ success: false, message: "Employee ID, month and year required" });
    }

    // Generate month attendance baseline if not exists (ensures data structure is ready)
    await generateMonthAttendanceIfMissing(parseInt(month), parseInt(year));

    // Check if payslip already exists
    const monthYear = `${year}-${month.toString().padStart(2, '0')}`;
    const existingCheck = await executeQuery(
      `SELECT id FROM payslips WHERE employee_id = ? AND month_year = ?`,
      [employee_id, monthYear]
    );

    if (existingCheck.length > 0) {
      return res.json({
        employee_id: parseInt(employee_id),
        month: parseInt(month),
        year: parseInt(year),
        alreadyGenerated: true,
        existing_payslip_id: existingCheck[0].id
      });
    }

    // Get employee details and prefer monthly salary from assignment table if present
    const empSql = `
      SELECT 
        e.id,
        CONCAT(e.first_name, ' ', e.last_name) AS employee_name,
        e.staff_id,
        d.department_name,
        des.designation_name,
        e.pf_uan_number,
        e.esic_ip_number,
        COALESCE(esp.monthly_gross, e.total_gross, e.gross_salary, e.basic_salary, 0) AS monthly_gross,
        esp.policy_id AS salary_policy_id,
        sp.title AS salary_policy_title,
        e.basic, e.vda, e.hra, e.washing_allowance, e.conveyance_allowance,
        e.travel_allowance, e.ex_gratia, e.medical, e.any_other,
        e.employee_pf, e.employee_esic, e.pt, e.mlwf, e.klwf,
        e.tds, e.advance, e.gmc_policy_deduction,
        c.company_name, c.addressLine AS company_address
      FROM employees e
      LEFT JOIN employee_salary_policies esp ON esp.employee_id = e.id AND esp.is_active = 1
      LEFT JOIN salary_policies sp ON sp.id = esp.policy_id
      LEFT JOIN departments d ON e.department_id = d.id
      LEFT JOIN designations des ON e.designation_id = des.id
      LEFT JOIN companies c ON e.company_id = c.id
      WHERE e.id = ? AND e.is_active = 1
    `;

    const empResults = await executeQuery(empSql, [employee_id]);

    if (empResults.length === 0) {
      return res.status(404).json({ success: false, message: "Employee not found" });
    }

    const employee = empResults[0];
    const monthlyGross = parseFloat(employee.monthly_gross || 0);

    if (monthlyGross === 0) {
      return res.status(400).json({ success: false, message: "Employee has no monthly salary configured" });
    }

    const attendanceSql = `
      SELECT COUNT(*) as present_days
      FROM attendances
      WHERE employee_id = ? AND MONTH(attendance_date) = ? AND YEAR(attendance_date) = ?
        AND (attendance_status = 'present' OR attendance_status = 'leave')
    `;
    const attendanceResults = await executeQuery(attendanceSql, [employee_id, month, year]);
    const presentDays = attendanceResults[0]?.present_days || 0;

    const perDayRate = monthlyGross / 30;
    const payableGross = perDayRate * presentDays;

    const earnings = [{ component: "Days Present", type: "calculated", value: presentDays, amount: Math.round(payableGross * 100) / 100 }];
    
    const earningComponents = [
      { key: 'basic', name: 'Basic' }, { key: 'vda', name: 'VDA' }, { key: 'hra', name: 'HRA' },
      { key: 'washing_allowance', name: 'Washing Allowance' }, { key: 'conveyance_allowance', name: 'Conveyance Allowance' },
      { key: 'travel_allowance', name: 'Travel Allowance' }, { key: 'ex_gratia', name: 'Ex Gratia' },
      { key: 'medical', name: 'Medical' }, { key: 'any_other', name: 'Other Allowance' }
    ];

    earningComponents.forEach(comp => {
      const value = parseFloat(employee[comp.key] || 0);
      if (value > 0) {
        earnings.push({ component: comp.name, type: "amount", value: value, amount: Math.round((value / 30 * presentDays) * 100) / 100 });
      }
    });

    const deductions = [];
    const deductionComponents = [
      { key: 'employee_pf', name: 'PF (Employee)' }, { key: 'employee_esic', name: 'ESIC (Employee)' },
      { key: 'pt', name: 'Professional Tax' }, { key: 'mlwf', name: 'MLWF' }, { key: 'klwf', name: 'KLWF' },
      { key: 'tds', name: 'TDS' }, { key: 'advance', name: 'Advance' }, { key: 'gmc_policy_deduction', name: 'GMC Policy' }
    ];

    deductionComponents.forEach(comp => {
      const value = parseFloat(employee[comp.key] || 0);
      if (value > 0) {
        deductions.push({ component: comp.name, type: "amount", value: value, amount: Math.round((value / 30 * presentDays) * 100) / 100 });
      }
    });

    const totalDeductions = deductions.reduce((sum, d) => sum + d.amount, 0);
    const netSalary = Math.max(0, payableGross - totalDeductions);

    res.json({
      employee_id: parseInt(employee_id),
      employee_name: employee.employee_name,
      staff_id: employee.staff_id,
      department_name: employee.department_name,
      designation_name: employee.designation_name,
      pf_uan_number: employee.pf_uan_number,
      esic_ip_number: employee.esic_ip_number,
      company_name: employee.company_name,
      company_address: employee.company_address,
      month: parseInt(month),
      year: parseInt(year),
      alreadyGenerated: false,
      attendance: {
        present_days: presentDays,
        total_days_checked: 30
      },
      salary: {
        monthly_gross: monthlyGross,
        per_day_rate: Math.round(perDayRate * 100) / 100,
        payable_gross: Math.round(payableGross * 100) / 100,
        earnings: earnings,
        deductions: deductions,
        total_deductions: Math.round(totalDeductions * 100) / 100,
        net_salary: Math.round(netSalary * 100) / 100
      }
    });

  } catch (err) {
    console.error("Preview Error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// =========================================
// GENERATE SINGLE PAYSLIP
// =========================================
export const generatePayslip = async (req, res) => {
  try {
    const { employee_id, month, year } = req.body;

    if (!employee_id || !month || !year) {
      return res.status(400).json({ success: false, message: "Employee ID, month and year required" });
    }

    // Generate month attendance baseline if not exists (ensures data structure is ready)
    await generateMonthAttendanceIfMissing(month, year);

    // Check if already exists
    const monthYear = `${year}-${month.toString().padStart(2, '0')}`;
    const existingCheck = await executeQuery(
      `SELECT id FROM payslips WHERE employee_id = ? AND month_year = ?`,
      [employee_id, monthYear]
    );

    if (existingCheck.length > 0) {
      return res.status(409).json({ success: false, message: "Payslip already exists for this employee/month/year" });
    }

    // Get employee details and prefer monthly salary from assignment table if present
    const empSql = `
      SELECT 
        e.id, CONCAT(e.first_name, ' ', e.last_name) AS employee_name, e.staff_id,
        d.department_name, des.designation_name, e.pf_uan_number, e.esic_ip_number,
        COALESCE(esp.monthly_gross, e.total_gross, e.gross_salary, e.basic_salary, 0) AS monthly_gross,
        esp.policy_id AS salary_policy_id,
        sp.title AS salary_policy_title,
        e.basic, e.vda, e.hra, e.washing_allowance, e.conveyance_allowance,
        e.travel_allowance, e.ex_gratia, e.medical, e.any_other,
        e.employee_pf, e.employee_esic, e.pt, e.mlwf, e.klwf, e.tds, e.advance, e.gmc_policy_deduction,
        c.company_name, c.addressLine AS company_address
      FROM employees e
      LEFT JOIN employee_salary_policies esp ON esp.employee_id = e.id AND esp.is_active = 1
      LEFT JOIN salary_policies sp ON sp.id = esp.policy_id
      LEFT JOIN departments d ON e.department_id = d.id
      LEFT JOIN designations des ON e.designation_id = des.id
      LEFT JOIN companies c ON e.company_id = c.id
      WHERE e.id = ? AND e.is_active = 1
    `;

    const empResults = await executeQuery(empSql, [employee_id]);

    if (empResults.length === 0) {
      return res.status(404).json({ success: false, message: "Employee not found" });
    }

    const employee = empResults[0];
    const monthlyGross = parseFloat(employee.monthly_gross || 0);

    if (monthlyGross === 0) {
      return res.status(400).json({ success: false, message: "Employee has no monthly salary configured" });
    }

    const attendanceSql = `SELECT COUNT(*) as present_days FROM attendances WHERE employee_id = ? AND MONTH(attendance_date) = ? AND YEAR(attendance_date) = ? AND (attendance_status = 'present' OR attendance_status = 'leave')`;
    const attendanceResults = await executeQuery(attendanceSql, [employee_id, month, year]);
    const presentDays = attendanceResults[0]?.present_days || 0;

    const perDayRate = monthlyGross / 30;
    const payableGross = perDayRate * presentDays;

    const earnings = [{ component: "Days Present", type: "calculated", value: presentDays, amount: Math.round(payableGross * 100) / 100 }];
    [{key:'basic',name:'Basic'},{key:'vda',name:'VDA'},{key:'hra',name:'HRA'},{key:'washing_allowance',name:'Washing Allowance'},{key:'conveyance_allowance',name:'Conveyance Allowance'},{key:'travel_allowance',name:'Travel Allowance'},{key:'ex_gratia',name:'Ex Gratia'},{key:'medical',name:'Medical'},{key:'any_other',name:'Other Allowance'}].forEach(comp => { const v = parseFloat(employee[comp.key] || 0); if (v > 0) earnings.push({ component: comp.name, type: "amount", value: v, amount: Math.round((v / 30 * presentDays) * 100) / 100 }); });

    const deductions = [];
    [{key:'employee_pf',name:'PF (Employee)'},{key:'employee_esic',name:'ESIC (Employee)'},{key:'pt',name:'Professional Tax'},{key:'mlwf',name:'MLWF'},{key:'klwf',name:'KLWF'},{key:'tds',name:'TDS'},{key:'advance',name:'Advance'},{key:'gmc_policy_deduction',name:'GMC Policy'}].forEach(comp => { const v = parseFloat(employee[comp.key] || 0); if (v > 0) deductions.push({ component: comp.name, type: "amount", value: v, amount: Math.round((v / 30 * presentDays) * 100) / 100 }); });

    const totalDeductions = deductions.reduce((sum, d) => sum + d.amount, 0);
    const netSalary = Math.max(0, payableGross - totalDeductions);

    // Build payslip_data JSON
    const payslipData = {
      employee_id: parseInt(employee_id),
      employee_name: employee.employee_name,
      staff_id: employee.staff_id,
      department_name: employee.department_name,
      designation_name: employee.designation_name,
      pf_uan_number: employee.pf_uan_number,
      esic_ip_number: employee.esic_ip_number,
      company_name: employee.company_name,
      company_address: employee.company_address,
      salary_month: parseInt(month),
      salary_year: parseInt(year),
      attendance: {
        present_days: presentDays,
        total_days_checked: 30
      },
      salary: {
        monthly_gross: monthlyGross,
        per_day_rate: Math.round(perDayRate * 100) / 100,
        payable_gross: Math.round(payableGross * 100) / 100,
        earnings: earnings,
        deductions: deductions,
        total_deductions: Math.round(totalDeductions * 100) / 100,
        net_salary: Math.round(netSalary * 100) / 100
      }
    };

    // Insert payslip (using existing table structure)
    const insertSql = `
      INSERT INTO payslips (
        payslip_key, employee_id, company_id, payment_type, basic_salary, net_salary,
        allowances, commissions, loans, deductions, overtimes, other_payments,
        pension_type, pension_amount, hours_worked, status, month_year, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
    `;

    const payslipKey = `${employee_id}-PS-${Math.random().toString(36).substring(2, 10).toUpperCase()}`;
    // monthYear already declared above

    const insertResult = await executeQuery(insertSql, [
      payslipKey,
      employee_id,
      0, // company_id - not available in current query
      'Monthly',
      monthlyGross,
      Math.round(netSalary * 100) / 100,
      JSON.stringify(earnings),
      '', // commissions
      '', // loans
      JSON.stringify(deductions),
      '', // overtimes
      '', // other_payments
      null, // pension_type
      0, // pension_amount
      presentDays, // hours_worked repurposed as present_days
      0, // status 0 = unpaid/generated
      monthYear
    ]);

    res.json({
      success: true,
      message: "Payslip generated successfully",
      payslip_id: insertResult.insertId,
      data: payslipData
    });

  } catch (err) {
    console.error("Generate Payslip Error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// =========================================
// BULK GENERATE PAYSLIPS
// =========================================
export const bulkGeneratePayslips = async (req, res) => {
  try {
    const { employee_ids, month, year } = req.body;

    if (!employee_ids || !Array.isArray(employee_ids) || employee_ids.length === 0 || !month || !year) {
      return res.status(400).json({ success: false, message: "Employee IDs array, month and year required" });
    }

    // Generate month attendance baseline if not exists (ensures data structure is ready)
    await generateMonthAttendanceIfMissing(month, year);

    const success = [];
    const failed = [];

    for (const empId of employee_ids) {
      try {
        // Check if exists
        const monthYear = `${year}-${month.toString().padStart(2, '0')}`;
        const existing = await executeQuery(
          `SELECT id FROM payslips WHERE employee_id = ? AND month_year = ?`,
          [empId, monthYear]
        );

        if (existing.length > 0) {
          failed.push({ id: empId, reason: "Already generated" });
          continue;
        }

        // Get employee data with salary from employees table
        const empSql = `
          SELECT e.id, CONCAT(e.first_name, ' ', e.last_name) AS employee_name, e.staff_id,
            COALESCE(esp.monthly_gross, e.total_gross, e.gross_salary, e.basic_salary, 0) AS monthly_gross,
            esp.policy_id AS salary_policy_id,
            sp.title AS salary_policy_title,
            e.basic, e.vda, e.hra, e.washing_allowance, e.conveyance_allowance,
            e.travel_allowance, e.ex_gratia, e.medical, e.any_other,
            e.employee_pf, e.employee_esic, e.pt, e.mlwf, e.klwf, e.tds, e.advance, e.gmc_policy_deduction,
            d.department_name, des.designation_name, e.pf_uan_number, e.esic_ip_number,
            c.company_name, c.addressLine AS company_address
          FROM employees e
          LEFT JOIN employee_salary_policies esp ON esp.employee_id = e.id AND esp.is_active = 1
          LEFT JOIN salary_policies sp ON sp.id = esp.policy_id
          LEFT JOIN departments d ON e.department_id = d.id
          LEFT JOIN designations des ON e.designation_id = des.id
          LEFT JOIN companies c ON e.company_id = c.id
          WHERE e.id = ? AND e.is_active = 1
        `;
        const empResults = await executeQuery(empSql, [empId]);

        if (empResults.length === 0) {
          failed.push({ id: empId, reason: "Employee not found" });
          continue;
        }

        const employee = empResults[0];
        const monthlyGross = parseFloat(employee.monthly_gross || 0);

        if (monthlyGross === 0) {
          failed.push({ id: empId, reason: "No monthly salary configured" });
          continue;
        }

        const attResults = await executeQuery(
          `SELECT COUNT(*) as present_days FROM attendances WHERE employee_id = ? AND MONTH(attendance_date) = ? AND YEAR(attendance_date) = ? AND attendance_status = 'present'`,
          [empId, month, year]
        );
        const presentDays = attResults[0]?.present_days || 0;

        const perDayRate = monthlyGross / 30;
        const payableGross = perDayRate * presentDays;

        const earnings = [{ component: "Days Present", type: "calculated", value: presentDays, amount: Math.round(payableGross * 100) / 100 }];
        [{key:'basic',name:'Basic'},{key:'vda',name:'VDA'},{key:'hra',name:'HRA'},{key:'washing_allowance',name:'Washing Allowance'},{key:'conveyance_allowance',name:'Conveyance Allowance'},{key:'travel_allowance',name:'Travel Allowance'},{key:'ex_gratia',name:'Ex Gratia'},{key:'medical',name:'Medical'},{key:'any_other',name:'Other Allowance'}].forEach(comp => { const v = parseFloat(employee[comp.key] || 0); if (v > 0) earnings.push({ component: comp.name, type: "amount", value: v, amount: Math.round((v / 30 * presentDays) * 100) / 100 }); });

        const deductions = [];
        [{key:'employee_pf',name:'PF (Employee)'},{key:'employee_esic',name:'ESIC (Employee)'},{key:'pt',name:'Professional Tax'},{key:'mlwf',name:'MLWF'},{key:'klwf',name:'KLWF'},{key:'tds',name:'TDS'},{key:'advance',name:'Advance'},{key:'gmc_policy_deduction',name:'GMC Policy'}].forEach(comp => { const v = parseFloat(employee[comp.key] || 0); if (v > 0) deductions.push({ component: comp.name, type: "amount", value: v, amount: Math.round((v / 30 * presentDays) * 100) / 100 }); });

        const totalDeductions = deductions.reduce((sum, d) => sum + d.amount, 0);
        const netSalary = Math.max(0, payableGross - totalDeductions);

        const payslipData = {
          employee_id: parseInt(empId),
          employee_name: employee.employee_name,
          staff_id: employee.staff_id,
          department_name: employee.department_name,
          designation_name: employee.designation_name,
          pf_uan_number: employee.pf_uan_number,
          esic_ip_number: employee.esic_ip_number,
          company_name: employee.company_name,
          company_address: employee.company_address,
          salary_month: parseInt(month),
          salary_year: parseInt(year),
          attendance: { present_days: presentDays, total_days_checked: 30 },
          salary: {
            monthly_gross: monthlyGross,
            per_day_rate: Math.round(perDayRate * 100) / 100,
            payable_gross: Math.round(payableGross * 100) / 100,
            earnings,
            deductions,
            total_deductions: Math.round(totalDeductions * 100) / 100,
            net_salary: Math.round(netSalary * 100) / 100
          }
        };

        const payslipKey = `${empId}-PS-${Math.random().toString(36).substring(2, 10).toUpperCase()}`;
        // monthYear already declared above in loop

        await executeQuery(
          `INSERT INTO payslips (payslip_key, employee_id, company_id, payment_type, basic_salary, net_salary, allowances, commissions, loans, deductions, overtimes, other_payments, pension_type, pension_amount, hours_worked, status, month_year, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
          [payslipKey, empId, 0, 'Monthly', monthlyGross, Math.round(netSalary * 100) / 100, JSON.stringify(earnings), '', '', JSON.stringify(deductions), '', '', null, 0, presentDays, 0, monthYear]
        );

        success.push(empId);
      } catch (err) {
        console.error(`Bulk generate error for employee ${empId}:`, err);
        failed.push({ id: empId, reason: err.message || "Generation failed" });
      }
    }

    res.json({ success: success.length, failed });

  } catch (err) {
    console.error("Bulk Generate Error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// =========================================
// GET PAYSLIPS BY MONTH
// =========================================
export const getPayslipsByMonth = async (req, res) => {
  try {
    const { month, year } = req.query;

    if (!month || !year) {
      return res.status(400).json({ success: false, message: "Month and year required" });
    }

    const monthYear = `${year}-${month.toString().padStart(2, '0')}`;
    
    const sql = `
      SELECT 
        p.id,
        p.employee_id,
        CONCAT(e.first_name, ' ', e.last_name) AS employee_name,
        e.staff_id,
        ${month} AS salary_month,
        ${year} AS salary_year,
        p.hours_worked AS present_days,
        p.basic_salary AS gross_salary,
        0 AS total_deductions,
        p.net_salary,
        0 AS absence_deduction,
        p.status,
        CASE WHEN p.status = 1 THEN 'Paid' ELSE 'Generated' END AS statusLabel,
        ? AS salaryMonth,
        ? AS netSalaryFmt
      FROM payslips p
      INNER JOIN employees e ON p.employee_id = e.id
      WHERE p.month_year = ?
      ORDER BY p.created_at DESC
    `;

    const results = await executeQuery(sql, [getMonthName(month), fmtCurrency(0), monthYear]);

    // Format the response
    const formatted = results.map(row => ({
      ...row,
      salaryMonth: getMonthName(row.salary_month),
      netSalaryFmt: fmtCurrency(row.net_salary)
    }));

    res.json({ success: true, data: formatted });

  } catch (err) {
    console.error("Get Payslips By Month Error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// =========================================
// GET SINGLE PAYSLIP BY ID
// =========================================
export const getPayslipById = async (req, res) => {
  try {
    const { id } = req.params;

    const sql = `
      SELECT 
        p.*,
        CONCAT(e.first_name, ' ', e.last_name) AS employee_name,
        e.staff_id,
        d.department_name,
        des.designation_name,
        e.pf_uan_number,
        e.esic_ip_number,
        c.company_name,
        c.addressLine AS company_address
      FROM payslips p
      INNER JOIN employees e ON p.employee_id = e.id
      LEFT JOIN departments d ON e.department_id = d.id
      LEFT JOIN designations des ON e.designation_id = des.id
      LEFT JOIN companies c ON e.company_id = c.id
      WHERE p.id = ?
    `;

    const results = await executeQuery(sql, [id]);

    if (results.length === 0) {
      return res.status(404).json({ success: false, message: "Payslip not found" });
    }

    const payslip = results[0];
    
    // Parse allowances and deductions from the table
    let earnings = [];
    let deductions = [];
    
    try {
      if (payslip.allowances) earnings = JSON.parse(payslip.allowances);
    } catch (e) { earnings = []; }
    
    try {
      if (payslip.deductions) deductions = JSON.parse(payslip.deductions);
    } catch (e) { deductions = []; }

    // Build payslip_data for PDF print compatibility
    const payslipData = {
      employee_id: payslip.employee_id,
      employee_name: payslip.employee_name,
      staff_id: payslip.staff_id,
      department_name: payslip.department_name,
      designation_name: payslip.designation_name,
      pf_uan_number: payslip.pf_uan_number,
      esic_ip_number: payslip.esic_ip_number,
      company_name: payslip.company_name,
      company_address: payslip.company_address,
      payslip_key: payslip.payslip_key,
      salary_month: parseInt(payslip.month_year?.split('-')[1] || 0),
      salary_year: parseInt(payslip.month_year?.split('-')[0] || 0),
      attendance: {
        present_days: payslip.hours_worked,
        total_days_checked: 30
      },
      salary: {
        monthly_gross: payslip.basic_salary,
        per_day_rate: Math.round((payslip.basic_salary / 30) * 100) / 100,
        payable_gross: payslip.basic_salary, // This would need recalculation based on present days
        earnings: earnings,
        deductions: deductions,
        total_deductions: deductions.reduce((sum, d) => sum + (d.amount || 0), 0),
        net_salary: payslip.net_salary
      }
    };

    res.json({
      ...payslip,
      payslip_data: payslipData
    });

  } catch (err) {
    console.error("Get Payslip By ID Error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// =========================================
// DELETE PAYSLIP
// =========================================
export const deletePayslip = async (req, res) => {
  try {
    const { id } = req.params;

    const sql = `DELETE FROM payslips WHERE id = ?`;
    const result = await executeQuery(sql, [id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: "Payslip not found" });
    }

    res.json({ success: true, message: "Payslip deleted successfully" });

  } catch (err) {
    console.error("Delete Payslip Error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// =========================================
// UPDATE PAYSLIP STATUS
// =========================================
export const updatePayslipStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (status !== 0 && status !== 1) {
      return res.status(400).json({ success: false, message: "Status must be 0 or 1" });
    }

    const sql = `UPDATE payslips SET status = ? WHERE id = ?`;
    const result = await executeQuery(sql, [status, id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: "Payslip not found" });
    }

    res.json({ 
      success: true, 
      message: "Status updated successfully",
      status: status,
      statusLabel: status === 1 ? "Paid" : "Generated"
    });

  } catch (err) {
    console.error("Update Status Error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};
