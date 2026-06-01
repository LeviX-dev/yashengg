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
// GET ALL SALARY POLICIES
// =========================================
export const getSalaryPolicies = async (req, res) => {
  try {
    const sql = `
      SELECT id, title, description, company_id, is_active, created_at
      FROM salary_policies
      WHERE is_active = 1
      ORDER BY id DESC
    `;
    const results = await executeQuery(sql);
    res.json({ success: true, data: results });
  } catch (err) {
    console.error("Get Salary Policies Error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// =========================================
// GET SINGLE SALARY POLICY WITH COMPONENTS
// =========================================
export const getSalaryPolicyById = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Get policy
    const policySql = `SELECT * FROM salary_policies WHERE id = ?`;
    const policyResults = await executeQuery(policySql, [id]);
    
    if (policyResults.length === 0) {
      return res.status(404).json({ success: false, message: "Policy not found" });
    }
    
    res.json({ success: true, data: policyResults[0] });
  } catch (err) {
    console.error("Get Policy Error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// =========================================
// GET POLICY EARNINGS
// =========================================
export const getPolicyEarnings = async (req, res) => {
  try {
    const { id } = req.params;
    const sql = `
      SELECT id, component, type, value, is_active
      FROM salary_policy_components
      WHERE policy_id = ? AND component_type = 'earning' AND is_active = 1
      ORDER BY id ASC
    `;
    const results = await executeQuery(sql, [id]);
    res.json({ success: true, data: results });
  } catch (err) {
    console.error("Get Earnings Error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// =========================================
// GET POLICY DEDUCTIONS
// =========================================
export const getPolicyDeductions = async (req, res) => {
  try {
    const { id } = req.params;
    const sql = `
      SELECT id, component, type, value, is_active
      FROM salary_policy_components
      WHERE policy_id = ? AND component_type = 'deduction' AND is_active = 1
      ORDER BY id ASC
    `;
    const results = await executeQuery(sql, [id]);
    res.json({ success: true, data: results });
  } catch (err) {
    console.error("Get Deductions Error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// =========================================
// GET POLICY CONTRIBUTIONS
// =========================================
export const getPolicyContributions = async (req, res) => {
  try {
    const { id } = req.params;
    const sql = `
      SELECT id, component, type, value, based_on, is_active
      FROM salary_policy_components
      WHERE policy_id = ? AND component_type = 'contribution' AND is_active = 1
      ORDER BY id ASC
    `;
    const results = await executeQuery(sql, [id]);
    res.json({ success: true, data: results });
  } catch (err) {
    console.error("Get Contributions Error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// =========================================
// ADD NEW SALARY POLICY
// =========================================
export const addSalaryPolicy = async (req, res) => {
  try {
    const { title, description, company_id, earnings, deductions, contributions } = req.body;
    
    if (!title) {
      return res.status(400).json({ success: false, message: "Title is required" });
    }
    
    // Start transaction
    const connection = await db.promise().getConnection();
    await connection.beginTransaction();
    
    try {
      // Insert policy
      const policySql = `
        INSERT INTO salary_policies (title, description, company_id, is_active, created_at, updated_at)
        VALUES (?, ?, ?, 1, NOW(), NOW())
      `;
      const [policyResult] = await connection.query(policySql, [title, description || null, company_id || null]);
      const policyId = policyResult.insertId;
      
      // Insert earnings
      if (earnings && earnings.length > 0) {
        for (const e of earnings) {
          if (e.component && e.value) {
            await connection.query(
              `INSERT INTO salary_policy_components (policy_id, component_type, component, type, value, is_active)
               VALUES (?, 'earning', ?, ?, ?, ?)`,
              [policyId, e.component, e.type || 'percentage', parseFloat(e.value), e.checked !== false ? 1 : 0]
            );
          }
        }
      }
      
      // Insert deductions
      if (deductions && deductions.length > 0) {
        for (const d of deductions) {
          if (d.component && d.value) {
            await connection.query(
              `INSERT INTO salary_policy_components (policy_id, component_type, component, type, value, is_active)
               VALUES (?, 'deduction', ?, ?, ?, ?)`,
              [policyId, d.component, d.type || 'percentage', parseFloat(d.value), d.checked !== false ? 1 : 0]
            );
          }
        }
      }
      
      // Insert contributions
      if (contributions && contributions.length > 0) {
        for (const c of contributions) {
          if (c.component && c.value) {
            await connection.query(
              `INSERT INTO salary_policy_components (policy_id, component_type, component, type, value, based_on, is_active)
               VALUES (?, 'contribution', ?, ?, ?, ?, ?)`,
              [policyId, c.component, c.type || 'percentage', parseFloat(c.value), c.basedOn || 'Basic', c.checked !== false ? 1 : 0]
            );
          }
        }
      }
      
      await connection.commit();
      res.json({ success: true, message: "Policy created successfully", id: policyId });
    } catch (err) {
      await connection.rollback();
      throw err;
    } finally {
      connection.release();
    }
  } catch (err) {
    console.error("Add Policy Error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// =========================================
// UPDATE SALARY POLICY
// =========================================
export const updateSalaryPolicy = async (req, res) => {
  try {
    const { id } = req.params;
    const { title, description, company_id, earnings, deductions, contributions } = req.body;
    
    if (!title) {
      return res.status(400).json({ success: false, message: "Title is required" });
    }
    
    const connection = await db.promise().getConnection();
    await connection.beginTransaction();
    
    try {
      // Update policy
      await connection.query(
        `UPDATE salary_policies SET title = ?, description = ?, company_id = ?, updated_at = NOW() WHERE id = ?`,
        [title, description || null, company_id || null, id]
      );
      
      // Delete old components
      await connection.query(`DELETE FROM salary_policy_components WHERE policy_id = ?`, [id]);
      
      // Insert new earnings
      if (earnings && earnings.length > 0) {
        for (const e of earnings) {
          if (e.component && e.value) {
            await connection.query(
              `INSERT INTO salary_policy_components (policy_id, component_type, component, type, value, is_active)
               VALUES (?, 'earning', ?, ?, ?, ?)`,
              [id, e.component, e.type || 'percentage', parseFloat(e.value), e.checked !== false ? 1 : 0]
            );
          }
        }
      }
      
      // Insert new deductions
      if (deductions && deductions.length > 0) {
        for (const d of deductions) {
          if (d.component && d.value) {
            await connection.query(
              `INSERT INTO salary_policy_components (policy_id, component_type, component, type, value, is_active)
               VALUES (?, 'deduction', ?, ?, ?, ?)`,
              [id, d.component, d.type || 'percentage', parseFloat(d.value), d.checked !== false ? 1 : 0]
            );
          }
        }
      }
      
      // Insert new contributions
      if (contributions && contributions.length > 0) {
        for (const c of contributions) {
          if (c.component && c.value) {
            await connection.query(
              `INSERT INTO salary_policy_components (policy_id, component_type, component, type, value, based_on, is_active)
               VALUES (?, 'contribution', ?, ?, ?, ?, ?)`,
              [id, c.component, c.type || 'percentage', parseFloat(c.value), c.basedOn || 'Basic', c.checked !== false ? 1 : 0]
            );
          }
        }
      }
      
      await connection.commit();
      res.json({ success: true, message: "Policy updated successfully" });
    } catch (err) {
      await connection.rollback();
      throw err;
    } finally {
      connection.release();
    }
  } catch (err) {
    console.error("Update Policy Error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

// =========================================
// DELETE SALARY POLICY
// =========================================
export const deleteSalaryPolicy = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Soft delete - set is_active = 0
    const sql = `UPDATE salary_policies SET is_active = 0 WHERE id = ?`;
    const result = await executeQuery(sql, [id]);
    
    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: "Policy not found" });
    }
    
    res.json({ success: true, message: "Policy deleted successfully" });
  } catch (err) {
    console.error("Delete Policy Error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};
