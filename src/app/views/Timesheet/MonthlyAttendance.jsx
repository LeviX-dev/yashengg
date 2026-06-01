// import { useEffect, useState } from "react";
// import { Row, Col, Card, Button, Form, Table } from "react-bootstrap";
// import Breadcrumb from "app/components/Breadcrumb";
// import api from "app/services/api";
// import * as XLSX from "xlsx";
// import { saveAs } from "file-saver";
// import Select from "react-select";

// export default function MonthlyAttendance() {
//   const [data, setData] = useState([]);
//   const [employees, setEmployees] = useState([]);
//   const [loading, setLoading] = useState(false);
//   const [hasSearched, setHasSearched] = useState(false);
//   const currentYear = new Date().getFullYear();

//   // ✅ UPDATED FILTERS
//   const [filters, setFilters] = useState({
//     employee_id: "",
//     month: "",
//     year: currentYear,
//   });

//   const [summary, setSummary] = useState({
//     totalDays: 0,
//     present: 0,
//     absent: 0,
//     totalBonusMinutes: 0,
//     totalWorkMinutes: 0,
//   });

//   // ================= LOAD EMPLOYEES =================
//   useEffect(() => {
//     const fetchEmployees = async () => {
//       try {
//         const res = await api.get("/api/employees");
//         const list = Array.isArray(res.data) ? res.data : res.data.data;
//         setEmployees(list || []);
//       } catch (err) {
//         console.error("❌ Employee fetch error:", err);
//       }
//     };

//     fetchEmployees();
//   }, []);

//   const timeToMinutes = (time) => {
//     if (!time || !time.includes(":")) return 0;

//     const [h, m] = time.split(":").map(Number);
//     return h * 60 + m;
//   };

//   // ================= FETCH DATA =================

//   const fetchData = async () => {
//     if (!filters.employee_id || !filters.month || !filters.year) {
//       alert("Select employee, month and year");
//       return;
//     }

//     try {
//       setLoading(true);

//       const res = await api.get("/api/attendance/month", {
//         params: filters,
//       });

//       const list = res.data || [];

//       console.log("🔥 FINAL DATA:", list);

//       // ✅ UPDATED MAPPING
//       const mapped = list.map((item, i) => ({
//         id: i + 1,
//         employee: item.employee,
//         date: item.attendance_date,
//         status: item.attendance_status,

//         // MULTIPLE CLOCK
//         clockIn: item.clock_in_list || "",
//         clockOut: item.clock_out_list || "",

//         // TIME FIELDS
//         late: item.time_late || "00:00",
//         earlyLeaving: item.early_leaving || "00:00",

//         // ✅ IMPORTANT SPLIT
//         overtime: item.overtime || "00:00",
//         actualWork: item.actual_work || "00:00", // 🔥 NEW
//         totalWork: item.total_work || "00:00", // 🔥 FINAL (actual + bonus)

//         totalRest: item.total_rest || "00:00",
//       }));

//       let present = 0;
//       let totalWorkMinutes = 0;
//       let totalBonusMinutes = 0;

//       const totalDays = new Date(filters.year, filters.month, 0).getDate();

//       mapped.forEach((item) => {
//         if (item.status === "present") present++;

//         // ✅ ONLY ACTUAL HOURS
//         totalWorkMinutes += timeToMinutes(item.actualWork);

//         // ✅ BONUS
//         totalBonusMinutes += timeToMinutes(item.overtime);
//       });

//       setSummary({
//         totalDays,
//         present,
//         absent: totalDays - present, // 🔥 FIX
//         totalWorkMinutes,
//         totalBonusMinutes,
//       });

//       setData(mapped);
//       setHasSearched(true);
//     } catch (err) {
//       console.error("❌ API error:", err);
//     } finally {
//       setLoading(false);
//     }
//   };

//   // ================= STATUS COLOR =================
//   const getColor = (status) => {
//     const s = status?.toLowerCase().trim();

//     switch (s) {
//       case "present":
//         return "#16a34a";
//       case "leave":
//         return "#f59e0b";
//       case "holiday":
//         return "#3b82f6";
//       case "weekoff":
//         return "#8b5cf6";
//       default:
//         return "#ef4444";
//     }
//   };

//   const handleClear = () => {
//     setFilters({
//       employee_id: "",
//       month: "",
//       year: currentYear,
//     });

//     setData([]);
//     setHasSearched(false);

//     setSummary({
//       totalDays: 0,
//       present: 0,
//       absent: 0,
//       totalWorkMinutes: 0,
//       totalBonusMinutes: 0,
//     });
//   };

//   const formatMinutes = (minutes) => {
//     const h = String(Math.floor(minutes / 60)).padStart(2, "0");
//     const m = String(minutes % 60).padStart(2, "0");
//     return `${h}:${m}`;
//   };

//   const exportToExcel = () => {
//     if (!data.length) {
//       alert("No data to export");
//       return;
//     }

//     const excelData = data.map((item, index) => {
//       const dateObj = new Date(item.date);
//       const dayName = dateObj.toLocaleDateString("en-US", {
//         weekday: "long",
//       });

//       return {
//         No: index + 1,
//         Employee: item.employee,
//         Date: item.date,
//         Day: dayName,
//         Status: item.status,

//         "Clock In/Out": item.clockIn
//           ? item.clockIn
//               .split(", ")
//               .map((inTime, i) => {
//                 const outTime = item.clockOut.split(", ")[i];
//                 return `${inTime} → ${outTime || "-"}`;
//               })
//               .join(" | ")
//           : "-",

//         "Bonus (HH:MM)": item.overtime,
//         "Actual Work (HH:MM)": item.actualWork,
//         "Total Work (HH:MM)": item.totalWork,
//       };
//     });

//     const worksheet = XLSX.utils.json_to_sheet(excelData);
//     const workbook = XLSX.utils.book_new();

//     XLSX.utils.book_append_sheet(workbook, worksheet, "Attendance");

//     const excelBuffer = XLSX.write(workbook, {
//       bookType: "xlsx",
//       type: "array",
//     });

//     const blob = new Blob([excelBuffer], {
//       type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;charset=UTF-8",
//     });

//     saveAs(blob, "Monthly_Attendance.xlsx");
//   };

//   return (
//     <section>
//       <Breadcrumb
//         routeSegments={[
//           { name: "Dashboard", path: "/" },
//           { name: "Monthly Attendance" },
//         ]}
//       />

//       {/* ================= FILTER ================= */}
//       <Card className="mt-4 p-4 shadow-sm">
//         <h4 className="text-center mb-4">Monthly Attendance Report</h4>
//         <Row className="mb-3">
//           {/* EMPLOYEE */}
//           <Col md={4}>
//             <Form.Label>Employee *</Form.Label>

//             <Select
//               options={employees.map((emp) => ({
//                 value: emp.id,
//                 label: emp.employee,
//               }))}
//               value={
//                 employees
//                   .map((emp) => ({
//                     value: emp.id,
//                     label: emp.employee,
//                   }))
//                   .find((opt) => opt.value == filters.employee_id) || null
//               }
//               onChange={(selected) =>
//                 setFilters({
//                   ...filters,
//                   employee_id: selected ? selected.value : "",
//                 })
//               }
//               placeholder="Search Employee..."
//               isClearable
//               styles={{
//                 control: (base, state) => ({
//                   ...base,
//                   minHeight: "38px",
//                   height: "38px",
//                   borderColor: state.isFocused ? "#86b7fe" : "#ced4da",
//                   boxShadow: "none",
//                 }),
//                 valueContainer: (base) => ({
//                   ...base,
//                   height: "38px",
//                   padding: "0 8px",
//                 }),
//                 input: (base) => ({
//                   ...base,
//                   margin: "0px",
//                 }),
//                 indicatorsContainer: (base) => ({
//                   ...base,
//                   height: "38px",
//                 }),
//               }}
//             />
//           </Col>

//           {/* MONTH */}
//           <Col md={4}>
//             <Form.Label>Month *</Form.Label>

//             <Form.Select
//               style={{ height: "38px" }}
//               value={filters.month}
//               onChange={(e) =>
//                 setFilters({ ...filters, month: e.target.value })
//               }
//             >
//               <option value="">Select Month</option>
//               <option value="1">January</option>
//               <option value="2">February</option>
//               <option value="3">March</option>
//               <option value="4">April</option>
//               <option value="5">May</option>
//               <option value="6">June</option>
//               <option value="7">July</option>
//               <option value="8">August</option>
//               <option value="9">September</option>
//               <option value="10">October</option>
//               <option value="11">November</option>
//               <option value="12">December</option>
//             </Form.Select>
//           </Col>

//           {/* YEAR */}
//           <Col md={4}>
//             <Form.Label>Year *</Form.Label>

//             <Form.Control
//               type="number"
//               placeholder="2026"
//               style={{ height: "38px" }}
//               value={filters.year}
//               onChange={(e) => setFilters({ ...filters, year: e.target.value })}
//             />
//           </Col>
//         </Row>
//         <div className="text-center d-flex justify-content-center gap-2">
//           <Button
//             onClick={fetchData}
//             disabled={!filters.employee_id || !filters.month || !filters.year}
//             style={{ background: "#7B5CD6", border: "none" }}
//           >
//             Search
//           </Button>

//           <Button variant="secondary" onClick={handleClear}>
//             Clear
//           </Button>
//           <Button
//             variant="success"
//             onClick={exportToExcel}
//             disabled={!data.length}
//           >
//             Export Excel
//           </Button>
//         </div>
//       </Card>
//       {hasSearched && (
//         <Card className="mt-3 p-3 shadow-sm">
//           <Row className="text-center">
//             <Col>
//               Total Days: <b>{summary.totalDays}</b>
//             </Col>
//             <Col>
//               Present: <b>{summary.present}</b>
//             </Col>
//             <Col>
//               Absent: <b>{summary.absent}</b>
//             </Col>
//             <Col>
//               Bonus Hours: <b>{formatMinutes(summary.totalBonusMinutes)}</b>
//             </Col>
//             <Col>
//               Working Hours: <b>{formatMinutes(summary.totalWorkMinutes)}</b>
//             </Col>
//             <Col>
//               Final Total:{" "}
//               <b>
//                 {formatMinutes(
//                   summary.totalWorkMinutes + summary.totalBonusMinutes,
//                 )}
//               </b>
//             </Col>
//           </Row>
//         </Card>
//       )}

//       {/* ================= TABLE ================= */}
//       <Card className="mt-4 p-3 shadow-sm">
//         {!hasSearched ? (
//           <div className="text-center text-muted py-4">
//             Please select filters and click search
//           </div>
//         ) : loading ? (
//           <div className="text-center py-4">Loading...</div>
//         ) : data.length === 0 ? (
//           <div className="text-center text-muted py-4">No records found</div>
//         ) : (
//           <div className="table-responsive">
//             <Table bordered hover responsive>
//               <thead style={{ background: "#cfc7d9" }}>
//                 <tr>
//                   <th>No</th>
//                   <th>Employee</th>
//                   <th>Date</th>
//                   <th>Day</th>
//                   <th>Status</th>
//                   <th>Clock In/Out</th>

//                   <th>Bonus</th>
//                   <th>Actual Work</th>
//                   <th>Total Work</th>
//                 </tr>
//               </thead>

//               <tbody>
//                 {data.map((item, index) => {
//                   const [y, m, d] = item.date.split("-");

//                   const dateObj = new Date(item.date);
//                   const dayName = dateObj.toLocaleDateString("en-US", {
//                     weekday: "long",
//                   });

//                   return (
//                     <tr key={index}>
//                       <td>{index + 1}</td>
//                       <td>{item.employee}</td>

//                       {/* DATE */}
//                       <td>{`${d}/${m}/${y}`}</td>

//                       {/* DAY */}
//                       <td>
//                         <b>{dayName}</b>
//                       </td>

//                       {/* STATUS */}
//                       <td>
//                         <span
//                           style={{
//                             background: getColor(item.status),
//                             color: "#fff",
//                             padding: "4px 10px",
//                             borderRadius: "20px",
//                             fontSize: "12px",
//                           }}
//                         >
//                           {item.status?.toUpperCase()}
//                         </span>
//                       </td>

//                       <td>
//                         {item.clockIn && item.clockOut
//                           ? item.clockIn.split(", ").map((inTime, i) => {
//                               const outTime = item.clockOut.split(", ")[i];

//                               return (
//                                 <div
//                                   key={i}
//                                   style={{
//                                     display: "flex",
//                                     justifyContent: "space-between",
//                                     background: "#f8fafc",
//                                     padding: "4px 8px",
//                                     marginBottom: "4px",
//                                     borderRadius: "6px",
//                                     fontSize: "13px",
//                                   }}
//                                 >
//                                   <span>{inTime}</span>
//                                   <span>→</span>
//                                   <span>{outTime || "-"}</span>
//                                 </div>
//                               );
//                             })
//                           : "-"}
//                       </td>
//                       <td>{item.overtime}</td>
//                       <td style={{ fontWeight: "bold", color: "#16a34a" }}>
//                         {item.actualWork}
//                       </td>

//                       {/* ✅ TOTAL WORK (ACTUAL + BONUS) */}
//                       <td style={{ fontWeight: "bold", color: "#7c3aed" }}>
//                         {item.totalWork}
//                       </td>
//                     </tr>
//                   );
//                 })}
//               </tbody>
//             </Table>
//           </div>
//         )}
//       </Card>
//     </section>
//   );
// }


import { useEffect, useState } from "react";
import { Row, Col, Card, Button, Form, Table } from "react-bootstrap";
import Breadcrumb from "app/components/Breadcrumb";
import api from "app/services/api";
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";
import Select from "react-select";

export default function MonthlyAttendance() {
  const [data, setData] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const currentYear = new Date().getFullYear();

  const [filters, setFilters] = useState({
    employee_id: "",
    month: "",
    year: currentYear,
  });

  const [summary, setSummary] = useState({
    totalDays: 0,
    present: 0,
    absent: 0,
    totalBonusMinutes: 0,
    totalWorkMinutes: 0,
    totalDayMinutes: 0,
    totalNightMinutes: 0,
  });

  // ================= LOAD EMPLOYEES =================
  useEffect(() => {
    const fetchEmployees = async () => {
      try {
        const res = await api.get("/api/employees");
        const list = Array.isArray(res.data) ? res.data : res.data.data;
        setEmployees(list || []);
      } catch (err) {
        console.error("Employee fetch error:", err);
      }
    };
    fetchEmployees();
  }, []);

  const timeToMinutes = (time) => {
    if (!time || !time.includes(":")) return 0;
    const [h, m] = time.split(":").map(Number);
    return h * 60 + m;
  };

  const formatMinutes = (minutes) => {
    const h = String(Math.floor(minutes / 60)).padStart(2, "0");
    const m = String(minutes % 60).padStart(2, "0");
    return `${h}:${m}`;
  };

  // ================= FETCH DATA =================
  const fetchData = async () => {
    if (!filters.employee_id || !filters.month || !filters.year) {
      alert("Select employee, month and year");
      return;
    }

    try {
      setLoading(true);

      const res = await api.get("/api/attendance/month", { params: filters });
      const list = res.data || [];

      const mapped = list.map((item, i) => ({
        id:          i + 1,
        employee:    item.employee,
        employee_id: item.employee_id,
        date:        item.attendance_date,
        status:      item.attendance_status,

        dayClockIn:    item.day_clock_in_list    || "",
        dayClockOut:   item.day_clock_out_list   || "",
        nightClockIn:  item.night_clock_in_list  || "",
        nightClockOut: item.night_clock_out_list || "",

        overtime:   item.overtime    || "00:00:00",
        actualWork: item.actual_work || "00:00:00",
        totalWork:  item.total_work  || "00:00:00",
        dayWork:    item.day_work    || "00:00:00",
        nightWork:  item.night_work  || "00:00:00",
        totalRest:  item.total_rest  || "00:00:00",
      }));

      let present           = 0;
      let totalWorkMinutes  = 0;
      let totalBonusMinutes = 0;
      let totalDayMinutes   = 0;
      let totalNightMinutes = 0;
      const totalDays = new Date(filters.year, filters.month, 0).getDate();

      mapped.forEach((item) => {
        if (item.status === "present") present++;
        totalWorkMinutes  += timeToMinutes(item.actualWork);
        totalBonusMinutes += timeToMinutes(item.overtime);
        totalDayMinutes   += timeToMinutes(item.dayWork);
        totalNightMinutes += timeToMinutes(item.nightWork);
      });

      setSummary({
        totalDays,
        present,
        absent: totalDays - present,
        totalWorkMinutes,
        totalBonusMinutes,
        totalDayMinutes,
        totalNightMinutes,
      });

      setData(mapped);
      setHasSearched(true);
    } catch (err) {
      console.error("API error:", err);
    } finally {
      setLoading(false);
    }
  };

  // ================= STATUS COLOR =================
  const getColor = (status) => {
    const s = status?.toLowerCase().trim();
    switch (s) {
      case "present":  return "#16a34a";
      case "leave":    return "#f59e0b";
      case "holiday":  return "#3b82f6";
      case "weekoff":  return "#8b5cf6";
      default:         return "#ef4444";
    }
  };

  const handleClear = () => {
    setFilters({ employee_id: "", month: "", year: currentYear });
    setData([]);
    setHasSearched(false);
    setSummary({
      totalDays: 0,
      present: 0,
      absent: 0,
      totalWorkMinutes: 0,
      totalBonusMinutes: 0,
      totalDayMinutes: 0,
      totalNightMinutes: 0,
    });
  };

  // ================= EXPORT EXCEL =================
  const exportToExcel = () => {
    if (!data.length) {
      alert("No data to export");
      return;
    }

    const excelData = [];

    data.forEach((item, index) => {
      const dateObj = new Date(item.date);
      const dayName = dateObj.toLocaleDateString("en-US", { weekday: "long" });

      const dayIns    = item.dayClockIn    ? item.dayClockIn.split(", ")    : [];
      const dayOuts   = item.dayClockOut   ? item.dayClockOut.split(", ")   : [];
      const nightIns  = item.nightClockIn  ? item.nightClockIn.split(", ")  : [];
      const nightOuts = item.nightClockOut ? item.nightClockOut.split(", ") : [];

      // Combine all logs: day first, then night
      const allLogs = [
        ...dayIns.map((inTime, i) => ({
          inTime,
          outTime: dayOuts[i] || "-",
          shift: "Day",
        })),
        ...nightIns.map((inTime, i) => ({
          inTime,
          outTime: nightOuts[i] || "-",
          shift: "Night",
        })),
      ];

      if (!allLogs.length) {
        // No logs — single row with summary
        excelData.push({
          No:                    index + 1,
          "Employee ID":         item.employee_id,
          Employee:              item.employee,
          Date:                  item.date,
          Day:                   dayName,
          Status:                item.status,
          "In Time":             "-",
          "Out Time":            "-",
          Shift:                 "-",
          "Actual Work (HH:MM)": item.actualWork,
          "Day Work (HH:MM)":    item.dayWork,
          "Night Work (HH:MM)":  item.nightWork,
          "Bonus (HH:MM)":       item.overtime,
          "Total Work (HH:MM)":  item.totalWork,
        });
      } else {
        allLogs.forEach((log, i) => {
          // ✅ Summary columns only on FIRST row, blank for rest
          const isFirst = i === 0;
          excelData.push({
            No:                    isFirst ? index + 1        : "",
            "Employee ID":         isFirst ? item.employee_id : "",
            Employee:              isFirst ? item.employee    : "",
            Date:                  isFirst ? item.date        : "",
            Day:                   isFirst ? dayName          : "",
            Status:                isFirst ? item.status      : "",
            "In Time":             log.inTime,
            "Out Time":            log.outTime,
            Shift:                 log.shift,
            "Actual Work (HH:MM)": isFirst ? item.actualWork : "",
            "Day Work (HH:MM)":    isFirst ? item.dayWork    : "",
            "Night Work (HH:MM)":  isFirst ? item.nightWork  : "",
            "Bonus (HH:MM)":       isFirst ? item.overtime   : "",
            "Total Work (HH:MM)":  isFirst ? item.totalWork  : "",
          });
        });
      }
    });

    const worksheet = XLSX.utils.json_to_sheet(excelData);
    worksheet["!cols"] = [
      { wch: 6  },
      { wch: 15 },
      { wch: 28 },
      { wch: 15 },
      { wch: 12 },
      { wch: 12 },
      { wch: 15 },
      { wch: 15 },
      { wch: 10 },
      { wch: 20 },
      { wch: 18 },
      { wch: 18 },
      { wch: 16 },
      { wch: 18 },
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Attendance");

    const excelBuffer = XLSX.write(workbook, { bookType: "xlsx", type: "array" });
    const blob = new Blob([excelBuffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;charset=UTF-8",
    });
    saveAs(blob, "Monthly_Attendance.xlsx");
  };

  // ================= CLOCK IN/OUT CELL RENDERER =================
  const renderClockCell = (item) => {
    const dayIns    = item.dayClockIn    ? item.dayClockIn.split(", ")    : [];
    const dayOuts   = item.dayClockOut   ? item.dayClockOut.split(", ")   : [];
    const nightIns  = item.nightClockIn  ? item.nightClockIn.split(", ")  : [];
    const nightOuts = item.nightClockOut ? item.nightClockOut.split(", ") : [];

    if (!dayIns.length && !nightIns.length) return <span style={{ color: "#aaa" }}>-</span>;

    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
        {/* Day logs — yellow */}
        {dayIns.map((inTime, i) => (
          <div
            key={`d-${i}`}
            style={{
              display:        "flex",
              justifyContent: "space-between",
              gap:            "6px",
              background:     "#fef9c3",
              borderLeft:     "3px solid #b45309",
              padding:        "3px 8px",
              borderRadius:   "5px",
              fontSize:       "12px",
              whiteSpace:     "nowrap",
            }}
          >
            <span style={{ color: "#92400e", fontWeight: 600 }}>{inTime}</span>
            <span style={{ color: "#aaa" }}>→</span>
            <span style={{ color: "#92400e", fontWeight: 600 }}>{dayOuts[i] || "-"}</span>
          </div>
        ))}

        {/* Night logs — purple */}
        {nightIns.map((inTime, i) => (
          <div
            key={`n-${i}`}
            style={{
              display:        "flex",
              justifyContent: "space-between",
              gap:            "6px",
              background:     "#ede9fe",
              borderLeft:     "3px solid #4f46e5",
              padding:        "3px 8px",
              borderRadius:   "5px",
              fontSize:       "12px",
              whiteSpace:     "nowrap",
            }}
          >
            <span style={{ color: "#3730a3", fontWeight: 600 }}>{inTime}</span>
            <span style={{ color: "#aaa" }}>→</span>
            <span style={{ color: "#3730a3", fontWeight: 600 }}>{nightOuts[i] || "-"}</span>
          </div>
        ))}
      </div>
    );
  };

  // ================= RENDER =================
  return (
    <section>
      <Breadcrumb
        routeSegments={[
          { name: "Dashboard", path: "/" },
          { name: "Monthly Attendance" },
        ]}
      />

      {/* ================= FILTER ================= */}
      <Card className="mt-4 p-4 shadow-sm">
        <h4 className="text-center mb-4">Monthly Attendance Report</h4>
        <Row className="mb-3">
          <Col md={4}>
            <Form.Label>Employee *</Form.Label>
            <Select
              options={employees.map((emp) => ({
                value: emp.id,
                label: emp.employee,
              }))}
              value={
                employees
                  .map((emp) => ({ value: emp.id, label: emp.employee }))
                  .find((opt) => opt.value == filters.employee_id) || null
              }
              onChange={(selected) =>
                setFilters({ ...filters, employee_id: selected ? selected.value : "" })
              }
              placeholder="Search Employee..."
              isClearable
              styles={{
                control: (base, state) => ({
                  ...base,
                  minHeight: "38px",
                  height: "38px",
                  borderColor: state.isFocused ? "#86b7fe" : "#ced4da",
                  boxShadow: "none",
                }),
                valueContainer: (base) => ({ ...base, height: "38px", padding: "0 8px" }),
                input: (base) => ({ ...base, margin: "0px" }),
                indicatorsContainer: (base) => ({ ...base, height: "38px" }),
              }}
            />
          </Col>

          <Col md={4}>
            <Form.Label>Month *</Form.Label>
            <Form.Select
              style={{ height: "38px" }}
              value={filters.month}
              onChange={(e) => setFilters({ ...filters, month: e.target.value })}
            >
              <option value="">Select Month</option>
              {[
                "January","February","March","April","May","June",
                "July","August","September","October","November","December",
              ].map((m, i) => (
                <option key={i} value={i + 1}>{m}</option>
              ))}
            </Form.Select>
          </Col>

          <Col md={4}>
            <Form.Label>Year *</Form.Label>
            <Form.Control
              type="number"
              placeholder="2026"
              style={{ height: "38px" }}
              value={filters.year}
              onChange={(e) => setFilters({ ...filters, year: e.target.value })}
            />
          </Col>
        </Row>

        <div className="text-center d-flex justify-content-center gap-2">
          <Button
            onClick={fetchData}
            disabled={!filters.employee_id || !filters.month || !filters.year}
            style={{ background: "#7B5CD6", border: "none" }}
          >
            Search
          </Button>
          <Button variant="secondary" onClick={handleClear}>
            Clear
          </Button>
          <Button variant="success" onClick={exportToExcel} disabled={!data.length}>
            Export Excel
          </Button>
        </div>
      </Card>

      {/* ================= LEGEND + SUMMARY ================= */}
      {hasSearched && (
        <>
          <div className="d-flex gap-3 mt-2 px-1" style={{ fontSize: "12px", color: "#555" }}>
            <span>
              <span style={{
                display: "inline-block", width: 12, height: 12,
                background: "#fef9c3", border: "2px solid #b45309",
                borderRadius: 2, marginRight: 4, verticalAlign: "middle",
              }} />
              Day (08:00 – 20:00)
            </span>
            <span>
              <span style={{
                display: "inline-block", width: 12, height: 12,
                background: "#ede9fe", border: "2px solid #4f46e5",
                borderRadius: 2, marginRight: 4, verticalAlign: "middle",
              }} />
              Night (20:00 – 08:00)
            </span>
          </div>

          <Card className="mt-2 p-3 shadow-sm">
            <Row className="text-center">
              <Col>Total Days: <b>{summary.totalDays}</b></Col>
              <Col>Present: <b>{summary.present}</b></Col>
              <Col>Absent: <b>{summary.absent}</b></Col>
              <Col>
                <span style={{ color: "#b45309" }}>Day Hours:</span>{" "}
                <b>{formatMinutes(summary.totalDayMinutes)}</b>
              </Col>
              <Col>
                <span style={{ color: "#4f46e5" }}>Night Hours:</span>{" "}
                <b>{formatMinutes(summary.totalNightMinutes)}</b>
              </Col>
              <Col>Bonus Hours: <b>{formatMinutes(summary.totalBonusMinutes)}</b></Col>
              <Col>Working Hours: <b>{formatMinutes(summary.totalWorkMinutes)}</b></Col>
              <Col>
                Final Total:{" "}
                <b>{formatMinutes(summary.totalWorkMinutes + summary.totalBonusMinutes)}</b>
              </Col>
            </Row>
          </Card>
        </>
      )}

      {/* ================= TABLE ================= */}
      <Card className="mt-3 p-3 shadow-sm">
        {!hasSearched ? (
          <div className="text-center text-muted py-4">
            Please select filters and click search
          </div>
        ) : loading ? (
          <div className="text-center py-4">Loading...</div>
        ) : data.length === 0 ? (
          <div className="text-center text-muted py-4">No records found</div>
        ) : (
          <div className="table-responsive">
            <Table bordered hover responsive>
              <thead style={{ background: "#cfc7d9" }}>
                <tr>
                  <th>No</th>
                  <th>Emp ID</th>
                  <th>Employee</th>
                  <th>Date</th>
                  <th>Day</th>
                  <th>Status</th>
                  <th>Clock In / Out</th>
                  <th>Actual Work</th>
                  <th style={{ color: "#b45309" }}>Day Hour</th>
                  <th style={{ color: "#4f46e5" }}>Night Hour</th>
                  <th>Bonus</th>
                  <th>Total Work</th>
                </tr>
              </thead>

              <tbody>
                {data.map((item, index) => {
                  const [y, m, d] = item.date.split("-");
                  const dateObj = new Date(item.date);
                  const dayName = dateObj.toLocaleDateString("en-US", { weekday: "long" });

                  return (
                    <tr key={index}>
                      <td>{index + 1}</td>
                      <td>{item.employee_id}</td>
                      <td>{item.employee}</td>
                      <td>{`${d}/${m}/${y}`}</td>
                      <td><b>{dayName}</b></td>

                      <td>
                        <span
                          style={{
                            background:   getColor(item.status),
                            color:        "#fff",
                            padding:      "3px 10px",
                            borderRadius: "20px",
                            fontSize:     "11px",
                            fontWeight:   600,
                          }}
                        >
                          {item.status?.toUpperCase()}
                        </span>
                      </td>

                      <td style={{ minWidth: "190px" }}>
                        {renderClockCell(item)}
                      </td>

                      <td style={{ fontWeight: "bold", color: "#16a34a" }}>
                        {item.actualWork}
                      </td>
                      <td style={{ fontWeight: "bold", color: "#b45309" }}>
                        {item.dayWork}
                      </td>
                      <td style={{ fontWeight: "bold", color: "#4f46e5" }}>
                        {item.nightWork}
                      </td>
                      <td>{item.overtime}</td>
                      <td style={{ fontWeight: "bold", color: "#7c3aed" }}>
                        {item.totalWork}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          </div>
        )}
      </Card>
    </section>
  );
}
