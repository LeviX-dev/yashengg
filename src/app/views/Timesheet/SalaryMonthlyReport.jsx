// import { useEffect, useState } from "react";
// import {
//   Card,
//   Button,
//   Table,
//   Row,
//   Col,
//   Form,
//   Badge,
//   Spinner,
// } from "react-bootstrap";

// import Breadcrumb from "app/components/Breadcrumb";

// import api from "app/services/api";

// import * as XLSX from "xlsx";

// import { saveAs } from "file-saver";

// export default function SalaryMonthlyReport() {
//   const currentDate = new Date();

//   const [data, setData] = useState([]);

//   const [loading, setLoading] = useState(false);

//   // =====================================
//   // FILTERS
//   // =====================================

//   const [filters, setFilters] = useState({
//     month: currentDate.getMonth() + 1,

//     year: currentDate.getFullYear(),
//   });

//   // =====================================
//   // FETCH REPORT
//   // =====================================

//   const fetchReport = async () => {
//     try {
//       setLoading(true);

//       const res = await api.get("/api/salary-monthly-report", {
//         params: filters,
//       });

//       console.log("SALARY REPORT =>", res.data);

//       setData(Array.isArray(res.data.data) ? res.data.data : []);
//     } catch (err) {
//       console.error("❌ API Error:", err);

//       setData([]);
//     } finally {
//       setLoading(false);
//     }
//   };

//   useEffect(() => {
//     fetchReport();
//   }, []);

//   // =====================================
//   // EXPORT EXCEL
//   // =====================================

//   const exportToExcel = () => {
//     if (!data.length) return;

//     const worksheet = XLSX.utils.json_to_sheet(
//       data.map((e, i) => ({
//         No: i + 1,

//         EmpCode: e.employee_id,

//         Employee: e.employee,

//         Present: e.present,

//         Absent: e.absent,

//         Weekoff: e.weekoff,

//         TotalWork: e.total_work,

//         DayWork: e.total_day_work,

//         DaySalary: e.total_day_amount,

//         NightWork: e.total_night_work,

//         NightSalary: e.total_night_amount,

//         Bonus: e.total_bonus,

//         BonusSalary: e.total_bonus_amount,

//         TotalSalary: e.final_total,
//       })),
//     );

//     const workbook = XLSX.utils.book_new();

//     XLSX.utils.book_append_sheet(workbook, worksheet, "Salary Report");

//     const buffer = XLSX.write(workbook, {
//       bookType: "xlsx",

//       type: "array",
//     });

//     saveAs(
//       new Blob([buffer]),

//       `Salary_Report_${filters.month}_${filters.year}.xlsx`,
//     );
//   };

//   return (
//     <section>
//       <Breadcrumb
//         routeSegments={[
//           {
//             name: "Dashboard",
//             path: "/",
//           },
//           {
//             name: "Salary Monthly Report",
//           },
//         ]}
//       />

//       <Card className="mt-4 shadow-sm border-0 rounded-4 overflow-hidden">
//         {/* HEADER */}
//         <div className="p-4 border-bottom bg-white">
//           <div className="d-flex justify-content-between align-items-center flex-wrap gap-3">
//             <div>
//               <h3 className="fw-bold mb-1">Salary Monthly Report</h3>

//               <div className="text-muted">
//                 Employee salary summary month wise
//               </div>
//             </div>

//             <Button
//               onClick={exportToExcel}
//               className="rounded-3 px-4 fw-semibold"
//               style={{
//                 background: "#16a34a",

//                 border: "none",
//               }}
//             >
//               Export Excel
//             </Button>
//           </div>
//         </div>

//         {/* FILTERS */}
//         <div className="p-4 border-bottom bg-light">
//           <Row className="align-items-end g-3">
//             {/* MONTH */}
//             <Col md={3}>
//               <Form.Group>
//                 <Form.Label className="fw-semibold">Month</Form.Label>

//                 <Form.Select
//                   value={filters.month}
//                   onChange={(e) =>
//                     setFilters({
//                       ...filters,

//                       month: e.target.value,
//                     })
//                   }
//                 >
//                   {[
//                     "January",
//                     "February",
//                     "March",
//                     "April",
//                     "May",
//                     "June",
//                     "July",
//                     "August",
//                     "September",
//                     "October",
//                     "November",
//                     "December",
//                   ].map((m, i) => (
//                     <option key={i} value={i + 1}>
//                       {m}
//                     </option>
//                   ))}
//                 </Form.Select>
//               </Form.Group>
//             </Col>

//             {/* YEAR */}
//             <Col md={3}>
//               <Form.Group>
//                 <Form.Label className="fw-semibold">Year</Form.Label>

//                 <Form.Control
//                   type="number"
//                   value={filters.year}
//                   onChange={(e) =>
//                     setFilters({
//                       ...filters,

//                       year: e.target.value,
//                     })
//                   }
//                 />
//               </Form.Group>
//             </Col>

//             {/* SEARCH */}
//             <Col md={3}>
//               <Button
//                 onClick={fetchReport}
//                 className="w-100 rounded-3 fw-semibold"
//                 style={{
//                   background: "linear-gradient(135deg, #7B5CD6, #5A3FC0)",

//                   border: "none",
//                 }}
//               >
//                 🔍 Search Report
//               </Button>
//             </Col>
//           </Row>
//         </div>

//         {/* TABLE */}
//         <div className="p-3">
//           {loading ? (
//             <div className="text-center py-5">
//               <Spinner animation="border" />
//             </div>
//           ) : !Array.isArray(data) || data.length === 0 ? (
//             <div className="text-center text-muted py-5">
//               No salary data found
//             </div>
//           ) : (
//             <Table
//               bordered
//               hover
//               responsive
//               className="align-middle text-center"
//             >
//               <thead
//                 style={{
//                   background: "#f8fafc",
//                 }}
//               >
//                 <tr>
//                   <th>#</th>

//                   <th>Emp Code</th>

//                   <th>Employee</th>

//                   <th>Present</th>

//                   <th>Absent</th>

//                   <th>Weekoff</th>

//                   <th>Total Work</th>

//                   <th>Day Work</th>
//                   <th>Day Salary</th>

//                   <th>Night Work</th>
//                   <th>Night Salary</th>

//                   <th>Bonus</th>
//                   <th>Bonus Salary</th>
//                   <th>CL Adjust</th>

//                   <th>CL Salary</th>
//                   <th>Action</th>

//                   <th>Total Salary</th>
//                 </tr>
//               </thead>

//               <tbody>
//                 {data.map((e, i) => (
//                   <tr key={i}>
//                     <td>{i + 1}</td>
//                     <td>
//                       <Badge bg="dark" pill>
//                         {e.employee_id}
//                       </Badge>
//                     </td>
//                     <td className="fw-semibold">{e.employee}</td>
//                     <td>
//                       <Badge bg="success">{e.present}</Badge>
//                     </td>
//                     <td>
//                       <Badge bg="danger">{e.absent}</Badge>
//                     </td>
//                     <td>
//                       <Badge bg="warning">{e.weekoff}</Badge>
//                     </td>
//                     <td>{e.total_work}</td>
//                     <td>{e.total_day_work}</td>
//                     <td>₹ {e.total_day_amount}</td>
//                     <td>{e.total_night_work}</td>
//                     <td>₹ {e.total_night_amount}</td>
//                     <td>{e.total_bonus}</td>
//                     <td>₹ {e.total_bonus_amount}</td>
//                     <td style={{ minWidth: "120px" }}>
//                       <Form.Control
//                         type="number"
//                         min="0"
//                         step="0.5"
//                         value={e.cl_adjust || ""}
//                         onChange={(ev) => {
//                           const value = ev.target.value;

//                           setData((prev) =>
//                             prev.map((row, idx) =>
//                               idx === i
//                                 ? {
//                                     ...row,

//                                     cl_adjust: value,
//                                   }
//                                 : row,
//                             ),
//                           );
//                         }}
//                       />
//                     </td>
//                     <td>
//                       ₹{" "}
//                       {(
//                         (parseFloat(e.cl_adjust || 0) || 0) *
//                         8 *
//                         parseFloat(e.day_pay_per_hour || 0)
//                       ).toFixed(2)}
//                     </td>
//                    <td>
//   <span
//     className="fw-bold text-success"
//     style={{
//       fontSize: "15px",
//     }}
//   >
//     ₹
//     {(
//       parseFloat(
//         e.final_total || 0
//       ) +

//       (
//         (
//           parseFloat(
//             e.cl_adjust || 0
//           ) || 0
//         ) *

//         8 *

//         parseFloat(
//           e.day_pay_per_hour || 0
//         )
//       )
//     ).toFixed(2)}
//   </span>
// </td>

// {/* ========================= */}
// {/* CL ADJUST */}
// {/* ========================= */}

// <td
//   style={{
//     minWidth: "120px",
//   }}
// >
//   <Form.Control
//     type="number"
//     min="0"
//     step="0.5"
//     value={e.cl_adjust || ""}
//     onChange={(ev) => {

//       const value =
//         ev.target.value;

//       setData((prev) =>
//         prev.map((row, idx) =>
//           idx === i
//             ? {
//                 ...row,

//                 cl_adjust:
//                   value,
//               }
//             : row
//         )
//       );
//     }}
//   />
// </td>

// {/* ========================= */}
// {/* SAVE BUTTON */}
// {/* ========================= */}

// <td>
//   <Button
//     size="sm"
//     variant="success"
//     // onClick={() =>
//     //   saveCLAdjust(e)
//     // }
//   >
//     Save
//   </Button>
// </td>
//                   </tr>
//                 ))}
//               </tbody>
//             </Table>
//           )}
//         </div>
//       </Card>
//     </section>
//   );
// }

import { useEffect, useState } from "react";

import {
  Card,
  Button,
  Table,
  Row,
  Col,
  Form,
  Badge,
  Spinner,
} from "react-bootstrap";

import Breadcrumb from "app/components/Breadcrumb";

import api from "app/services/api";

import * as XLSX from "xlsx";

import { saveAs } from "file-saver";

export default function SalaryMonthlyReport() {
  const currentDate = new Date();

  const [data, setData] = useState([]);

  const [loading, setLoading] = useState(false);

  // =====================================
  // FILTERS
  // =====================================

  const [filters, setFilters] = useState({
    month: currentDate.getMonth() + 1,

    year: currentDate.getFullYear(),
  });

  // =====================================
  // FETCH REPORT
  // =====================================

  const fetchReport = async () => {
    try {
      setLoading(true);

      const res = await api.get("/api/salary-monthly-report", {
        params: filters,
      });

      console.log("SALARY REPORT =>", res.data);

      setData(Array.isArray(res.data.data) ? res.data.data : []);
    } catch (err) {
      console.error("❌ API Error:", err);

      setData([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
  }, []);

  // =====================================
  // SAVE CL ADJUST
  // =====================================

  const saveCLAdjust = async (row) => {
    try {
      await api.post("/api/save-cl-adjust", {
        employee_id: row.id,

        month: filters.month,

        year: filters.year,

        cl_adjust: row.current_month_cl_adjust || 0,
      });

      alert("CL updated successfully");

      fetchReport();
    } catch (err) {
      console.error(err);

      alert(err?.response?.data?.message || "Failed to update CL");
    }
  };

  // =====================================
  // EXPORT EXCEL
  // =====================================

  const exportToExcel = () => {
    if (!data.length) return;

    const worksheet = XLSX.utils.json_to_sheet(
      data.map((e, i) => ({
        No: i + 1,

        EmpCode: e.employee_id,

        Employee: e.employee,

        Present: e.present,

        Absent: e.absent,

        Weekoff: e.weekoff,

        TotalWork: e.total_work,

        DayWork: e.total_day_work,

        DaySalary: e.total_day_amount,

        NightWork: e.total_night_work,

        NightSalary: e.total_night_amount,

        Bonus: e.total_bonus,

        BonusSalary: e.total_bonus_amount,

        CLAdjust: e.current_month_cl_adjust || 0,

        TotalSalary: parseFloat(e.final_total || 0).toFixed(2),
      })),
    );

    const workbook = XLSX.utils.book_new();

    XLSX.utils.book_append_sheet(workbook, worksheet, "Salary Report");

    const buffer = XLSX.write(workbook, {
      bookType: "xlsx",

      type: "array",
    });

    saveAs(
      new Blob([buffer]),

      `Salary_Report_${filters.month}_${filters.year}.xlsx`,
    );
  };

  return (
    <section>
      <Breadcrumb
        routeSegments={[
          {
            name: "Dashboard",
            path: "/",
          },
          {
            name: "Salary Monthly Report",
          },
        ]}
      />

      <Card className="mt-4 shadow-sm border-0 rounded-4 overflow-hidden">
        {/* HEADER */}

        <div className="p-4 border-bottom bg-white">
          <div className="d-flex justify-content-between align-items-center flex-wrap gap-3">
            <div>
              <h3 className="fw-bold mb-1">Salary Monthly Report</h3>

              <div className="text-muted">
                Employee salary summary month wise
              </div>
            </div>

            <Button
              onClick={exportToExcel}
              className="rounded-3 px-4 fw-semibold"
              style={{
                background: "#16a34a",

                border: "none",
              }}
            >
              Export Excel
            </Button>
          </div>
        </div>

        {/* FILTERS */}

        <div className="p-4 border-bottom bg-light">
          <Row className="align-items-end g-3">
            {/* MONTH */}

            <Col md={3}>
              <Form.Group>
                <Form.Label className="fw-semibold">Month</Form.Label>

                <Form.Select
                  value={filters.month}
                  onChange={(e) =>
                    setFilters({
                      ...filters,

                      month: e.target.value,
                    })
                  }
                >
                  {[
                    "January",
                    "February",
                    "March",
                    "April",
                    "May",
                    "June",
                    "July",
                    "August",
                    "September",
                    "October",
                    "November",
                    "December",
                  ].map((m, i) => (
                    <option key={i} value={i + 1}>
                      {m}
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>
            </Col>

            {/* YEAR */}

            <Col md={3}>
              <Form.Group>
                <Form.Label className="fw-semibold">Year</Form.Label>

                <Form.Control
                  type="number"
                  value={filters.year}
                  onChange={(e) =>
                    setFilters({
                      ...filters,

                      year: e.target.value,
                    })
                  }
                />
              </Form.Group>
            </Col>

            {/* SEARCH */}

            <Col md={3}>
              <Button
                onClick={fetchReport}
                className="w-100 rounded-3 fw-semibold"
                style={{
                  background: "linear-gradient(135deg, #7B5CD6, #5A3FC0)",

                  border: "none",
                }}
              >
                🔍 Search Report
              </Button>
            </Col>
          </Row>
        </div>

        {/* TABLE */}

        <div className="p-3">
          {loading ? (
            <div className="text-center py-5">
              <Spinner animation="border" />
            </div>
          ) : !Array.isArray(data) || data.length === 0 ? (
            <div className="text-center text-muted py-5">
              No salary data found
            </div>
          ) : (
            <Table
              bordered
              hover
              responsive
              className="align-middle text-center"
            >
              <thead
                style={{
                  background: "#f8fafc",
                }}
              >
                <tr>
                  <th>#</th>

                  <th>Emp Code</th>

                  <th>Employee</th>

                  <th>Present</th>

                  <th>Absent</th>

                  <th>Weekoff</th>

                  <th>Total Work</th>

                  <th>Day Work</th>

                  <th>Day Salary</th>

                  <th>Night Work</th>

                  <th>Night Salary</th>

                  <th>Bonus</th>

                  <th>Bonus Salary</th>

                  <th>CL Adjust</th>

                  <th>Action</th>

                  <th>Total Salary</th>
                </tr>
              </thead>

              <tbody>
                {data.map((e, i) => {
                  const finalTotal = parseFloat(e.final_total || 0);

                  return (
                    <tr key={i}>
                      <td>{i + 1}</td>

                      <td>
                        <Badge bg="dark" pill>
                         {e.staff_id}
                        </Badge>
                      </td>

                      <td className="fw-semibold">{e.employee}</td>

                      <td>
                        <Badge bg="success">{e.present}</Badge>
                      </td>

                      <td>
                        <Badge bg="danger">{e.absent}</Badge>
                      </td>

                      <td>
                        <Badge bg="warning">{e.weekoff}</Badge>
                      </td>

                      <td>{e.total_work}</td>

                      <td>{e.total_day_work}</td>

                      <td>₹ {e.total_day_amount}</td>

                      <td>{e.total_night_work}</td>

                      <td>₹ {e.total_night_amount}</td>

                      <td>{e.total_bonus}</td>

                      <td>₹ {e.total_bonus_amount}</td>

                      {/* ===================== */}
                      {/* CL ADJUST */}
                      {/* ===================== */}

                      <td
                        style={{
                          minWidth: "160px",
                        }}
                      >
                        {/* ===================== */}
                        {/* USED / BALANCE */}
                        {/* ===================== */}

                        <div className="d-flex justify-content-center gap-2 mb-2">
                          <Badge bg="danger" pill>
                            Used: {e.casual_leave_used || 0}
                          </Badge>

                          <Badge bg="success" pill>
                            Left: {e.casual_leave_balance || 0}
                          </Badge>
                        </div>

                        {/* ===================== */}
                        {/* INPUT */}
                        {/* ===================== */}

                        <Form.Control
                          type="number"
                          min="0"
                          step="0.5"
                          value={e.current_month_cl_adjust || ""}
                          onChange={(ev) => {
                            const value = ev.target.value;

                            setData((prev) =>
                              prev.map((row, idx) =>
                                idx === i
                                  ? {
                                      ...row,

                                      current_month_cl_adjust: value,
                                    }
                                  : row,
                              ),
                            );
                          }}
                        />
                      </td>

                      {/* ===================== */}
                      {/* SAVE BUTTON */}
                      {/* ===================== */}

                      <td>
                        <Button
                          size="sm"
                          variant="success"
                          onClick={() => saveCLAdjust(e)}
                        >
                          Save
                        </Button>
                      </td>

                      {/* ===================== */}
                      {/* FINAL TOTAL */}
                      {/* ===================== */}

                      <td>
                        <span
                          className="fw-bold text-success"
                          style={{
                            fontSize: "15px",
                          }}
                        >
                          ₹ {finalTotal.toFixed(2)}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          )}
        </div>
      </Card>
    </section>
  );
}
