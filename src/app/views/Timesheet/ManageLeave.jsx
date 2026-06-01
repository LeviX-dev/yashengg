import { useEffect, useState } from "react";
import {
  Row,
  Col,
  Card,
  Button,
  Modal,
  Form,
  Dropdown,
  Table,
} from "react-bootstrap";
import Breadcrumb from "app/components/Breadcrumb";

import jsPDF from "jspdf";
import "jspdf-autotable";
import Select from "react-select";
import api from "app/services/api";

export default function SearchInDataTable() {
  const [users, setUsers] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [filteredLeaves, setFilteredLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCheckbox, setShowCheckbox] = useState(false);
  const [selectedRows, setSelectedRows] = useState([]);
  const [successMsg, setSuccessMsg] = useState("");

  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(5);
  const [showAll, setShowAll] = useState(false);

  const [showModal, setShowModal] = useState(false);
  const [showHolidayModal, setShowHolidayModal] = useState(false);
  const [editData, setEditData] = useState({});
  const [search, setSearch] = useState("");

  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);

  const [isEdit, setIsEdit] = useState(false);
  const toggleColumn = (column) => {
    setVisibleColumns((prev) => ({
      ...prev,
      [column]: !prev[column],
    }));
  };

  const [visibleColumns, setVisibleColumns] = useState({
    leaveType: true,
    employee: true,
    department: true,
    description: true,
    duration: true,
    appliedDate: true,
    status: true,
    action: true,
  });

  const [leaveForm, setLeaveForm] = useState({
    leaveType: "",
    company: "",
    department: "",
    employee: "",
    startDate: "",
    endDate: "",
    totalDays: "",
    description: "",
    remarks: "",
    status: "",
    notification: false,
  });

  const handleLeaveChange = (e) => {
    const { name, value, type, checked } = e.target;
    setLeaveForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleDownloadPDF = () => {
    const doc = new jsPDF();
    const tableColumn = ["No", "Department", "Remark"];
    const tableRows = users.map((item, index) => [
      index + 1,
      item.department,
      item.remark,
    ]);

    doc.autoTable({
      head: [tableColumn],
      body: tableRows,
    });

    doc.save("departments.pdf");
  };

  const handleBulkDelete = async () => {
    if (selectedRows.length === 0) {
      alert("Please select at least one leave to delete.");
      return;
    }

    if (!window.confirm("Are you sure you want to delete selected leaves?"))
      return;

    try {
      await Promise.all(
        selectedRows.map((id) =>
        api
        .delete(`/api/leaves/${id}`),
        ),
      );

      const updatedLeaves = leaves.filter(
        (item) => !selectedRows.includes(item.id),
      );

      setLeaves(updatedLeaves);
      setFilteredLeaves(updatedLeaves);

      setSelectedRows([]);
      setShowCheckbox(false);

      setSuccessMsg("Selected leaves deleted successfully!");
      setTimeout(() => setSuccessMsg(""), 3000);
    } catch (error) {
      console.error(error);
    }
  };

  // const handleSaveLeave = async () => {
  //   try {
  //     const payload = {
  //       leaveType: Number(leaveForm.leaveType),
  //       company: 1,
  //       department: Number(leaveForm.department),
  //       employee: Number(leaveForm.employee),
  //       start_date: leaveForm.startDate,
  //       end_date: leaveForm.endDate,
  //       total_days: Number(leaveForm.totalDays),
  //       description: leaveForm.description,
  //       remarks: leaveForm.remarks,
  //       status: leaveForm.status,
  //       notification: leaveForm.notification ? 1 : 0,
  //     };

  //     if (isEdit) {
  //       await axios.put(
  //         `http://localhost:5000/api/leaves/${editData.id}`,
  //         payload,
  //       );

  //       setSuccessMsg("Leave updated successfully ");
  //     } else {
  //       await axios.post("http://localhost:5000/api/leaves", payload);

  //       setSuccessMsg("Leave added successfully ");
  //     }

  //     setShowHolidayModal(false);
  //     setIsEdit(false);

  //     setTimeout(() => setSuccessMsg(""), 3000);

  //     setLeaveForm({
  //       leaveType: "",
  //       company: "",
  //       department: "",
  //       employee: "",
  //       startDate: "",
  //       endDate: "",
  //       totalDays: "",
  //       description: "",
  //       remarks: "",
  //       status: "",
  //       notification: false,
  //     });
  //   } catch (err) {
  //     console.error(err);
  //     alert(err.response?.data?.error || "Error saving leave");
  //   }
  // };
const handleSaveLeave = async () => {

  // ✅ VALIDATION (DOES NOT TOUCH TOTAL DAYS)
  if (!leaveForm.leaveType) {
    alert("Please select Leave Type");
    return;
  }

  if (!leaveForm.department) {
    alert("Please select Department");
    return;
  }

  if (!leaveForm.employee) {
    alert("Please select Employee");
    return;
  }

  if (!leaveForm.startDate) {
    alert("Please select Start Date");
    return;
  }

  if (!leaveForm.endDate) {
    alert("Please select End Date");
    return;
  }

  if (!leaveForm.totalDays) {
    alert("Total days not calculated. Please select dates");
    return;
  }

  if (!leaveForm.status) {
    alert("Please select Status");
    return;
  }

  try {
    const payload = {
      leaveType: Number(leaveForm.leaveType),
      company: 1,
      department: Number(leaveForm.department),
      employee: Number(leaveForm.employee),
      start_date: leaveForm.startDate,
      end_date: leaveForm.endDate,
      total_days: Number(leaveForm.totalDays), // ✅ unchanged
      description: leaveForm.description,
      remarks: leaveForm.remarks,
      status: leaveForm.status,
      notification: leaveForm.notification ? 1 : 0,
    };

    if (isEdit) {
      await api.put(
        `/api/leaves/${editData.id}`,
        payload
      );
      setSuccessMsg("Leave updated successfully ");
    } else {
      await api.post("/api/leaves", payload);
      setSuccessMsg("Leave added successfully ");
    }

    // ✅ FETCH AGAIN (IMPORTANT)
    const leaveRes = await api.get("/api/leaves");
    const leaveData = leaveRes?.data?.data || [];

    const mappedLeaves = leaveData.map((item) => ({
      ...item,
      duration: `${item.start_date?.split("T")[0]} To ${
        item.end_date?.split("T")[0]
      } (Total ${item.total_days} Days)`,
    }));

    setLeaves(mappedLeaves);
    setFilteredLeaves(mappedLeaves);

    setShowHolidayModal(false);
    setIsEdit(false);

    setTimeout(() => setSuccessMsg(""), 3000);

    setLeaveForm({
      leaveType: "",
      company: "",
      department: "",
      employee: "",
      startDate: "",
      endDate: "",
      totalDays: "", // ✅ still used
      description: "",
      remarks: "",
      status: "",
      notification: false,
    });

  } catch (err) {
    console.error(err);
    alert(err.response?.data?.error || "Error saving leave");
  }
};
  useEffect(() => {
    setLoading(true);

    Promise.all([
      api.get("/api/leaves"),
      api.get("/api/employees"),
      api.get("/api/departments"),
    ])
      .then(([leaveRes, empRes, deptRes]) => {
        console.log("DEPT 👉", deptRes.data);
        console.log("DEPT FULL RESPONSE 👉", deptRes);
        console.log("DEPT DATA 👉", deptRes?.data);
        console.log("FINAL ARRAY 👉", deptRes?.data?.data);

        const leaveData = leaveRes?.data?.data || [];
        const employeeData = empRes?.data?.data || [];

        const departmentData = deptRes?.data?.departments || [];

        const mappedLeaves = leaveData.map((item) => ({
          ...item,

          duration: `${item.start_date?.split("T")[0]} To ${
            item.end_date?.split("T")[0]
          } (Total ${item.total_days} Days)`,
        }));

        setLeaves(mappedLeaves);
        setFilteredLeaves(mappedLeaves);

        setEmployees(employeeData);
        setDepartments(departmentData);
      })
      .catch((err) => {
        console.error("API ERROR:", err);
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    if (!search) {
      setFilteredLeaves(leaves);
      return;
    }

    const lower = search.toLowerCase();

    const filtered = leaves.filter((item) =>
      Object.values(item).some(
        (val) => val && val.toString().toLowerCase().includes(lower),
      ),
    );

    setFilteredLeaves(filtered);
    setCurrentPage(1);
  }, [search, leaves]);

  useEffect(() => {
    if (leaveForm.startDate && leaveForm.endDate) {
      const start = new Date(leaveForm.startDate);
      const end = new Date(leaveForm.endDate);

      const diffTime = end.getTime() - start.getTime();
      const days = Math.floor(diffTime / (1000 * 60 * 60 * 24)) + 1;

      setLeaveForm((prev) => ({
        ...prev,
        totalDays: days > 0 ? days : "",
      }));
    } else {
      setLeaveForm((prev) => ({
        ...prev,
        totalDays: "",
      }));
    }
  }, [leaveForm.startDate, leaveForm.endDate]);

  const totalRows = filteredLeaves.length;
  const totalPages =
    rowsPerPage >= totalRows ? 1 : Math.ceil(totalRows / rowsPerPage);
  const startIndex = (currentPage - 1) * rowsPerPage;

  const paginatedLeaves = showAll
    ? filteredLeaves
    : filteredLeaves.slice(startIndex, startIndex + rowsPerPage);
  console.log("Departments State:", departments);

  const handleDeleteLeave = async (id) => {
    if (!window.confirm("Are you sure you want to delete this leave?")) return;

    try {
      await api.delete(`/api/leaves/${id}`);

      const updatedLeaves = leaves.filter((item) => item.id !== id);
      setLeaves(updatedLeaves);
      setFilteredLeaves(updatedLeaves);

      setSuccessMsg("Leave deleted successfully!");
      setTimeout(() => setSuccessMsg(""), 3000);
    } catch (error) {
      console.error(error);
    }
  };

  return (
    <section>
      <Breadcrumb
        routeSegments={[
          { name: "Dashboard", path: "/" },
          { name: "User", path: "/user/UserList" },
          { name: "Users List" },
        ]}
      />

      <div className="mb-3">
        <Row>
          <Col lg={12}>
            <Card body>
              {successMsg && (
                <div
                  style={{
                    background: "#d4edda",
                    color: "#155724",
                    padding: "10px",
                    borderRadius: "5px",
                    marginBottom: "10px",
                    fontWeight: "500",
                  }}
                >
                  {successMsg}
                </div>
              )}
              <div className="d-flex justify-content-between align-items-center">
                <div className="d-flex">
                  <Button
                    className="btn-icon m-1 text-white border-0"
                    style={{ backgroundColor: "#663399" }}
                    onClick={() => setShowHolidayModal(true)}
                  >
                    + Add Leave
                  </Button>

                  <Button
                    className="btn-icon m-1 text-white border-0"
                    style={{
                      backgroundColor: "#c4302b",
                      height: "38px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      padding: "0 12px",
                    }}
                    onClick={() => {
                      if (showCheckbox && selectedRows.length > 0) {
                        handleBulkDelete();
                      } else {
                        setShowCheckbox(true);
                      }
                    }}
                  >
                    <span className="ul-btn__icon">
                      <i className="i-Close-Window text-18 text-white"></i>
                    </span>
                    <span className="ul-btn__text ml-2">Bulk Delete</span>
                  </Button>
                </div>

                <div className="d-flex align-items-center border-0">
                  <Button
                    className="btn-icon d-flex align-items-center justify-content-center me-1"
                    style={{
                      width: 36,
                      height: 36,
                      backgroundColor: "#f44336",
                      border: "none",
                      borderRadius: "0",
                    }}
                  >
                    <i className="i-File-Horizontal-Text text-18 text-white"></i>
                  </Button>

                  <Button
                    className="btn-icon d-flex align-items-center justify-content-center me-1"
                    style={{
                      width: 36,
                      height: 36,
                      backgroundColor: "#ffc107",
                      border: "none",
                      borderRadius: "0",
                    }}
                  >
                    <i className="i-File-CSV text-18 text-white"></i>
                  </Button>

                  <Button
                    className="btn-icon d-flex align-items-center justify-content-center me-1"
                    style={{
                      width: 36,
                      height: 36,
                      backgroundColor: "#007bff",
                      border: "none",
                      borderRadius: "0",
                    }}
                  >
                    <i className="i-Billing text-18 text-white"></i>
                  </Button>

                  <Dropdown align="end">
                    <Dropdown.Toggle
                      className="btn-icon d-flex align-items-center justify-content-center"
                      style={{
                        width: 36,
                        height: 36,
                        backgroundColor: "#663399",
                        border: "none",
                        borderRadius: 0,
                      }}
                    >
                      <i className="i-Eye text-18 text-white"></i>
                    </Dropdown.Toggle>

                    <Dropdown.Menu style={{ backgroundColor: "#7d5bbe" }}>
                      <Dropdown.Item onClick={() => toggleColumn("leaveType")}>
                        Leave Type
                      </Dropdown.Item>

                      <Dropdown.Item onClick={() => toggleColumn("employee")}>
                        Employee
                      </Dropdown.Item>

                      <Dropdown.Item onClick={() => toggleColumn("department")}>
                        Department
                      </Dropdown.Item>

                      <Dropdown.Item
                        onClick={() => toggleColumn("description")}
                      >
                        Description
                      </Dropdown.Item>

                      <Dropdown.Item onClick={() => toggleColumn("duration")}>
                        Duration
                      </Dropdown.Item>

                      <Dropdown.Item
                        onClick={() => toggleColumn("appliedDate")}
                      >
                        Applied Date
                      </Dropdown.Item>
                      <Dropdown.Item onClick={() => toggleColumn("status")}>
                        Status
                      </Dropdown.Item>
                      <Dropdown.Item onClick={() => toggleColumn("action")}>
                        Action
                      </Dropdown.Item>
                    </Dropdown.Menu>
                  </Dropdown>
                </div>
              </div>
            </Card>
          </Col>
        </Row>
      </div>

      <Card body>
        <div className="d-flex justify-content-between align-items-center mb-2">
          <Card.Title>Leave Applications</Card.Title>

          <div style={{ display: "flex", alignItems: "center" }}>
            <input
              type="text"
              placeholder="Search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{
                width: "260px",
                height: "38px",
                border: "1px solid #d1d1d1",
                borderRight: "none",
                paddingLeft: "10px",
              }}
            />
            <div
              style={{
                width: "40px",
                height: "38px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                border: "1px solid #d1d1d1",
                background: "#f5f5f5",
              }}
            >
              <i className="i-Magnifi-Glass"></i>
            </div>

            <div
              onClick={handleDownloadPDF}
              style={{
                width: "40px",
                height: "38px",
                backgroundColor: "#6f42c1",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                borderTopRightRadius: "6px",
                cursor: "pointer",
              }}
            >
              <i className="i-Download text-white"></i>
            </div>
          </div>
        </div>

        <Table bordered hover>
          <thead style={{ backgroundColor: "#cfc7d9" }}>
            <tr>
              {showCheckbox && (
                <th style={{ backgroundColor: "#cfc7d9" }}>
                  <input
                    type="checkbox"
                    style={{ transform: "scale(1.4)", cursor: "pointer" }}
                    checked={
                      paginatedLeaves.length > 0 &&
                      paginatedLeaves.every((item) =>
                        selectedRows.includes(item.id),
                      )
                    }
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedRows(paginatedLeaves.map((item) => item.id));
                      } else {
                        setSelectedRows([]);
                      }
                    }}
                  />
                </th>
              )}
              <th style={{ backgroundColor: "#cfc7d9" }}>No</th>
              {visibleColumns.leaveType && (
                <th style={{ backgroundColor: "#cfc7d9" }}>Leave Type</th>
              )}
              {visibleColumns.employee && (
                <th style={{ backgroundColor: "#cfc7d9" }}>Employee</th>
              )}
              {visibleColumns.department && (
                <th style={{ backgroundColor: "#cfc7d9" }}>Department</th>
              )}
              {visibleColumns.description && (
                <th style={{ backgroundColor: "#cfc7d9" }}>Description</th>
              )}
              {visibleColumns.duration && (
                <th style={{ backgroundColor: "#cfc7d9" }}>Duration</th>
              )}
              {visibleColumns.appliedDate && (
                <th style={{ backgroundColor: "#cfc7d9" }}>Applied Date</th>
              )}
              {visibleColumns.status && (
                <th style={{ backgroundColor: "#cfc7d9" }}>Status</th>
              )}

              {visibleColumns.action && (
                <th style={{ backgroundColor: "#cfc7d9" }}>Action</th>
              )}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan="8" className="text-center">
                  Loading...
                </td>
              </tr>
            ) : paginatedLeaves.length > 0 ? (
              paginatedLeaves.map((item, index) => (
                <tr key={item.id}>
                  {showCheckbox && (
                    <td>
                      <input
                        type="checkbox"
                        style={{ transform: "scale(1.4)", cursor: "pointer" }}
                        checked={selectedRows.includes(item.id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedRows((prev) => [...prev, item.id]);
                          } else {
                            setSelectedRows((prev) =>
                              prev.filter((id) => id !== item.id),
                            );
                          }
                        }}
                      />
                    </td>
                  )}
                  <td>{startIndex + index + 1}</td>
                  {visibleColumns.leaveType && <td>{item.leaveType}</td>}
                  {visibleColumns.employee && <td>{item.employee}</td>}
                  {visibleColumns.department && <td>{item.department}</td>}
                  {visibleColumns.description && <td>{item.description}</td>}
                  {visibleColumns.duration && <td>{item.duration}</td>}
                  {visibleColumns.appliedDate && <td>{item.appliedDate}</td>}

                  {visibleColumns.status && (
                    <td>
                      <span
                        style={{
                          padding: "4px 10px",
                          borderRadius: "4px",
                          color: "white",
                          backgroundColor:
                            item.status === "approved"
                              ? "#28a745"
                              : item.status === "rejected"
                                ? "#dc3545"
                                : "#ffc107",
                        }}
                      >
                        {item.status}
                      </span>
                    </td>
                  )}
                  {visibleColumns.action && (
                    <td>
                      <div className="d-flex gap-2">
                        {/* VIEW */}
                        <Button
                          size="sm"
                          style={{
                            backgroundColor: "#2ecc71",
                            border: "none",
                            width: "32px",
                            height: "32px",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                          onClick={() => {
                            setEditData(item);

                            setIsEdit(false);

                            setShowModal(true);

                            setLeaveForm({
                              leaveType: item.leaveType || "",
                              company: item.company || "",
                              department: item.department || "",
                              employee: item.employee || "",

                              startDate: item.start_date?.split("T")[0] || "",
                              endDate: item.end_date?.split("T")[0] || "",
                              totalDays: item.total_days || "",

                              description: item.description || "",
                              remarks: item.remarks || "",
                              status: item.status || "",
                              notification: item.notification || false,
                            });
                          }}
                          title="View"
                        >
                          <i
                            className="i-Eye text-white"
                            style={{ fontSize: "18px" }}
                          ></i>
                        </Button>

                        {/* EDIT */}
                        <Button
                          size="sm"
                          style={{
                            backgroundColor: "#663399",
                            border: "none",
                            width: "32px",
                            height: "32px",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                          onClick={() => {
                            setEditData(item);
                            setIsEdit(true);

                            setLeaveForm({
                              leaveType: item.leaveTypeId || "",
                              company: item.company_id || "",
                              department: item.department_id || "",
                              employee: item.employee_id || "",

                              startDate: item.start_date?.split("T")[0] || "",
                              endDate: item.end_date?.split("T")[0] || "",
                              totalDays: item.total_days || "",

                              description: item.description || "",
                              remarks: item.remarks || "",
                              status: item.status || "",
                              notification: item.notification === 1,
                            });

                            setShowHolidayModal(true);
                          }}
                          title="Edit"
                        >
                          <i className="i-Edit text-white"></i>
                        </Button>

                        {/* DELETE */}
                        <Button
                          size="sm"
                          style={{
                            backgroundColor: "#dc3545",
                            border: "none",
                            width: "32px",
                            height: "32px",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                          onClick={() => handleDeleteLeave(item.id)}
                          title="Delete"
                        >
                          <i
                            className="i-Close-Window text-white"
                            style={{ fontSize: "13px" }}
                          ></i>
                        </Button>
                      </div>
                    </td>
                  )}
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan="8" className="text-center">
                  No data found
                </td>
              </tr>
            )}
          </tbody>
        </Table>

        {/* PAGINATION CONTROLS */}
        <div className="d-flex justify-content-end align-items-center mt-3">
          <span className="me-2">Rows per page</span>
          <Form.Select
            value={showAll ? "all" : rowsPerPage}
            onChange={(e) => {
              if (e.target.value === "all") {
                setShowAll(true);
                setRowsPerPage(totalRows);
              } else {
                setShowAll(false);
                setRowsPerPage(Number(e.target.value));
              }
              setCurrentPage(1);
            }}
            style={{ width: "90px", marginRight: "15px" }}
          >
            <option value={5}>5</option>
            <option value={10}>10</option>
            <option value={20}>20</option>
            <option value="all">All</option>
          </Form.Select>

          <span className="me-3">
            {totalRows > 0 ? startIndex + 1 : 0}-
            {Math.min(startIndex + rowsPerPage, totalRows)} of {totalRows}
          </span>

          <Button
            style={{
              backgroundColor: "#7d5bbe",
              border: "none",
              marginRight: "5px",
            }}
            disabled={currentPage === 1}
            onClick={() => setCurrentPage(1)}
          >
            ⏮
          </Button>

          <Button
            style={{
              backgroundColor: "#7d5bbe",
              border: "none",
              marginRight: "5px",
            }}
            disabled={currentPage === 1}
            onClick={() => setCurrentPage(currentPage - 1)}
          >
            ◀
          </Button>

          <Button
            style={{
              backgroundColor: "#7d5bbe",
              border: "none",
              marginRight: "5px",
            }}
            disabled={currentPage === totalPages || totalRows === 0}
            onClick={() => setCurrentPage(currentPage + 1)}
          >
            ▶
          </Button>

          <Button
            style={{ backgroundColor: "#7d5bbe", border: "none" }}
            disabled={currentPage === totalPages || totalRows === 0}
            onClick={() => setCurrentPage(totalPages)}
          >
            ⏭
          </Button>
        </div>
      </Card>

      {/* View Modal */}
      <Modal show={showModal} onHide={() => setShowModal(false)} centered>
        <Modal.Header closeButton>
          <Modal.Title>View Leave</Modal.Title>
        </Modal.Header>

        <Modal.Body>
          <Form>
            <Row>
              <Col md={6} className="mb-2">
                <Form.Label>Leave Type</Form.Label>
                <Form.Control value={editData?.leaveType || ""} readOnly />
              </Col>

              <Col md={6} className="mb-2">
                <Form.Label>Employee</Form.Label>
                <Form.Control value={editData?.employee || ""} readOnly />
              </Col>

              <Col md={6} className="mb-2">
                <Form.Label>Department</Form.Label>
                <Form.Control value={editData?.department || ""} readOnly />
              </Col>

              <Col md={6} className="mb-2">
                <Form.Label>Status</Form.Label>
                <Form.Control value={editData?.status || ""} readOnly />
              </Col>

              <Col md={6} className="mb-2">
                <Form.Label>Start Date</Form.Label>
                <Form.Control value={editData?.start_date || ""} readOnly />
              </Col>

              <Col md={6} className="mb-2">
                <Form.Label>End Date</Form.Label>
                <Form.Control value={editData?.end_date || ""} readOnly />
              </Col>

              <Col md={6} className="mb-2">
                <Form.Label>Total Days</Form.Label>
                <Form.Control value={editData?.total_days || ""} readOnly />
              </Col>

              <Col md={12} className="mb-2">
                <Form.Label>Description</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={2}
                  value={editData?.description || ""}
                  readOnly
                />
              </Col>

              {/* <Col md={12} className="mb-2">
          <Form.Label>Remarks</Form.Label>
          <Form.Control as="textarea" rows={2} value={editData?.remarks || ""} readOnly />
        </Col> */}
            </Row>
          </Form>
        </Modal.Body>

        <Modal.Footer>
          <Button onClick={() => setShowModal(false)}>Close</Button>
        </Modal.Footer>
      </Modal>

      {/* Add Leave Modal */}
      <Modal
        show={showHolidayModal}
        onHide={() => setShowHolidayModal(false)}
        size="lg"
        centered
      >
        <Modal.Header closeButton>
          <Modal.Title>{isEdit ? "Edit Leave" : "Add Leave"}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form>
            <Row>
            <Col md={6} className="mb-3">
  <Form.Label>Leave Type *</Form.Label>

  <Select
    className="form-select p-0"
    classNamePrefix="react-select"
    name="leaveType"
    options={[
      { value: "1", label: "Casual" },
      { value: "2", label: "Medical" },
      { value: "3", label: "Others" },
    ]}
    value={
      [
        { value: "1", label: "Casual" },
        { value: "2", label: "Medical" },
        { value: "3", label: "Others" },
      ].find((opt) => opt.value === leaveForm.leaveType) || null
    }
    onChange={(selected) =>
      handleLeaveChange({
        target: {
          name: "leaveType",
          value: selected?.value || "",
        },
      })
    }
    placeholder="Leave Type"
    menuPlacement="bottom"
    isSearchable={false}
  />
</Col>
              {/* <Col md={6} className="mb-3">
                <Form.Label>Company *</Form.Label>
                <Form.Select
                  name="company"
                  value={leaveForm.company}
                  onChange={handleLeaveChange}
                >
                  <option value="">Select Company...</option>
                  <option value="1">Company A</option>
                  <option value="2">Company B</option>
                </Form.Select>
              </Col> */}
              <Col md={6} className="mb-3">
                <Form.Label>Department *</Form.Label>

                <Select
                  className="form-select p-0"
                  classNamePrefix="react-select"
                  name="department"
                  options={
                    departments.length > 0
                      ? departments.map((dept) => ({
                          value: dept.id,
                          label: dept.department_name,
                        }))
                      : []
                  }
                  value={
                    departments
                      .map((dept) => ({
                        value: dept.id,
                        label: dept.department_name,
                      }))
                      .find((opt) => opt.value === leaveForm.department) || null
                  }
                  onChange={(selected) =>
                    handleLeaveChange({
                      target: {
                        name: "department",
                        value: selected?.value || "",
                      },
                    })
                  }
                  placeholder="Select department"
                  menuPlacement="bottom"
                  isSearchable
                />
              </Col>

              <Col md={6} className="mb-3">
                <Form.Label>Employee Name *</Form.Label>
                <Select
                  options={employees.map((emp) => ({
                    value: emp.id,
                    label: emp.name,
                  }))}
                  value={
                    employees
                      .map((emp) => ({
                        value: emp.id,
                        label: emp.name,
                      }))
                      .find((opt) => opt.value === leaveForm.employee) || null
                  }
                  onChange={(selected) =>
                    setLeaveForm((prev) => ({
                      ...prev,
                      employee: selected?.value || "",
                    }))
                  }
                  placeholder="Select employee"
                  menuPlacement="bottom"
                />
              </Col>

              <Col md={6} className="mb-3">
                <Form.Label>Start Date *</Form.Label>
                <Form.Control
                  type="date"
                  name="startDate"
                  value={leaveForm.startDate}
                  onChange={handleLeaveChange}
                />
              </Col>
              <Col md={6} className="mb-3">
                <Form.Label>End Date *</Form.Label>
                <Form.Control
                  type="date"
                  name="endDate"
                  value={leaveForm.endDate}
                  onChange={handleLeaveChange}
                />
              </Col>
              <Col md={6} className="mb-3">
                <Form.Label>Total Days</Form.Label>
                <Form.Control
                  type="text"
                  name="totalDays"
                  value={leaveForm.totalDays}
                  readOnly
                />
              </Col>
              <Col md={6} className="mb-3">
                <Form.Label>Description</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={2}
                  name="description"
                  value={leaveForm.description}
                  onChange={handleLeaveChange}
                />
              </Col>
              {/* <Col md={6} className="mb-3">
                  <Form.Label>Remarks</Form.Label>
                  <Form.Control as="textarea" rows={2} name="remarks" value={leaveForm.remarks} onChange={handleLeaveChange} />
                </Col> */}
            <Col md={6} className="mb-3">
  <Form.Label>Status</Form.Label>

  <Select
    className="form-select p-0"
    classNamePrefix="react-select"
    name="status"
    options={[
      { value: "pending", label: "Pending" },
      { value: "approved", label: "Approved" },
      { value: "rejected", label: "Rejected" },
    ]}
    value={[
      { value: "pending", label: "Pending" },
      { value: "approved", label: "Approved" },
      { value: "rejected", label: "Rejected" },
    ].find((opt) => opt.value === leaveForm.status) || null}
    onChange={(selected) =>
      handleLeaveChange({
        target: {
          name: "status",
          value: selected?.value || "",
        },
      })
    }
    placeholder="Select Status..."
    menuPlacement="bottom"
    isSearchable={false}
  />
</Col>
              {/* <Col md={12} className="mb-3">
                  <Form.Check type="checkbox" label="Notification" name="notification" checked={leaveForm.notification} onChange={handleLeaveChange} />
                </Col> */}
            </Row>
          </Form>
        </Modal.Body>
        <Modal.Footer className="justify-content-center border-0">
          <Button
            style={{
              backgroundColor: "#663399",
              border: "none",
              padding: "8px 60px",
            }}
            onClick={handleSaveLeave}
          >
            {isEdit ? "Update" : "Add"}
          </Button>
        </Modal.Footer>
      </Modal>
    </section>
  );
}
