import React, { useState, useEffect } from "react";
import {
  Container,
  Row,
  Col,
  Form,
  Card,
  Button,
  Table,
  Modal,
} from "react-bootstrap";
import api from "app/services/api";

const AttendanceUI = () => {
  const [employees, setEmployees] = useState([]);
  const [allEmployees, setAllEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [designations, setDesignations] = useState([]);
  const [refreshKey, setRefreshKey] = useState(0); // ✅ force refresh trigger

  const [filters, setFilters] = useState({
    department_id: "",
    designation_id: "",
    employee_id: "",
  });

  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [logs, setLogs] = useState([]);
  const [isEditMode, setIsEditMode] = useState(false);
  const [isViewMode, setIsViewMode] = useState(false);

  // ✅ Frontend date bhi timezone-safe banao
  const todayLocal = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };

  const [date, setDate] = useState(todayLocal());
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [formData, setFormData] = useState({
    attendance_status: "present",
    total_work: "00:00",
  });

  const user = JSON.parse(localStorage.getItem("user")); // ya jaha tu store kar raha
  const isAdmin = user?.role === "admin";

  console.log("👤 Logged User:", user);

  // LOAD MASTER DATA
  useEffect(() => {
    const fetchData = async () => {
      console.log("🔵 Fetching master data...");
      try {
        const empRes = await api.get("/api/employees");
        const empList = Array.isArray(empRes.data)
          ? empRes.data
          : empRes.data.data;
        setAllEmployees(empList || []);

        const deptRes = await api.get("/api/departments");
        setDepartments(deptRes.data.departments || []);

        const desRes = await api.get("/api/designations");
        setDesignations(desRes.data.designations || []);
      } catch (err) {
        console.error("❌ Master data fetch error:", err);
      }
    };
    fetchData();
  }, []);

  // DEPENDENT FILTERS
  // const filteredEmployees = allEmployees.filter((emp) => {
  //   if (filters.department_id && emp.department_id != filters.department_id)
  //     return false;
  //   if (filters.designation_id && emp.designation_id != filters.designation_id)
  //     return false;
  //   return true;
  // });

  const filteredEmployees = allEmployees.filter((emp) => {
    console.log("👤 Checking:", emp.employee);

    const selectedDept = departments.find(
      (d) => String(d.id) === String(filters.department_id),
    )?.department_name;

    const selectedDesig = designations.find(
      (d) => String(d.id) === String(filters.designation_id),
    )?.designation_name;

    console.log("➡️ Selected Dept:", selectedDept);
    console.log("➡️ Emp Dept:", emp.department);

    if (filters.department_id && emp.department !== selectedDept) {
      console.log("❌ Dept mismatch");
      return false;
    }

    console.log("➡️ Selected Desig:", selectedDesig);
    console.log("➡️ Emp Desig:", emp.designation);

    if (filters.designation_id && emp.designation !== selectedDesig) {
      console.log("❌ Desig mismatch");
      return false;
    }

    console.log("✅ Passed:", emp.employee);
    return true;
  });

  const filteredDesignations = designations.filter((d) => {
    const selectedDept = departments.find(
      (dep) => String(dep.id) === String(filters.department_id),
    )?.department_name;

    if (filters.department_id && d.department_name !== selectedDept) {
      return false;
    }

    return true;
  });

  // LOAD ATTENDANCE
  useEffect(() => {
    const loadData = async () => {
      const params = { date };
      if (filters.employee_id) params.employee_id = filters.employee_id;
      if (filters.department_id) params.department_id = filters.department_id;
      if (filters.designation_id)
        params.designation_id = filters.designation_id;

      console.log("📤 API params being sent:", JSON.stringify(params));

      try {
        const res = await api.get("/api/attendance/by-date", { params });
        console.log("📥 Raw API response:", res.data);
        const list = Array.isArray(res.data) ? res.data : res.data.data;

        console.log("📥 Attendance response count:", list?.length);

        // ✅ DEBUG — har row ka status dekho
        console.log(
          "📥 All statuses from API:",
          list?.map((e) => ({
            id: e.id,
            date: e.attendance_date,
            status: e.attendance_status,
          })),
        );

        // ✅ Leave wali rows specifically
        const leaveRows = list?.filter((e) => e.attendance_status === "leave");
        console.log("🍃 Leave rows in response:", leaveRows?.length, leaveRows);

        setEmployees(list || []);
      } catch (err) {
        console.error("❌ Attendance fetch error:", err);
        setEmployees([]);
      }
    };

    loadData();
  }, [date, filters, refreshKey]); // ✅ refreshKey add kiya

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const isToday = (date) => {
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    return d.getTime() === today.getTime();
  };

  // PAGINATION
  const indexOfLast = currentPage * rowsPerPage;
  const indexOfFirst = indexOfLast - rowsPerPage;
  const currentEmployees = employees.slice(indexOfFirst, indexOfLast);
  const totalPages = Math.ceil(employees.length / rowsPerPage);

  const finalEmployees = isAdmin
    ? currentEmployees
    : currentEmployees.filter((emp) => isToday(emp.attendance_date));

  useEffect(() => {
    setCurrentPage(1);
  }, [filters, date]);

  const handleMark = (emp) => {
    setIsEditMode(false); // ✅ mark mode
    setIsViewMode(false);
    setSelectedEmployee(emp);
    setLogs([{ clock_in: "", clock_out: "" }]);
    setFormData({ attendance_status: "present" });
    setShowModal(true);
  };

  const handleEdit = async (emp) => {
    setIsEditMode(true);
    setIsViewMode(false);
    setSelectedEmployee(emp);

    try {
      const res = await api.get(
        `/api/attendance/${emp.employee_id}?date=${emp.attendance_date}`,
      );

      console.log("✏️ Edit response:", res.data);

      setLogs(
        res.data.logs?.length
          ? res.data.logs
          : [{ clock_in: "", clock_out: "" }],
      );

      setFormData({
        attendance_status: res.data.attendance_status || "present",
        total_work: res.data.total_work || "00:00",
      });
    } catch (err) {
      console.error("❌ Edit fetch error:", err);

      setLogs([{ clock_in: "", clock_out: "" }]);
      setFormData({
        attendance_status: "present",
        total_work: "00:00",
      });
    }

    setShowModal(true);
  };

  const handleUpdate = async () => {
    const cleanLogs = logs.filter((l) => l.clock_in && l.clock_out);

    if (cleanLogs.length === 0) {
      alert("Please enter valid time");
      return;
    }

    const payload = {
      employee_id: selectedEmployee.employee_id,
      attendance_date: selectedEmployee.attendance_date,
      attendance_status: formData.attendance_status,
      logs: cleanLogs,
    };

    console.log("📝 Updating payload:", payload);

    try {
      await api.put("/api/attendance/update", payload); // 🔥 NEW API
      setShowModal(false);
      setRefreshKey((k) => k + 1);
      alert("Updated ✅");
    } catch (err) {
      console.error("❌ Update error:", err);
      alert("Update failed ❌");
    }
  };

  const handleSave = async () => {
    const cleanLogs = logs.filter((l) => l.clock_in && l.clock_out);

    if (formData.attendance_status === "present" && cleanLogs.length === 0) {
      alert("Please enter at least one valid time");
      return;
    }

    const payload = {
      employee_id: selectedEmployee.employee_id,
      attendance_date: selectedEmployee.attendance_date || date,
      attendance_status: formData.attendance_status,
      logs: cleanLogs,
    };

    console.log("💾 Saving payload:", payload);

    try {
      await api.post("/api/attendance/addnew", payload);
      setShowModal(false);
      setRefreshKey((k) => k + 1);
      alert("Saved ✅");
    } catch (err) {
      console.error("❌ Save error:", err);
      alert("Save failed ❌");
    }
  };

  const handleView = async (emp) => {
    setIsEditMode(false); // ❗ important (read-only mode)
    setIsViewMode(true);
    setSelectedEmployee(emp);

    try {
      const res = await api.get(
        `/api/attendance/${emp.employee_id}?date=${emp.attendance_date}`,
      );

      console.log("👁️ View response:", res.data);

      setLogs(
        res.data.logs?.length
          ? res.data.logs
          : [{ clock_in: "", clock_out: "" }],
      );

      setFormData({
        attendance_status: res.data.attendance_status || "present",
        total_work: res.data.total_work || "00:00",
      });
    } catch (err) {
      console.error("❌ View error:", err);
    }

    setShowModal(true);
  };

  const getColor = (status) => {
    switch (status) {
      case "present":
        return "#16a34a";
      case "leave":
        return "#f59e0b";
      case "holiday":
        return "#3b82f6";
      case "weekoff":
        return "#8b5cf6";
      case "half_day":
        return "#14b8a6";
      default:
        return "#ef4444"; // absent
    }
  };

  const calculateTotal = (logs) => {
    let total = 0;

    logs.forEach((l) => {
      if (l.clock_in && l.clock_out) {
        const [inH, inM] = l.clock_in.split(":").map(Number);
        const [outH, outM] = l.clock_out.split(":").map(Number);

        total += outH * 60 + outM - (inH * 60 + inM);
      }
    });

    const h = String(Math.floor(total / 60)).padStart(2, "0");
    const m = String(total % 60).padStart(2, "0");

    return `${h}:${m}`;
  };

  useEffect(() => {
    if (logs.length > 0) {
      const total = calculateTotal(logs);

      setFormData((prev) => ({
        ...prev,
        total_work: total,
      }));
    }
  }, [logs]);

  return (
    <Container className="p-4" style={{ background: "#f0f4f8" }}>
      <h2 className="mb-4">Attendance Management</h2>

      {isAdmin && (
        <Row className="mb-3">
          <Col md={3}>
            <Form.Select
              value={filters.department_id}
              onChange={(e) => {
                console.log("🏢 Department Selected:", e.target.value);

                setFilters({
                  department_id: e.target.value,
                  designation_id: "",
                  employee_id: "",
                });
              }}
            >
              <option value="">All Department</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.department_name}
                </option>
              ))}
            </Form.Select>
          </Col>

          <Col md={3}>
            <Form.Select
              value={filters.designation_id}
              onChange={(e) => {
                console.log("🎯 Designation Selected:", e.target.value);

                setFilters({
                  ...filters,
                  designation_id: e.target.value,
                  employee_id: "",
                });
              }}
            >
              <option value="">All Designation</option>
              {filteredDesignations.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.designation_name}
                </option>
              ))}
            </Form.Select>
          </Col>

          <Col md={3}>
            <Form.Select
              value={filters.employee_id}
              onChange={(e) => {
                console.log("👤 Employee Selected:", e.target.value);

                setFilters((prev) => ({
                  ...prev,
                  employee_id: e.target.value,
                }));
              }}
            >
              <option value="">All Employee</option>
              {filteredEmployees.map((e) => (
                <option key={e.id} value={String(e.id)}>
                  {e.employee} ({e.id})
                </option>
              ))}
            </Form.Select>
          </Col>
          <Col md={3}>
            <Form.Control
              type="date"
              value={date}
              onChange={(e) => {
                console.log("📅 Selected Date:", e.target.value);
                setDate(e.target.value);
              }}
            />
          </Col>
        </Row>
      )}

      <Card className="p-2 shadow-sm">
        <div className="w-100 overflow-auto">
          <Table bordered hover responsive className="w-100 align-middle mb-0">
            <thead style={{ background: "#cfc7d9" }}>
              <tr>
                <th>No</th>
                <th>Employee</th>
                <th>Shift</th>
                <th>Department</th>
                <th>Designation</th>
                <th>Role</th>
                <th>Date</th>
                <th>Status</th>
                <th className="text-center">Action</th>
              </tr>
            </thead>

            <tbody>
              {finalEmployees.length === 0 ? (
                <tr>
                  <td colSpan={9} className="text-center text-muted py-3">
                    No records found
                  </td>
                </tr>
              ) : (
                finalEmployees.map((emp, index) => {
                  const status = emp.attendance_status || "absent";

                  return (
                    <tr
                      key={`${emp.employee_id}_${emp.attendance_date}_${index}`}
                    >
                      <td>{indexOfFirst + index + 1}</td>
                      <td className="text-nowrap">{emp.employee}</td>
                      <td>{emp.shift_name || "-"}</td>
                      <td>{emp.department_name || "-"}</td>
                      <td>{emp.designation_name || "-"}</td>
                      <td>{emp.role_name || "-"}</td>

                      <td>
                        {emp.attendance_date
                          ? (() => {
                              const [y, m, d] = emp.attendance_date
                                .split("T")[0]
                                .split("-");
                              return `${d}/${m}/${y}`;
                            })()
                          : "-"}
                      </td>

                      <td>
                        <span
                          style={{
                            background: getColor(status),
                            color: "#fff",
                            padding: "5px 12px",
                            borderRadius: "20px",
                            fontSize: "12px",
                            fontWeight: "500",
                          }}
                        >
                          {status.replace("_", " ").toUpperCase()}
                        </span>
                      </td>

                      {/* 🔥 ACTION BUTTONS CLEAN */}
                      <td className="text-center">
                        <div className="d-flex justify-content-center gap-2">
                          {/* MARK */}
                          <Button
                            size="sm"
                            style={{
                              background: "#22c55e",
                              border: "none",
                              minWidth: "65px",
                            }}
                            onClick={() => handleMark(emp)}
                          >
                            Mark
                          </Button>

                          {/* ADMIN */}
                          {isAdmin && (
                            <Button
                              size="sm"
                              style={{
                                background: "#3b82f6",
                                border: "none",
                                minWidth: "65px",
                              }}
                              onClick={() => handleEdit(emp)}
                            >
                              Edit
                            </Button>
                          )}

                          {/* NON-ADMIN */}
                          {!isAdmin && (
                            <Button
                              size="sm"
                              style={{
                                background: "#6b7280",
                                border: "none",
                                minWidth: "65px",
                              }}
                              onClick={() => handleView(emp)}
                            >
                              View
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </Table>
        </div>

        {/* 🔥 PAGINATION CLEAN */}
        <div className="d-flex justify-content-between align-items-center mt-3 flex-wrap gap-2">
          <div className="d-flex align-items-center gap-2">
            <span>Rows per page</span>
            <Form.Select
              value={rowsPerPage}
              onChange={(e) => {
                const val =
                  e.target.value === "all"
                    ? employees.length
                    : Number(e.target.value);
                setRowsPerPage(val);
                setCurrentPage(1);
              }}
              style={{ width: "90px" }}
            >
              <option value={5}>5</option>
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value="all">All</option>
            </Form.Select>
          </div>

          <span>
            {indexOfFirst + 1}–{Math.min(indexOfLast, employees.length)} of{" "}
            {employees.length}
          </span>

          <div className="d-flex gap-1">
            <Button
              variant="secondary"
              size="sm"
              disabled={currentPage === 1}
              onClick={() => setCurrentPage(1)}
            >
              ⏮
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={currentPage === 1}
              onClick={() => setCurrentPage((p) => p - 1)}
            >
              ◀
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={currentPage === totalPages || totalPages === 0}
              onClick={() => setCurrentPage((p) => p + 1)}
            >
              ▶
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={currentPage === totalPages || totalPages === 0}
              onClick={() => setCurrentPage(totalPages)}
            >
              ⏭
            </Button>
          </div>
        </div>
      </Card>

      <Modal show={showModal} onHide={() => setShowModal(false)} centered>
        <Modal.Header closeButton>
          <Modal.Title>
            {selectedEmployee?.employee} —{" "}
            {selectedEmployee?.attendance_date
              ? (() => {
                  const [y, m, d] = selectedEmployee.attendance_date
                    .split("T")[0]
                    .split("-");
                  return `${d}/${m}/${y}`;
                })()
              : date}
          </Modal.Title>
        </Modal.Header>

        <Modal.Body>
          {!isViewMode && (
            <Form.Select
              className="mb-3"
              value={formData.attendance_status}
              onChange={(e) =>
                setFormData({ ...formData, attendance_status: e.target.value })
              }
            >
              <option value="present">Present</option>
              <option value="absent">Absent</option>
              <option value="leave">Leave</option>
              <option value="half_day">Half Day</option>
              <option value="weekoff">Week Off</option>
              <option value="holiday">Holiday</option>
            </Form.Select>
          )}

          {/* 🔥 MULTIPLE CLOCK IN OUT */}
          {logs.map((log, index) => (
            <Row key={index} className="mb-2">
              <Col>
                <Form.Control
                  type="time"
                  value={log.clock_in}
                  disabled={isViewMode}
                  onChange={(e) => {
                    const updated = [...logs];
                    updated[index].clock_in = e.target.value;

                    setLogs(updated);
                  }}
                />
              </Col>

              <Col>
                <Form.Control
                  type="time"
                  value={log.clock_out}
                  disabled={isViewMode}
                  onChange={(e) => {
                    const updated = [...logs];
                    updated[index].clock_out = e.target.value;

                    setLogs(updated);
                  }}
                />
              </Col>

              {!isViewMode && !isEditMode && (
                <Col md="auto">
                  <Button
                    variant="danger"
                    onClick={() => {
                      if (logs.length === 1) return;
                      const updated = logs.filter((_, i) => i !== index);
                      setLogs(updated);
                    }}
                  >
                    X
                  </Button>
                </Col>
              )}
            </Row>
          ))}

          {!isViewMode && !isEditMode && (
            <Button
              size="sm"
              onClick={() => {
                const last = logs[logs.length - 1];
                if (last && (!last.clock_in || !last.clock_out)) {
                  alert("Pehle previous row fill karo");
                  return;
                }
                setLogs([...logs, { clock_in: "", clock_out: "" }]);
              }}
            >
              + Add More
            </Button>
          )}
          <Form.Group className="mt-3">
            <Form.Label>Total Work</Form.Label>
            <Form.Control value={formData.total_work} disabled={isViewMode} />
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowModal(false)}>
            Close
          </Button>

          {!isViewMode &&
            (isEditMode ? (
              <Button variant="warning" onClick={handleUpdate}>
                Update
              </Button>
            ) : (
              <Button variant="primary" onClick={handleSave}>
                Save
              </Button>
            ))}
        </Modal.Footer>
      </Modal>
    </Container>
  );
};

export default AttendanceUI;
