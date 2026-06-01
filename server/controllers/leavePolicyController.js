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
// GET ALL LEAVE POLICIES (with components)
// =========================================
export const getLeavePolicies = async (req, res) => {
  try {
    // Get all policies
    const policiesSql = `SELECT * FROM leave_policies WHERE is_active = 1 ORDER BY level ASC, id DESC`;
    const policies = await executeQuery(policiesSql);
    
    // Get components for each policy
    for (const policy of policies) {
      const componentsSql = `
        SELECT 
          lpc.*,
          lt.leave_type,
          lt.short_code
        FROM leave_policy_components lpc
        JOIN leave_types lt ON lpc.leave_type_id = lt.id
        WHERE lpc.policy_id = ? AND lpc.is_active = 1
      `;
      policy.components = await executeQuery(componentsSql, [policy.id]);
    }
    
    res.json({ success: true, data: policies });
  } catch (err) {
    console.error("Get Leave Policies Error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// =========================================
// GET SINGLE LEAVE POLICY WITH COMPONENTS
// =========================================
export const getLeavePolicyById = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Get policy
    const policySql = `SELECT * FROM leave_policies WHERE id = ?`;
    const policyResults = await executeQuery(policySql, [id]);
    
    if (policyResults.length === 0) {
      return res.status(404).json({ success: false, message: "Policy not found" });
    }
    
    const policy = policyResults[0];
    
    // Get components
    const componentsSql = `
      SELECT 
        lpc.*,
        lt.leave_type,
        lt.short_code
      FROM leave_policy_components lpc
      JOIN leave_types lt ON lpc.leave_type_id = lt.id
      WHERE lpc.policy_id = ? AND lpc.is_active = 1
    `;
    policy.components = await executeQuery(componentsSql, [id]);
    
    res.json({ success: true, data: policy });
  } catch (err) {
    console.error("Get Policy Error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// =========================================
// ADD NEW LEAVE POLICY (with components)
// =========================================
export const addLeavePolicy = async (req, res) => {
  try {
    const { title, description, level, company_id, components } = req.body;
    
    // Insert policy
    const policySql = `
      INSERT INTO leave_policies (title, description, level, company_id, is_active, created_at, updated_at)
      VALUES (?, ?, ?, ?, 1, NOW(), NOW())
    `;
    const policyResult = await executeQuery(policySql, [title, description, level || 1, company_id]);
    const policyId = policyResult.insertId;
    
    // Insert components
    if (components && components.length > 0) {
      for (const comp of components) {
        if (comp.leave_type_id && comp.allocated_days) {
          const compSql = `
            INSERT INTO leave_policy_components 
            (policy_id, leave_type_id, allocated_days, is_paid, carry_forward, max_carry_forward_days, is_active, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, 1, NOW(), NOW())
          `;
          await executeQuery(compSql, [
            policyId,
            comp.leave_type_id,
            comp.allocated_days,
            comp.is_paid !== undefined ? comp.is_paid : 1,
            comp.carry_forward !== undefined ? comp.carry_forward : 0,
            comp.max_carry_forward_days || 0
          ]);
        }
      }
    }
    
    res.json({ success: true, message: "Leave policy created", policy_id: policyId });
  } catch (err) {
    console.error("Add Policy Error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// =========================================
// UPDATE LEAVE POLICY
// =========================================
export const updateLeavePolicy = async (req, res) => {
  try {
    const { id } = req.params;
    const { title, description, level, company_id, components } = req.body;
    
    // Update policy
    const policySql = `
      UPDATE leave_policies 
      SET title = ?, description = ?, level = ?, company_id = ?, updated_at = NOW()
      WHERE id = ?
    `;
    await executeQuery(policySql, [title, description, level, company_id, id]);
    
    // Update components if provided
    if (components && components.length > 0) {
      // Delete old components
      await executeQuery(`DELETE FROM leave_policy_components WHERE policy_id = ?`, [id]);
      
      // Insert new components
      for (const comp of components) {
        const compSql = `
          INSERT INTO leave_policy_components 
          (policy_id, leave_type_id, allocated_days, is_paid, carry_forward, max_carry_forward_days, is_active, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, 1, NOW(), NOW())
        `;
        await executeQuery(compSql, [
          id,
          comp.leave_type_id,
          comp.allocated_days,
          comp.is_paid !== undefined ? comp.is_paid : 1,
          comp.carry_forward !== undefined ? comp.carry_forward : 0,
          comp.max_carry_forward_days || 0
        ]);
      }
    }
    
    res.json({ success: true, message: "Leave policy updated" });
  } catch (err) {
    console.error("Update Policy Error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// =========================================
// DELETE LEAVE POLICY (soft delete)
// =========================================
export const deleteLeavePolicy = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Soft delete - mark as inactive
    const sql = `UPDATE leave_policies SET is_active = 0, updated_at = NOW() WHERE id = ?`;
    await executeQuery(sql, [id]);
    
    // Also mark components as inactive
    await executeQuery(`UPDATE leave_policy_components SET is_active = 0 WHERE policy_id = ?`, [id]);
    
    res.json({ success: true, message: "Leave policy deleted" });
  } catch (err) {
    console.error("Delete Policy Error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// =========================================
// BULK ASSIGN POLICY TO EMPLOYEES
// =========================================
export const bulkAssignPolicyToEmployees = async (req, res) => {
  try {
    const { policy_id, employee_ids, assigned_by } = req.body;
    
    if (!policy_id || !employee_ids || !Array.isArray(employee_ids) || employee_ids.length === 0) {
      return res.status(400).json({ success: false, message: "Policy ID and employee_ids array required" });
    }
    
    // Get policy components
    const componentsSql = `
      SELECT lpc.*, lt.leave_type
      FROM leave_policy_components lpc
      JOIN leave_types lt ON lpc.leave_type_id = lt.id
      WHERE lpc.policy_id = ? AND lpc.is_active = 1
    `;
    const components = await executeQuery(componentsSql, [policy_id]);
    
    if (components.length === 0) {
      return res.status(400).json({ success: false, message: "Policy has no leave components" });
    }
    
    // Build leave details array
    const leaveDetails = components.map((comp, index) => ({
      leave_type_id: comp.leave_type_id,
      leave_type: comp.leave_type,
      allocated_day: comp.allocated_days,
      remaining_allocated_day: comp.allocated_days,
      is_paid: comp.is_paid
    }));
    
    const serialized = serializeLeaveDetails(leaveDetails);
    
    // Assign to each employee
    let assigned = 0;
    let updated = 0;
    
    for (const employee_id of employee_ids) {
      // Check if employee already has leave details
      const checkSql = `SELECT id FROM employee_leave_type_details WHERE employee_id = ?`;
      const existing = await executeQuery(checkSql, [employee_id]);
      
      if (existing.length > 0) {
        // Update existing
        const updateSql = `UPDATE employee_leave_type_details SET leave_type_detail = ?, updated_at = NOW() WHERE employee_id = ?`;
        await executeQuery(updateSql, [serialized, employee_id]);
        updated++;
      } else {
        // Insert new
        const insertSql = `INSERT INTO employee_leave_type_details (employee_id, leave_type_detail, created_at, updated_at) VALUES (?, ?, NOW(), NOW())`;
        await executeQuery(insertSql, [employee_id, serialized]);
        assigned++;
      }
      
      // Record policy assignment
      const assignmentSql = `
        INSERT INTO employee_leave_policies (employee_id, policy_id, assigned_at, assigned_by, is_active, created_at, updated_at)
        VALUES (?, ?, NOW(), ?, 1, NOW(), NOW())
        ON DUPLICATE KEY UPDATE assigned_at = NOW(), assigned_by = ?, is_active = 1, updated_at = NOW()
      `;
      await executeQuery(assignmentSql, [employee_id, policy_id, assigned_by, assigned_by]);
    }
    
    res.json({ 
      success: true, 
      message: `Policy assigned to ${assigned + updated} employees`,
      new_assignments: assigned,
      updated: updated
    });
  } catch (err) {
    console.error("Bulk Assign Policy Error:", err);
    console.error("Request body:", req.body);
    res.status(500).json({ 
      success: false, 
      message: "Server error", 
      error: err.message,
      sqlError: err.sqlMessage 
    });
  }
};

// =========================================
// GET EMPLOYEE'S ASSIGNED POLICY
// =========================================
export const getEmployeePolicy = async (req, res) => {
  try {
    const { employee_id } = req.params;
    
    // Get employee's policy assignment
    const assignmentSql = `
      SELECT 
        elp.*,
        lp.title as policy_title,
        lp.level,
        lp.description
      FROM employee_leave_policies elp
      JOIN leave_policies lp ON elp.policy_id = lp.id
      WHERE elp.employee_id = ? AND elp.is_active = 1
      ORDER BY elp.assigned_at DESC
      LIMIT 1
    `;
    const assignments = await executeQuery(assignmentSql, [employee_id]);
    
    if (assignments.length === 0) {
      return res.json({ success: true, has_policy: false, data: null });
    }
    
    const policy = assignments[0];
    
    // Get leave balance from serialized data
    const balanceSql = `SELECT leave_type_detail FROM employee_leave_type_details WHERE employee_id = ?`;
    const balanceResults = await executeQuery(balanceSql, [employee_id]);
    
    let leaveBalance = [];
    if (balanceResults.length > 0) {
      leaveBalance = deserializeLeaveDetails(balanceResults[0].leave_type_detail);
    }
    
    res.json({
      success: true,
      has_policy: true,
      data: {
        policy: policy,
        leave_balance: leaveBalance
      }
    });
  } catch (err) {
    console.error("Get Employee Policy Error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// =========================================
// GET EMPLOYEE LEAVE BALANCE
// =========================================
export const getEmployeeLeaveBalance = async (req, res) => {
  try {
    const { employee_id } = req.params;
    
    const sql = `SELECT leave_type_detail FROM employee_leave_type_details WHERE employee_id = ?`;
    const results = await executeQuery(sql, [employee_id]);
    
    if (results.length === 0) {
      return res.json({ success: true, data: [] });
    }
    
    // Parse serialized data
    const leaveDetails = deserializeLeaveDetails(results[0].leave_type_detail);
    res.json({ success: true, data: leaveDetails });
  } catch (err) {
    console.error("Get Leave Balance Error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// =========================================
// GET ALL LEAVE TYPES (for dropdown)
// =========================================
export const getAllLeaveTypes = async (req, res) => {
  try {
    const sql = `SELECT id, leave_type, allocated_day, short_code FROM leave_types WHERE 1 ORDER BY leave_type ASC`;
    const results = await executeQuery(sql);
    res.json({ success: true, data: results });
  } catch (err) {
    console.error("Get Leave Types Error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// =========================================
// Helper: Serialize leave details (PHP-like array format)
// =========================================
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

// =========================================
// Helper: Deserialize leave details
// =========================================
function deserializeLeaveDetails(serialized) {
  try {
    const matches = serialized.match(/a:\d+:\{(.+)\}$/);
    if (!matches) return [];
    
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
