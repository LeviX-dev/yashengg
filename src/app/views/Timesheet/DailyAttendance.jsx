// import { useEffect, useState } from "react";
// import { Row, Col, Card, Button, Badge, Form } from "react-bootstrap";
// import Breadcrumb from "app/components/Breadcrumb";
// import api from "app/services/api";

// export default function AttendanceDashboard() {
//   const [data, setData] = useState([]);
//   const [loading, setLoading] = useState(false);
//   const [selectedDate, setSelectedDate] = useState("");

//   useEffect(() => {
//     const today = new Date().toISOString().split("T")[0];
//     setSelectedDate(today);
//     fetchData(today);
//   }, []);

//   const fetchData = async (date) => {
//     try {
//       setLoading(true);

//       const res = await api.get("/api/attendance/by-date", {
//         params: { date },
//       });

//       const list = res?.data || [];

//       // 🔥 PARALLEL CALLS (IMPORTANT)
//       const enriched = await Promise.all(
//         list.map(async (item, i) => {
//           try {
//             const detailRes = await api.get(
//               `/api/attendance/${item.employee_id}`,
//               { params: { date } },
//             );
//             console.log("DETAIL API:", detailRes.data);
//             const logs = detailRes.data.logs || [];

//             const firstIn = logs[0]?.clock_in || "-";
//             const lastOut = logs[logs.length - 1]?.clock_out || "-";

//             return {
//               id: i + 1,
//               employee: item.employee,
//               department: item.department_name,
//               designation: item.designation_name,
//               role: item.role_name,
//               date: item.attendance_date,
//               status: item.attendance_status,
//               firstIn,
//               lastOut,
//               totalWork: detailRes.data.total_work || "00:00",
//             };
//           } catch (err) {
//             return {
//               id: i + 1,
//               employee: item.employee,
//               department: item.department_name,
//               designation: item.designation_name,
//               role: item.role_name,
//               date: item.attendance_date,
//               status: item.attendance_status,
//               firstIn: "-",
//               lastOut: "-",
//               totalWork: "00:00",
//             };
//           }
//         }),
//       );

//       setData(enriched);
//     } catch (err) {
//       console.error("❌ API error:", err);
//     } finally {
//       setLoading(false);
//     }
//   };

//   const handleSearch = () => {
//     if (!selectedDate) return;
//     fetchData(selectedDate);
//   };

//   const getBadge = (status) => {
//     switch (status) {
//       case "present":
//         return "success";
//       case "leave":
//         return "warning";
//       case "holiday":
//         return "primary";
//       case "weekoff":
//         return "info";
//       default:
//         return "danger";
//     }
//   };

//   return (
//     <section>
//       <Breadcrumb
//         routeSegments={[
//           { name: "Dashboard", path: "/" },
//           { name: "Attendance" },
//         ]}
//       />

//       {/* SEARCH */}
//       <Card className="p-3 shadow-sm mt-3">
//         <h5 className="mb-3 text-center">Daily Attendance</h5>

//         <Row className="justify-content-center">
//           <Col md={6}>
//             <div className="d-flex gap-2">
//               <Form.Control
//                 type="date"
//                 value={selectedDate}
//                 onChange={(e) => setSelectedDate(e.target.value)}
//               />

//               <Button
//                 onClick={handleSearch}
//                 style={{ background: "#7B5CD6", border: "none" }}
//               >
//                 Search
//               </Button>
//             </div>
//           </Col>
//         </Row>
//       </Card>

//       {/* TABLE */}
//       <Card className="p-2 mt-4 shadow-sm">
//         <div className="w-100 overflow-auto">
//           <table className="table table-bordered table-hover align-middle">
//             <thead style={{ background: "#cfc7d9" }}>
//               <tr>
//                 <th>No</th>
//                 <th>Employee</th>
//                 <th>Department</th>
//                 <th>Designation</th>
//                 <th>Role</th>
//                 <th>Date</th>

//                 <th>First In</th>
//                 <th>Last Out</th>
//                 <th>Total Work</th>
//                 <th>Status</th>
//               </tr>
//             </thead>

//             <tbody>
//               {loading ? (
//                 <tr>
//                   <td colSpan={10} className="text-center">
//                     Loading...
//                   </td>
//                 </tr>
//               ) : data.length === 0 ? (
//                 <tr>
//                   <td colSpan={10} className="text-center">
//                     No records found
//                   </td>
//                 </tr>
//               ) : (
//                 data.map((item, index) => (
//                   <tr key={index}>
//                     <td>{index + 1}</td>
//                     <td>{item.employee}</td>
//                     <td>{item.department || "-"}</td>
//                     <td>{item.designation || "-"}</td>
//                     <td>{item.role || "-"}</td>

//                     <td>
//                       {item.date
//                         ? (() => {
//                             const [y, m, d] = item.date
//                               .split("T")[0]
//                               .split("-");
//                             return `${d}/${m}/${y}`;
//                           })()
//                         : "-"}
//                     </td>

//                     <td>{item.firstIn}</td>
//                     <td>{item.lastOut}</td>
//                     <td>{item.totalWork}</td>
//                     <td>
//                       <Badge bg={getBadge(item.status)}>
//                         {item.status?.toUpperCase()}
//                       </Badge>
//                     </td>
//                   </tr>
//                 ))
//               )}
//             </tbody>
//           </table>
//         </div>
//       </Card>
//     </section>
//   );
// }

// import { useEffect, useState } from "react";
// import { Row, Col, Card, Button, Badge, Form } from "react-bootstrap";
// import Breadcrumb from "app/components/Breadcrumb";
// import api from "app/services/api";

// export default function AttendanceDashboard() {
//   const [data, setData] = useState([]);
//   const [loading, setLoading] = useState(false);
//   const [selectedDate, setSelectedDate] = useState("");

//   // 🔥 PAGINATION STATES
//   const [currentPage, setCurrentPage] = useState(1);
//   const [rowsPerPage, setRowsPerPage] = useState(20); // ✅ DEFAULT 20

//   useEffect(() => {
//     const today = new Date().toISOString().split("T")[0];
//     setSelectedDate(today);
//     fetchData(today);
//   }, []);

//   const fetchData = async (date) => {
//     try {
//       setLoading(true);

//       const res = await api.get("/api/attendance/by-date", {
//         params: { date },
//       });

//       const list = res?.data || [];

//       const enriched = await Promise.all(
//         list.map(async (item, i) => {
//           try {
//             const detailRes = await api.get(
//               `/api/attendance/${item.employee_id}`,
//               { params: { date } },
//             );

//             const logs = detailRes.data.logs || [];

//             const firstIn = logs[0]?.clock_in || "-";
//             const lastOut = logs[logs.length - 1]?.clock_out || "-";

//             // 🔥 TOTAL FIX
//             let total = 0;
//             logs.forEach((l) => {
//               if (l.clock_in && l.clock_out) {
//                 const [inH, inM] = l.clock_in.split(":").map(Number);
//                 const [outH, outM] = l.clock_out.split(":").map(Number);
//                 total += outH * 60 + outM - (inH * 60 + inM);
//               }
//             });

//             const h = String(Math.floor(total / 60)).padStart(2, "0");
//             const m = String(total % 60).padStart(2, "0");

//             return {
//               id: i + 1,
//               employee: item.employee,
//               department: item.department_name,
//               designation: item.designation_name,
//               role: item.role_name,
//               date: item.attendance_date,
//               status: item.attendance_status,
//               firstIn,
//               lastOut,
//               totalWork: `${h}:${m}`,
//             };
//           } catch (err) {
//             return {
//               id: i + 1,
//               employee: item.employee,
//               department: item.department_name,
//               designation: item.designation_name,
//               role: item.role_name,
//               date: item.attendance_date,
//               status: item.attendance_status,
//               firstIn: "-",
//               lastOut: "-",
//               totalWork: "00:00",
//             };
//           }
//         }),
//       );

//       setData(enriched);
//       setCurrentPage(1); // 🔥 reset page
//     } catch (err) {
//       console.error("❌ API error:", err);
//     } finally {
//       setLoading(false);
//     }
//   };

//   const handleSearch = () => {
//     if (!selectedDate) return;
//     fetchData(selectedDate);
//   };

//   const getBadge = (status) => {
//     switch (status) {
//       case "present":
//         return "success";
//       case "leave":
//         return "warning";
//       case "holiday":
//         return "primary";
//       case "weekoff":
//         return "info";
//       default:
//         return "danger";
//     }
//   };

//   // 🔥 PAGINATION LOGIC
//   const indexOfLast = currentPage * rowsPerPage;
//   const indexOfFirst = indexOfLast - rowsPerPage;
//   const currentData = data.slice(indexOfFirst, indexOfLast);
//   const totalPages = Math.ceil(data.length / rowsPerPage);

//   return (
//     <section>
//       <Breadcrumb
//         routeSegments={[
//           { name: "Dashboard", path: "/" },
//           { name: "Attendance" },
//         ]}
//       />

//       {/* SEARCH */}
//       {/* <Card className="p-3 shadow-sm mt-3">
//         <h5 className="mb-3 text-center">Daily Attendance</h5>

//         <Row className="justify-content-center">
//           <Col md={6}>
//             <div className="d-flex gap-2">
//               <Form.Control
//                 type="date"
//                 value={selectedDate}
//                 onChange={(e) => setSelectedDate(e.target.value)}
//               />

//               <Button
//                 onClick={handleSearch}
//                 style={{ background: "#7B5CD6", border: "none" }}
//               >
//                 Search
//               </Button>
//             </div>
//           </Col>
//         </Row>
//       </Card> */}

//       {/* TABLE */}
//       <Card className="p-2 mt-4 shadow-sm">
//         <div className="w-100 overflow-auto">
//           <table className="table table-bordered table-hover align-middle">
//             <thead style={{ background: "#cfc7d9" }}>
//               <tr>
//                 <th>No</th>
//                 <th>Employee</th>
//                 <th>Department</th>
//                 <th>Designation</th>
//                 <th>Role</th>
//                 <th>Date</th>
//                 <th>First In</th>
//                 <th>Last Out</th>
//                 <th>Total Work</th>
//                 <th>Status</th>
//               </tr>
//             </thead>

//             <tbody>
//               {loading ? (
//                 <tr>
//                   <td colSpan={10} className="text-center">
//                     Loading...
//                   </td>
//                 </tr>
//               ) : currentData.length === 0 ? (
//                 <tr>
//                   <td colSpan={10} className="text-center">
//                     No records found
//                   </td>
//                 </tr>
//               ) : (
//                 currentData.map((item, index) => (
//                   <tr key={index}>
//                     <td>{indexOfFirst + index + 1}</td>
//                     <td>{item.employee}</td>
//                     <td>{item.department || "-"}</td>
//                     <td>{item.designation || "-"}</td>
//                     <td>{item.role || "-"}</td>

//                     <td>
//                       {item.date
//                         ? (() => {
//                             const [y, m, d] = item.date
//                               .split("T")[0]
//                               .split("-");
//                             return `${d}/${m}/${y}`;
//                           })()
//                         : "-"}
//                     </td>

//                     <td>{item.firstIn}</td>
//                     <td>{item.lastOut}</td>
//                     <td>{item.totalWork}</td>

//                     <td>
//                       <Badge bg={getBadge(item.status)}>
//                         {item.status?.toUpperCase()}
//                       </Badge>
//                     </td>
//                   </tr>
//                 ))
//               )}
//             </tbody>
//           </table>
//         </div>

//         {/* 🔥 PAGINATION UI */}
//         <div className="d-flex justify-content-between align-items-center mt-3 flex-wrap gap-2">
//           <div className="d-flex align-items-center gap-2">
//             <span>Rows per page</span>
//             <Form.Select
//               value={rowsPerPage}
//               onChange={(e) => {
//                 const val =
//                   e.target.value === "all"
//                     ? data.length
//                     : Number(e.target.value);
//                 setRowsPerPage(val);
//                 setCurrentPage(1);
//               }}
//               style={{ width: "90px" }}
//             >
//               <option value={10}>10</option>
//               <option value={20}>20</option>
//               <option value={50}>50</option>
//               <option value="all">All</option>
//             </Form.Select>
//           </div>

//           <span>
//             {indexOfFirst + 1}–{Math.min(indexOfLast, data.length)} of{" "}
//             {data.length}
//           </span>

//           <div className="d-flex gap-1">
//             <Button
//               size="sm"
//               disabled={currentPage === 1}
//               onClick={() => setCurrentPage(1)}
//             >
//               ⏮
//             </Button>
//             <Button
//               size="sm"
//               disabled={currentPage === 1}
//               onClick={() => setCurrentPage((p) => p - 1)}
//             >
//               ◀
//             </Button>
//             <Button
//               size="sm"
//               disabled={currentPage === totalPages}
//               onClick={() => setCurrentPage((p) => p + 1)}
//             >
//               ▶
//             </Button>
//             <Button
//               size="sm"
//               disabled={currentPage === totalPages}
//               onClick={() => setCurrentPage(totalPages)}
//             >
//               ⏭
//             </Button>
//           </div>
//         </div>
//       </Card>
//     </section>
//   );
// }

import { useEffect, useState } from "react";
import { Row, Col, Card, Button, Badge, Form } from "react-bootstrap";
import Breadcrumb from "app/components/Breadcrumb";
import api from "app/services/api";

export default function AttendanceDashboard() {
  const [data, setData] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(false);

  const [filters, setFilters] = useState({
    department_id: "",
    employee_id: "",
    from_date: "",
    to_date: "",
  });

  // ================= LOAD DATA =================
  useEffect(() => {
    const fetchMaster = async () => {
      const dept = await api.get("/api/departments");
      setDepartments(dept.data.departments || []);

      const emp = await api.get("/api/employees");
      const list = Array.isArray(emp.data) ? emp.data : emp.data.data;
      setEmployees(list || []);
    };

    fetchMaster();
  }, []);

  // ================= FILTER EMP =================
  const filteredEmployees = employees.filter((emp) => {
    if (!filters.department_id) return true;

    const dept = departments.find(
      (d) => String(d.id) === String(filters.department_id),
    )?.department_name;

    return emp.department === dept;
  });

  // ================= FETCH =================
  const fetchData = async () => {
    const { employee_id, from_date, to_date } = filters;

    if (!employee_id || !from_date || !to_date) {
      alert("Fill all fields");
      return;
    }

    try {
      setLoading(true);

      const res = await api.get("/api/attendance/range", {
        params: filters,
      });

      const list = res.data || [];

      const mapped = list.map((item, i) => ({
        id: i + 1,
        employee: item.employee,
        department: item.department_name,
        designation: item.designation_name,
        role: item.role_name,
        date: item.attendance_date,
        status: item.attendance_status,
        firstIn: item.clock_in?.split(" ")[1]?.slice(0, 5) || "-",
        lastOut: item.clock_out?.split(" ")[1]?.slice(0, 5) || "-",
        totalWork: item.total_work || "00:00",
      }));

      console.log("API RESPONSE:", mapped);
      setData(mapped);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const getBadge = (status) => {
    switch (status) {
      case "present":
        return "success";
      case "leave":
        return "warning";
      case "holiday":
        return "primary";
      case "weekoff":
        return "info";
      default:
        return "danger";
    }
  };

  return (
    <section>
      <Breadcrumb
        routeSegments={[
          { name: "Dashboard", path: "/" },
          { name: "Attendance Range" },
        ]}
      />

      {/* 🔥 FILTER UI */}
      <Card className="p-3 shadow-sm mt-3">
        <Row className="g-2">
          <Col md={3}>
            <Form.Select
              value={filters.department_id}
              onChange={(e) =>
                setFilters({
                  ...filters,
                  department_id: e.target.value,
                  employee_id: "",
                })
              }
            >
              <option value="">Department</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.department_name}
                </option>
              ))}
            </Form.Select>
          </Col>

          <Col md={3}>
            <Form.Select
              value={filters.employee_id}
              onChange={(e) =>
                setFilters({ ...filters, employee_id: e.target.value })
              }
            >
              <option value="">Employee</option>
              {filteredEmployees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.employee}
                </option>
              ))}
            </Form.Select>
          </Col>

          <Col md={2}>
            <Form.Control
              type="date"
              value={filters.from_date}
              onChange={(e) =>
                setFilters({ ...filters, from_date: e.target.value })
              }
            />
          </Col>

          <Col md={2}>
            <Form.Control
              type="date"
              value={filters.to_date}
              onChange={(e) =>
                setFilters({ ...filters, to_date: e.target.value })
              }
            />
          </Col>

          <Col md="auto">
            <Button
              onClick={fetchData}
              style={{ background: "#7B5CD6", border: "none" }}
            >
              Search
            </Button>
          </Col>
        </Row>
      </Card>

      {/* 🔥 TABLE */}
      <Card className="p-2 mt-4 shadow-sm">
        <div className="w-100 overflow-auto">
          <table className="table table-bordered">
            <thead style={{ background: "#cfc7d9" }}>
              <tr>
                <th>No</th>
                <th>Employee</th>
                <th>Department</th>
                <th>Date</th>
                <th>First In</th>
                <th>Last Out</th>
                <th>Total Work</th>
                <th>Status</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="text-center">
                    Loading...
                  </td>
                </tr>
              ) : data.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center">
                    No records
                  </td>
                </tr>
              ) : (
                data.map((item, i) => (
                  <tr key={i}>
                    <td>{i + 1}</td>
                    <td>{item.employee}</td>
                    <td>{item.department}</td>

                    <td>
                      {(() => {
                        const date = new Date(item.date);
                        return date.toLocaleDateString("en-GB"); // 20/04/2026
                      })()}
                    </td>

                    <td>{item.firstIn}</td>
                    <td>{item.lastOut}</td>
                    <td>{item.totalWork}</td>

                    <td>
                      <Badge bg={getBadge(item.status)}>{item.status}</Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </section>
  );
}
