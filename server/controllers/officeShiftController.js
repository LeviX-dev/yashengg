import db from "../config/db.js";

// ✅ GET ALL
export const getAllOfficeShifts = (req, res) => {
  const query = "SELECT * FROM office_shifts";

  db.query(query, (err, result) => {
    if (err) {
      console.error("Error fetching data:", err);
      return res.status(500).json({ error: "Database error" });
    }

    const formatted = result.map((item) => ({
      id: item.id,
      Company: item.company_id,
      Shift: item.shift_name,

      Monday: `${item.monday_in || ""} To ${item.monday_out || ""}`,
      Tuesday: `${item.tuesday_in || ""} To ${item.tuesday_out || ""}`,
      Wednesday: `${item.wednesday_in || ""} To ${item.wednesday_out || ""}`,
      Thursday: `${item.thursday_in || ""} To ${item.thursday_out || ""}`,
      Friday: `${item.friday_in || ""} To ${item.friday_out || ""}`,
      Saturday: `${item.saturday_in || ""} To ${item.saturday_out || ""}`,
      Sunday: `${item.sunday_in || ""} To ${item.sunday_out || ""}`,
    }));

    res.json(formatted);
  });
};

// ✅ CREATE (FIXED)
// export const createOfficeShift = (req, res) => {
//   console.log("BODY DATA:", req.body);

//   const companyId = req.user.company_id; // 🔥 JWT se

//   let {
//     shift_name,
//     monday_in,
//     monday_out,
//     tuesday_in,
//     tuesday_out,
//     wednesday_in,
//     wednesday_out,
//     thursday_in,
//     thursday_out,
//     friday_in,
//     friday_out,
//     saturday_in,
//     saturday_out,
//     sunday_in,
//     sunday_out,
//   } = req.body;

//   // ✅ VALIDATION
//   if (!shift_name) {
//     return res.status(400).json({
//       error: "Shift Name is required",
//     });
//   }

//   const values = [
//     companyId,
//     shift_name || null,

//     monday_in || null,
//     monday_out || null,
//     tuesday_in || null,
//     tuesday_out || null,
//     wednesday_in || null,
//     wednesday_out || null,
//     thursday_in || null,
//     thursday_out || null,
//     friday_in || null,
//     friday_out || null,
//     saturday_in || null,
//     saturday_out || null,
//     sunday_in || null,
//     sunday_out || null,
//   ];

//   const query = `
//     INSERT INTO office_shifts (
//       company_id, shift_name,
//       monday_in, monday_out,
//       tuesday_in, tuesday_out,
//       wednesday_in, wednesday_out,
//       thursday_in, thursday_out,
//       friday_in, friday_out,
//       saturday_in, saturday_out,
//       sunday_in, sunday_out
//     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
//   `;

//   db.query(query, values, (err, result) => {
//     if (err) {
//       console.error("Insert Error:", err);
//       return res.status(500).json({
//         error: "Database insert error",
//         details: err.message,
//       });
//     }

//     res.status(201).json({
//       message: "Office Shift Created Successfully",
//       id: result.insertId,
//     });
//   });
// };

export const createOfficeShift = (req, res) => {
  console.log("BODY DATA:", req.body);

  const companyId = req.user.company_id;

  let {
    shift_name,
    monday_in,
    monday_out,
    tuesday_in,
    tuesday_out,
    wednesday_in,
    wednesday_out,
    thursday_in,
    thursday_out,
    friday_in,
    friday_out,
    saturday_in,
    saturday_out,
    sunday_in,
    sunday_out,
  } = req.body;

  // ✅ FORMAT FIX FUNCTION 🔥
  const fixTime = (time) => {
    if (!time) return null;

    // 09.30 → 09:30
    let t = time.replace(".", ":");

    // 9:5 → 09:05
    const parts = t.split(":");
    if (parts.length === 2) {
      let h = parts[0].padStart(2, "0");
      let m = parts[1].padStart(2, "0");
      return `${h}:${m}`;
    }

    return t;
  };

  // ✅ APPLY FIX
  monday_in = fixTime(monday_in);
  monday_out = fixTime(monday_out);
  tuesday_in = fixTime(tuesday_in);
  tuesday_out = fixTime(tuesday_out);
  wednesday_in = fixTime(wednesday_in);
  wednesday_out = fixTime(wednesday_out);
  thursday_in = fixTime(thursday_in);
  thursday_out = fixTime(thursday_out);
  friday_in = fixTime(friday_in);
  friday_out = fixTime(friday_out);
  saturday_in = fixTime(saturday_in);
  saturday_out = fixTime(saturday_out);
  sunday_in = fixTime(sunday_in);
  sunday_out = fixTime(sunday_out);

  // ✅ VALIDATION
  if (!shift_name) {
    return res.status(400).json({
      error: "Shift Name is required",
    });
  }

  const values = [
    companyId,
    shift_name,

    monday_in,
    monday_out,
    tuesday_in,
    tuesday_out,
    wednesday_in,
    wednesday_out,
    thursday_in,
    thursday_out,
    friday_in,
    friday_out,
    saturday_in,
    saturday_out,
    sunday_in,
    sunday_out,
  ];

  const query = `
    INSERT INTO office_shifts (
      company_id, shift_name,
      monday_in, monday_out,
      tuesday_in, tuesday_out,
      wednesday_in, wednesday_out,
      thursday_in, thursday_out,
      friday_in, friday_out,
      saturday_in, saturday_out,
      sunday_in, sunday_out
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

  db.query(query, values, (err, result) => {
    if (err) {
      console.error("Insert Error:", err);
      return res.status(500).json({
        error: "Database insert error",
        details: err.message,
      });
    }

    res.status(201).json({
      message: "Office Shift Created Successfully ✅",
      id: result.insertId,
    });
  });
};
// ✅ UPDATE (FIXED)
export const updateOfficeShift = (req, res) => {
  const { id } = req.params;

  const companyId = req.user.company_id; // 🔥 security

  let {
    shift_name,
    monday_in,
    monday_out,
    tuesday_in,
    tuesday_out,
    wednesday_in,
    wednesday_out,
    thursday_in,
    thursday_out,
    friday_in,
    friday_out,
    saturday_in,
    saturday_out,
    sunday_in,
    sunday_out,
  } = req.body;

  if (!shift_name) {
    return res.status(400).json({
      error: "Shift Name is required",
    });
  }

  const query = `
    UPDATE office_shifts SET
      shift_name=?,
      monday_in=?, monday_out=?,
      tuesday_in=?, tuesday_out=?,
      wednesday_in=?, wednesday_out=?,
      thursday_in=?, thursday_out=?,
      friday_in=?, friday_out=?,
      saturday_in=?, saturday_out=?,
      sunday_in=?, sunday_out=?
    WHERE id=? AND company_id=?
  `;

  const values = [
    shift_name || null,

    monday_in || null,
    monday_out || null,
    tuesday_in || null,
    tuesday_out || null,
    wednesday_in || null,
    wednesday_out || null,
    thursday_in || null,
    thursday_out || null,
    friday_in || null,
    friday_out || null,
    saturday_in || null,
    saturday_out || null,
    sunday_in || null,
    sunday_out || null,

    id,
    companyId,
  ];

  db.query(query, values, (err, result) => {
    if (err) {
      console.error("Update Error:", err);
      return res.status(500).json({
        error: "Database update error",
        details: err.message,
      });
    }

    if (result.affectedRows === 0) {
      return res.status(404).json({
        message: "Not found or unauthorized",
      });
    }

    res.json({
      message: "Office Shift Updated Successfully",
    });
  });
};
// ✅ DELETE (SAFE)
export const deleteOfficeShift = (req, res) => {
  const { id } = req.params;

  const query = "DELETE FROM office_shifts WHERE id = ?";

  db.query(query, [id], (err, result) => {
    if (err) {
      console.error("Delete Error:", err);
      return res.status(500).json({
        error: "Database delete error",
        details: err.message,
      });
    }

    if (result.affectedRows === 0) {
      return res.status(404).json({
        message: "Record not found",
      });
    }

    res.json({ message: "Office Shift Deleted Successfully" });
  });
};

export const bulkDeleteOfficeShift = async (req, res) => {
  try {
    const { ids } = req.body;

    if (!ids || ids.length === 0) {
      return res.status(400).json({ message: "No IDs provided" });
    }

    // ✅ MySQL Query (since your DB is MySQL)
    const query = "DELETE FROM office_shifts WHERE id IN (?)";

    db.query(query, [ids], (err, result) => {
      if (err) {
        console.error("Bulk delete error:", err);
        return res.status(500).json({ message: "Database error" });
      }

      res.status(200).json({
        message: "Deleted successfully",
        affectedRows: result.affectedRows,
      });
    });
  } catch (error) {
    console.error("Bulk delete error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// export const addBonus = (req, res) => {
//   const { shift_id, day, rule_name, from_time, to_time, bonus_time } = req.body;

//   if (!shift_id || !day || !from_time || !to_time || !bonus_time) {
//     return res.status(400).json({
//       error: "All fields required",
//     });
//   }

//   const fixTime = (time) => {
//     if (!time) return null;

//     let t = time.replace(".", ":");
//     const parts = t.split(":");

//     if (parts.length === 2) {
//       let h = parts[0].padStart(2, "0");
//       let m = parts[1].padStart(2, "0");
//       return `${h}:${m}:00`;
//     }

//     return t;
//   };

//   const query = `
//     INSERT INTO shift_bonus_rules
//     (shift_id, day, rule_name, from_time, to_time, bonus_time)
//     VALUES (?, ?, ?, ?, ?, ?)
//   `;

//   db.query(
//     query,
//     [
//       shift_id,
//       day,
//       rule_name || null,
//       fixTime(from_time),
//       fixTime(to_time),
//       fixTime(bonus_time),
//     ],
//     (err, result) => {
//       if (err) {
//         console.error("ADD BONUS ERROR:", err);
//         return res.status(500).json({
//           error: "Database insert error",
//         });
//       }

//       res.status(201).json({
//         message: "Bonus rule added successfully ✅",
//       });
//     },
//   );
// };

// export const getBonusByShift = (req, res) => {
//   const { shiftId } = req.params;

//   const query = `
//     SELECT * FROM shift_bonus_rules
//     WHERE shift_id = ?
//     ORDER BY from_time ASC
//   `;

//   db.query(query, [shiftId], (err, result) => {
//     if (err) {
//       console.error("FETCH BONUS ERROR:", err);
//       return res.status(500).json({ error: "DB Error" });
//     }

//     res.json(result);
//   });
// };

export const addBonusreal = (req, res) => {
  const { shift_id, day_type, rule_name, min_hours, max_hours, bonus_time } =
    req.body;

  // ✅ VALIDATION
  if (
    !shift_id ||
    !day_type ||
    min_hours === undefined ||
    max_hours === undefined ||
    !bonus_time
  ) {
    return res.status(400).json({
      error: "All fields required",
    });
  }

  if (parseFloat(min_hours) >= parseFloat(max_hours)) {
    return res.status(400).json({
      error: "Invalid range (min must be less than max)",
    });
  }

  // ✅ TIME FORMAT FIX (for bonus_time)
  const fixTime = (time) => {
    if (!time) return "00:00:00";

    let t = time.replace(".", ":");
    const parts = t.split(":");

    if (parts.length === 2) {
      let h = parts[0].padStart(2, "0");
      let m = parts[1].padStart(2, "0");
      return `${h}:${m}:00`;
    }

    if (parts.length === 3) {
      return t;
    }

    return "00:00:00";
  };

  // ✅ INSERT QUERY
  const query = `
    INSERT INTO shift_bonus_rules 
    (shift_id, day_type, rule_name, min_hours, max_hours, bonus_time) 
    VALUES (?, ?, ?, ?, ?, ?)
  `;

  db.query(
    query,
    [
      shift_id,
      day_type,
      rule_name || null,
      parseFloat(min_hours),
      parseFloat(max_hours),
      fixTime(bonus_time),
    ],
    (err, result) => {
      if (err) {
        console.error("ADD BONUS ERROR:", err);
        return res.status(500).json({
          error: "Database insert error",
        });
      }

      res.status(201).json({
        message: "Bonus rule added successfully ✅",
      });
    },
  );
};

export const addBonus = (req, res) => {
  const {
    shift_id,
    day_type,
    rule_name,
    start_time, // ✅ NEW
    end_time, // ✅ NEW
    min_hours,
    max_hours,
    bonus_time,
  } = req.body;

  // ✅ VALIDATION
  if (
    !shift_id ||
    !day_type ||
    !start_time || // ✅ NEW
    !end_time || // ✅ NEW
    min_hours === undefined ||
    max_hours === undefined ||
    !bonus_time
  ) {
    return res.status(400).json({
      error: "All fields required ❌",
    });
  }

  if (parseFloat(min_hours) >= parseFloat(max_hours)) {
    return res.status(400).json({
      error: "Invalid range (min must be less than max) ❌",
    });
  }

  // ✅ TIME FORMAT FIX
  const fixTime = (time) => {
    if (!time) return "00:00:00";

    let t = time.replace(".", ":");
    const parts = t.split(":");

    if (parts.length === 2) {
      let h = parts[0].padStart(2, "0");
      let m = parts[1].padStart(2, "0");
      return `${h}:${m}:00`;
    }

    if (parts.length === 3) {
      return t;
    }

    return "00:00:00";
  };

  // ✅ INSERT QUERY (UPDATED)
  const query = `
    INSERT INTO shift_bonus_rules 
    (shift_id, day_type, rule_name, start_time, end_time, min_hours, max_hours, bonus_time) 
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `;

  db.query(
    query,
    [
      shift_id,
      day_type,
      rule_name || null,
      fixTime(start_time), // ✅ NEW
      fixTime(end_time), // ✅ NEW
      parseFloat(min_hours),
      parseFloat(max_hours),
      fixTime(bonus_time),
    ],
    (err, result) => {
      if (err) {
        console.error("ADD BONUS ERROR:", err);
        return res.status(500).json({
          error: "Database insert error ❌",
        });
      }

      res.status(201).json({
        message: "Bonus rule added successfully ✅",
      });
    },
  );
};

export const getBonusByShiftreal = (req, res) => {
  const { shiftId } = req.params;

  const query = `
    SELECT 
      id,
      shift_id,
      day_type,
      rule_name,
      min_hours,
      max_hours,
      bonus_time
    FROM shift_bonus_rules
    WHERE shift_id = ?
    ORDER BY min_hours ASC
  `;

  db.query(query, [shiftId], (err, result) => {
    if (err) {
      console.error("FETCH BONUS ERROR:", err);
      return res.status(500).json({ error: "DB Error" });
    }

    res.json(result);
  });
};

export const getBonusByShift = (req, res) => {
  const { shiftId } = req.params;

  const query = `
    SELECT 
      id,
      shift_id,
      day_type,
      rule_name,

      start_time,   -- ✅ NEW
      end_time,     -- ✅ NEW

      min_hours,
      max_hours,
      bonus_time
    FROM shift_bonus_rules
    WHERE shift_id = ?
    ORDER BY 
      CASE 
        WHEN day_type = 'Night' THEN 1
        WHEN day_type = 'Weekoff' THEN 2
        ELSE 3
      END,
      min_hours ASC
  `;

  db.query(query, [shiftId], (err, result) => {
    if (err) {
      console.error("FETCH BONUS ERROR:", err);
      return res.status(500).json({ error: "DB Error ❌" });
    }

    res.json(result);
  });
};

export const deleteBonus = (req, res) => {
  const { id } = req.params;

  db.query("DELETE FROM shift_bonus_rules WHERE id = ?", [id], (err) => {
    if (err) return res.status(500).json({ error: "Delete failed" });

    res.json({ message: "Deleted ✅" });
  });
};
