import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Row, Col, Card, Button, Badge, Modal, Form, Table } from "react-bootstrap";
import Breadcrumb from "app/components/Breadcrumb";
import api from "app/services/api";
import "./EmployeeTable.css";

// ─── Validation helpers ────────────────────────────────────────────────────
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const isValidPhone = (val) => /^\d{7,15}$/.test(val.replace(/[\s\-().+]/g, ""));
const isValidDate = (val) => val && !isNaN(new Date(val).getTime());
const isNotFuture = (val) => val && new Date(val) <= new Date();
// ─────────────────────────────────────────────────────────────────────────────

// ─── Avatar helper ────────────────────────────────────────────────────────
const AVATAR_COLORS = [
  { bg: "#EDE9FE", color: "#5B21B6" },
  { bg: "#DCFCE7", color: "#166534" },
  { bg: "#FEE2E2", color: "#991B1B" },
  { bg: "#DBEAFE", color: "#1E40AF" },
  { bg: "#FEF3C7", color: "#92400E" },
  { bg: "#FCE7F3", color: "#9D174D" },
];

function getAvatarStyle(name = "") {
  const idx = name.charCodeAt(0) % AVATAR_COLORS.length;
  return AVATAR_COLORS[idx];
}

function getInitials(name = "") {
  const parts = name.trim().split(" ");
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

// ─── Role badge colours ───────────────────────────────────────────────────
const ROLE_COLORS = {
  Developer:  { bg: "#EDE9FE", color: "#5B21B6" },
  Manager:    { bg: "#DCFCE7", color: "#166534" },
  Staff:      { bg: "#DBEAFE", color: "#1E40AF" },
  Admin:      { bg: "#FEF3C7", color: "#92400E" },
};

function RoleBadge({ role }) {
  const style = ROLE_COLORS[role] || { bg: "#F3F4F6", color: "#374151" };
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        padding: "3px 10px",
        borderRadius: "100px",
        fontSize: "11px",
        fontWeight: 600,
        letterSpacing: "0.02em",
        background: style.bg,
        color: style.color,
      }}
    >
      {role}
    </span>
  );
}

// ─── Icon-only action button ──────────────────────────────────────────────
function ActionBtn({ color, icon, label, onClick }) {
  return (
    <button
      title={label}
      aria-label={label}
      onClick={onClick}
      style={{
        width: 30,
        height: 30,
        borderRadius: 6,
        border: "none",
        background: color,
        color: "#fff",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        cursor: "pointer",
        fontSize: 14,
        flexShrink: 0,
        transition: "opacity 0.15s",
      }}
      onMouseEnter={(e) => (e.currentTarget.style.opacity = "0.8")}
      onMouseLeave={(e) => (e.currentTarget.style.opacity = "1")}
    >
      <i className={icon}></i>
    </button>
  );
}

// ─── Form field helpers for modal ────────────────────────────────────────
function FieldGroup({ label, required, error, children }) {
  return (
    <Form.Group>
      <Form.Label style={{ fontSize: 13, fontWeight: 500, marginBottom: 4 }}>
        {label} {required && <span style={{ color: "#dc2626" }}>*</span>}
      </Form.Label>
      {children}
      {error && (
        <div style={{ fontSize: 11, color: "#dc2626", marginTop: 3 }}>{error}</div>
      )}
    </Form.Group>
  );
}

// ─── Section divider for modal ────────────────────────────────────────────
function ModalSection({ title }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 10,
        margin: "20px 0 12px",
      }}
    >
      <span
        style={{
          fontSize: 11,
          fontWeight: 700,
          letterSpacing: "0.08em",
          textTransform: "uppercase",
          color: "#7C3AED",
          whiteSpace: "nowrap",
        }}
      >
        {title}
      </span>
      <div style={{ flex: 1, height: 1, background: "#E5E7EB" }} />
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────

export default function EmployeeTable() {
  const navigate = useNavigate();

  // ── Data states ──────────────────────────────────────────────────────────
  const [users, setUsers] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [designations, setDesignations] = useState([]);
  const [locations, setLocations] = useState([]);
  const [shifts, setShifts] = useState([]);
  const [roles, setRoles] = useState([]);

  // ── UI states ────────────────────────────────────────────────────────────
  const [showModal, setShowModal] = useState(false);
  const [showEyeMenu, setShowEyeMenu] = useState(false);
  const [showFilter, setShowFilter] = useState(false);
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(5);
  const [showCheckbox, setShowCheckbox] = useState(false);
  const [selectedRows, setSelectedRows] = useState([]);

  // ── Column visibility ────────────────────────────────────────────────────
  const [disabledCols, setDisabledCols] = useState({
    employee: false,
    company: false,
    department: false,
    designation: false,
    role: false,
    contact: false,
    status: false,
    action: false,
  });

  const toggleCol = (key) =>
    setDisabledCols((prev) => ({ ...prev, [key]: !prev[key] }));

  // ── Bulk modals ──────────────────────────────────────────────────────────
  const [showBulkLeaveModal, setShowBulkLeaveModal] = useState(false);
  const [showBulkSalaryModal, setShowBulkSalaryModal] = useState(false);
  const [leaveTypes, setLeaveTypes] = useState([]);
  const [leavePolicies, setLeavePolicies] = useState([]);
  const [salaryPolicies, setSalaryPolicies] = useState([]);
  const [selectedLeaveTypes, setSelectedLeaveTypes] = useState([]);
  const [selectedLeavePolicy, setSelectedLeavePolicy] = useState(null);
  const [selectedSalaryPolicy, setSelectedSalaryPolicy] = useState(null);
  const [monthlyGross, setMonthlyGross] = useState("");

  // ── Add Employee form ────────────────────────────────────────────────────
  const emptyForm = {
    first_name: "", last_name: "", staff_id: "", office_shift_id: "",
    email: "", contact_no: "", password: "", confirm_password: "",
    username: "", date_of_birth: "", gender: "", department_id: "",
    designation_id: "", role_users_id: "", joining_date: "", state: "",
    attendance_type: "", location_id: "", country: "", city: "",
    zip_code: "", address: "",
  };
  const [formData, setFormData] = useState(emptyForm);
  const [modalErrors, setModalErrors] = useState({});
  const [modalImageError, setModalImageError] = useState("");
  const [modalImageFile, setModalImageFile] = useState(null);

  // ── Effects ──────────────────────────────────────────────────────────────
  useEffect(() => {
    fetchEmployees();
    api.get("/api/company/all").then((r) => setCompanies(r.data.data || [])).catch(console.error);
    api.get("/api/departments").then((r) => setDepartments(r.data.departments || [])).catch(console.error);
    api.get("/api/office-shifts").then((r) => {
      const arr = Array.isArray(r.data) ? r.data : r.data?.data || [];
      setShifts(arr);
    }).catch(console.error);
    api.get("/api/roles/all").then((r) => setRoles(r.data.data || [])).catch(console.error);
    api.get("/api/geo-locations").then((r) => setLocations(r.data.data || [])).catch(console.error);
  }, []);

  useEffect(() => {
    if (!formData.department_id) return;
    api.get(`/api/designations?department_id=${formData.department_id}`)
      .then((r) => setDesignations(r.data.designations || []))
      .catch(console.error);
  }, [formData.department_id]);

  // ── Fetch helpers ────────────────────────────────────────────────────────
  const fetchEmployees = () => {
    api.get("/api/employees")
      .then((res) => {
        const data = res.data.data || [];
        setUsers(data.map((item, ind) => ({
          id: item.id,
          index: ind + 1,
          employee: item.employee,
          company: item.company || "N/A",
          department: item.department || "N/A",
          designation: item.designation || "N/A",
          role: item.role || "N/A",
          contact: item.email || item.contact_no || "N/A",
          is_active: item.is_active,
        })));
      })
      .catch(() => setUsers([]));
  };

  const fetchLeaveTypes = async () => {
    try {
      // Use leave-types endpoint for dropdown
      const res = await api.get("/api/leave-types");
      if (res.data?.success) setLeaveTypes(res.data.data);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchLeavePolicies = async () => {
    try {
      const res = await api.get("/api/leave-policy/list");
      if (res.data?.success) setLeavePolicies(res.data.data);
    } catch (e) { console.error(e); }
  };

  const fetchSalaryPolicies = async () => {
    try {
      const res = await api.get("/api/salary-policies");
      if (res.data?.success) setSalaryPolicies(res.data.data);
    } catch (e) { console.error(e); }
  };

  // ── Actions ──────────────────────────────────────────────────────────────
  const handleDelete = (item) => {
    if (!window.confirm(`Delete "${item.employee}"?`)) return;
    api.delete(`/api/employees/${item.id}`)
      .then(() => fetchEmployees())
      .catch(console.error);
  };

  const handleBulkDelete = () => {
    if (!selectedRows.length) return;
    if (!window.confirm(`Delete ${selectedRows.length} employees?`)) return;
    api.post("/api/employees/delete", { ids: selectedRows })
      .then(() => { setSelectedRows([]); setShowCheckbox(false); fetchEmployees(); })
      .catch(console.error);
  };

  const handleToggleStatus = async (item) => {
    try {
      const newStatus = item.is_active === 1 ? 0 : 1;
      await api.put(`/api/employees/${item.id}/status`, { is_active: newStatus });
      setUsers((prev) => prev.map((u) => u.id === item.id ? { ...u, is_active: newStatus } : u));
    } catch (e) { console.error(e); }
  };

  const openBulkLeaveModal = () => {
    if (!selectedRows.length) { alert("Select at least 1 employee first."); return; }
    fetchLeavePolicies();
    setSelectedLeavePolicy(null);
    setShowBulkLeaveModal(true);
  };

  const openBulkSalaryModal = () => {
    if (!selectedRows.length) { alert("Select at least 1 employee first."); return; }
    fetchSalaryPolicies();
    setShowBulkSalaryModal(true);
  };

  const handleApplyLeavePolicy = async () => {
    if (!selectedLeavePolicy) { alert("Select a leave policy."); return; }
    try {
      // Use new bulk assign API
      await api.post("/api/leave-policy/bulk-assign", {
        policy_id: selectedLeavePolicy,
        employee_ids: selectedRows,
        assigned_by: 1 // TODO: Get from auth context
      });
      alert(`Leave policy assigned to ${selectedRows.length} employees ✅`);
      setShowBulkLeaveModal(false);
      setSelectedLeavePolicy(null);
      setShowCheckbox(false);
      setSelectedRows([]);
    } catch (e) {
      console.error(e);
      alert(e.response?.data?.message || "Failed to assign leave policy ❌");
    }
  };

  const handleApplySalaryPolicy = async () => {
    if (!selectedSalaryPolicy && !monthlyGross) {
      alert("Enter monthly gross salary or select a policy.");
      return;
    }
    try {
      await Promise.all(selectedRows.map((empId) =>
        api.put(`/api/employees/${empId}/salary`, {
          monthly_gross: monthlyGross || 0,
          salary_policy_id: selectedSalaryPolicy,
        })
      ));
      alert(`Salary assigned to ${selectedRows.length} employees ✅`);
      setShowBulkSalaryModal(false);
      setSelectedSalaryPolicy(null);
      setMonthlyGross("");
      setShowCheckbox(false);
      setSelectedRows([]);
    } catch (e) { console.error(e); alert("Failed to assign salary ❌"); }
  };

  // ── Validation ────────────────────────────────────────────────────────────
  const validateModal = () => {
    const errs = {};
    if (!formData.first_name?.trim()) errs.first_name = "First name is required";
    else if (formData.first_name.trim().length > 50) errs.first_name = "Max 50 characters";
    if (!formData.last_name?.trim()) errs.last_name = "Last name is required";
    else if (formData.last_name.trim().length > 50) errs.last_name = "Max 50 characters";
    if (!formData.email?.trim()) errs.email = "Email is required";
    else if (!EMAIL_REGEX.test(formData.email.trim())) errs.email = "Enter a valid email";
    if (formData.contact_no && !isValidPhone(formData.contact_no)) errs.contact_no = "Phone must be 7–15 digits";
    if (!formData.username?.trim()) errs.username = "Username is required";
    else if (formData.username.trim().length < 3) errs.username = "At least 3 characters";
    else if (formData.username.trim().length > 50) errs.username = "Max 50 characters";
    if (formData.date_of_birth) {
      if (!isValidDate(formData.date_of_birth)) errs.date_of_birth = "Enter a valid date";
      else if (!isNotFuture(formData.date_of_birth)) errs.date_of_birth = "Cannot be a future date";
    }
    if (!formData.joining_date) errs.joining_date = "Joining date is required";
    else if (!isValidDate(formData.joining_date)) errs.joining_date = "Enter a valid date";
    else if (new Date(formData.joining_date) > new Date()) errs.joining_date = "Cannot be a future date";
    if (!formData.department_id) errs.department_id = "Department is required";
    if (!formData.designation_id) errs.designation_id = "Designation is required";
    if (!formData.office_shift_id) errs.office_shift_id = "Office shift is required";
    if (!formData.role_users_id) errs.role_users_id = "Role is required";
    if (!formData.location_id) errs.location_id = "Geo location is required";
    if (!formData.gender || !["Male", "Female"].includes(formData.gender)) errs.gender = "Please select a gender";
    if (!["Daily", "Hourly"].includes(formData.attendance_type)) errs.attendance_type = "Please select attendance type";
    setModalErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleModalImageChange = (e) => {
    const file = e.target.files[0];
    setModalImageFile(null);
    setModalImageError("");
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/gif", "image/jpg"].includes(file.type)) {
      setModalImageError("Only jpg, jpeg, png, gif allowed");
      e.target.value = "";
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setModalImageError("Image must be less than 5 MB");
      e.target.value = "";
      return;
    }
    setModalImageFile(file);
  };

  const handleAddEmployee = () => {
    if (!validateModal()) return;
    if (formData.password !== formData.confirm_password) {
      alert("Passwords do not match ❌");
      return;
    }
    const { company_id, confirm_password, ...payload } = formData;
    api.post("/api/add/employees", payload)
      .then(() => {
        setShowModal(false);
        setFormData(emptyForm);
        setModalErrors({});
        setModalImageFile(null);
        fetchEmployees();
      })
      .catch(console.error);
  };

  // ── Filtering & pagination ────────────────────────────────────────────────
  const filteredUsers = users.filter((item) =>
    item.employee?.toLowerCase().includes(search.toLowerCase()) ||
    item.company?.toLowerCase().includes(search.toLowerCase()) ||
    item.department?.toLowerCase().includes(search.toLowerCase()) ||
    item.role?.toLowerCase().includes(search.toLowerCase())
  );
  const totalRows = filteredUsers.length;
  const totalPages = rowsPerPage >= totalRows ? 1 : Math.ceil(totalRows / rowsPerPage);
  const startIndex = (currentPage - 1) * rowsPerPage;
  const paginatedUsers = filteredUsers.slice(startIndex, startIndex + rowsPerPage);

  const allPageSelected =
    paginatedUsers.length > 0 && paginatedUsers.every((u) => selectedRows.includes(u.id));

  const COLS = [
    { key: "employee", label: "Employee" },
    { key: "company", label: "Company" },
    { key: "department", label: "Department" },
    { key: "designation", label: "Designation" },
    { key: "role", label: "Role" },
    { key: "contact", label: "Contact" },
    { key: "status", label: "Status" },
    { key: "action", label: "Action" },
  ];

  // ────────────────────────────────────────────────────────────────────────
  return (
    <section className="et-page">
      <Breadcrumb
        routeSegments={[
          { name: "Dashboard", path: "/" },
          { name: "Employee", path: "/employees/EmployeesList" },
          { name: "Employee List" },
        ]}
      />

      {/* ── Toolbar card ─────────────────────────────────────────────────── */}
      <Card className="et-card mb-3">
        <Card.Body className="py-3 px-4">
          <div className="et-toolbar">
            {/* Left: primary actions */}
            <div className="et-btn-group">
              <button className="et-btn et-btn-purple" onClick={() => setShowModal(true)}>
                <i className="i-Business-Mens"></i>
                Add employee
              </button>
              <button className="et-btn et-btn-green" onClick={openBulkLeaveModal}>
                <i className="i-Checked-User"></i>
                Bulk leave
              </button>
              <button className="et-btn et-btn-amber" onClick={openBulkSalaryModal}>
                <i className="i-Money-2"></i>
                Bulk salary
              </button>
            </div>

            {/* Right: utility actions */}
            <div className="et-btn-group">
              <button className="et-icon-btn" title="Export PDF" aria-label="Export PDF"
                style={{ color: "#dc2626" }}>
                <i className="i-File-Horizontal-Text"></i>
              </button>
              <button className="et-icon-btn" title="Export CSV" aria-label="Export CSV"
                style={{ color: "#d97706" }}>
                <i className="i-File-CSV"></i>
              </button>
              <button className="et-icon-btn" title="Print" aria-label="Print"
                style={{ color: "#2563eb" }}>
                <i className="i-Billing"></i>
              </button>

              <div style={{ width: 1, height: 24, background: "#E5E7EB", margin: "0 4px" }} />

              {/* Column visibility toggle */}
              <div style={{ position: "relative" }}>
                <button
                  className="et-icon-btn"
                  style={{ gap: 4, paddingRight: 8 }}
                  onClick={() => setShowEyeMenu((v) => !v)}
                  aria-label="Toggle columns"
                >
                  <i className="i-Eye"></i>
                  <i className="i-Arrow-Down" style={{ fontSize: 10 }}></i>
                </button>
                {showEyeMenu && (
                  <div className="et-col-menu">
                    {COLS.map((c) => (
                      <label key={c.key} className="et-col-item">
                        <input
                          type="checkbox"
                          checked={!disabledCols[c.key]}
                          onChange={() => toggleCol(c.key)}
                          style={{ marginRight: 8 }}
                        />
                        {c.label}
                      </label>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Filter row */}
          {showFilter && (
            <div className="et-filter-row mt-3">
              <Form.Select onChange={(e) => {}}>
                <option value="">Company...</option>
                {companies.map((c) => <option key={c.id} value={c.id}>{c.company_name}</option>)}
              </Form.Select>
              <Form.Select onChange={(e) => {}}>
                <option value="">Department...</option>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.department_name}</option>)}
              </Form.Select>
              <Form.Select onChange={(e) => {}}>
                <option value="">Designation...</option>
                {designations.map((d) => <option key={d.id} value={d.id}>{d.designation_name}</option>)}
              </Form.Select>
              <Form.Select onChange={(e) => {}}>
                <option value="">Shift...</option>
                {shifts.map((s) => <option key={s.id} value={s.id}>{s.shift_name}</option>)}
              </Form.Select>
              <Button variant="dark" style={{ height: 36, padding: "0 20px" }}>Search</Button>
            </div>
          )}
        </Card.Body>
      </Card>

      {/* ── Table card ───────────────────────────────────────────────────── */}
      <Card className="et-card">
        <Card.Body className="p-0">
          {/* Table header bar */}
          <div className="et-table-header">
            <span className="et-table-title">
              Employees
              <span className="et-count">{totalRows}</span>
            </span>
            <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
              <div className="et-search-wrap">
                <i className="i-Search"></i>
                <input
                  className="et-search-input"
                  type="text"
                  placeholder="Search employees…"
                  value={search}
                  onChange={(e) => { setSearch(e.target.value); setCurrentPage(1); }}
                />
              </div>
              <button
                className={`et-btn ${showCheckbox ? "et-btn-outline-red" : "et-btn-outline"}`}
                style={{ height: 34, fontSize: 12, padding: "0 12px" }}
                onClick={() => {
                  setShowCheckbox((v) => !v);
                  setSelectedRows([]);
                }}
              >
                {showCheckbox ? "Cancel" : "Select"}
              </button>
              {showCheckbox && selectedRows.length > 0 && (
                <button
                  className="et-btn et-btn-red"
                  style={{ height: 34, fontSize: 12, padding: "0 12px" }}
                  onClick={handleBulkDelete}
                >
                  Delete {selectedRows.length}
                </button>
              )}
            </div>
          </div>

          {/* Selected info bar */}
          {showCheckbox && selectedRows.length > 0 && (
            <div className="et-selected-bar">
              <i className="i-Check text-white me-2"></i>
              {selectedRows.length} employee{selectedRows.length > 1 ? "s" : ""} selected
            </div>
          )}

          {/* Table */}
          <div style={{ overflowX: "auto" }}>
            <table className="et-table">
              <thead>
                <tr>
                  {showCheckbox && (
                    <th style={{ width: 40 }}>
                      <input
                        type="checkbox"
                        checked={allPageSelected}
                        onChange={(e) => {
                          if (e.target.checked) setSelectedRows(paginatedUsers.map((u) => u.id));
                          else setSelectedRows([]);
                        }}
                        className="et-checkbox"
                        aria-label="Select all on page"
                      />
                    </th>
                  )}
                  <th style={{ width: 48 }}>#</th>
                  {!disabledCols.employee && <th>Employee</th>}
                  {!disabledCols.company && <th>Company</th>}
                  {!disabledCols.department && <th>Department</th>}
                  {!disabledCols.designation && <th>Designation</th>}
                  {!disabledCols.role && <th>Role</th>}
                  {!disabledCols.contact && <th>Contact</th>}
                  {!disabledCols.status && <th>Status</th>}
                  {!disabledCols.action && <th style={{ width: 140 }}>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {paginatedUsers.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="et-empty">
                      <i className="i-Search" style={{ fontSize: 28, opacity: 0.3, display: "block", marginBottom: 8 }}></i>
                      No employees found
                    </td>
                  </tr>
                ) : paginatedUsers.map((item, index) => {
                  const avatarStyle = getAvatarStyle(item.employee);
                  return (
                    <tr key={item.id} className={selectedRows.includes(item.id) ? "et-row-selected" : ""}>
                      {showCheckbox && (
                        <td>
                          <input
                            type="checkbox"
                            checked={selectedRows.includes(item.id)}
                            onChange={(e) => {
                              if (e.target.checked) setSelectedRows((p) => [...p, item.id]);
                              else setSelectedRows((p) => p.filter((id) => id !== item.id));
                            }}
                            className="et-checkbox"
                            aria-label={`Select ${item.employee}`}
                          />
                        </td>
                      )}
                      <td className="et-num">{startIndex + index + 1}</td>

                      {!disabledCols.employee && (
                        <td>
                          <div className="et-emp-cell">
                            <div
                              className="et-avatar"
                              style={{ background: avatarStyle.bg, color: avatarStyle.color }}
                            >
                              {getInitials(item.employee)}
                            </div>
                            <div>
                              <div className="et-emp-name">{item.employee}</div>
                              <div className="et-emp-sub">{item.contact}</div>
                            </div>
                          </div>
                        </td>
                      )}

                      {!disabledCols.company && <td className="et-cell-muted">{item.company}</td>}
                      {!disabledCols.department && <td>{item.department}</td>}
                      {!disabledCols.designation && <td className="et-cell-muted">{item.designation}</td>}
                      {!disabledCols.role && <td><RoleBadge role={item.role} /></td>}
                      {!disabledCols.contact && <td className="et-cell-muted">{item.contact}</td>}

                      {!disabledCols.status && (
                        <td>
                          <div className="et-status-wrap">
                            <Form.Check
                              type="switch"
                              id={`status-${item.id}`}
                              checked={item.is_active === 1}
                              onChange={() => handleToggleStatus(item)}
                              aria-label={`Toggle status for ${item.employee}`}
                            />
                            <span
                              className="et-status-label"
                              style={{ color: item.is_active === 1 ? "#16a34a" : "#9CA3AF" }}
                            >
                              {item.is_active === 1 ? "Active" : "Inactive"}
                            </span>
                          </div>
                        </td>
                      )}

                      {!disabledCols.action && (
                        <td>
                          <div style={{ display: "flex", gap: 6 }}>
                            <ActionBtn
                              color="#7C3AED"
                              icon="i-Edit"
                              label={`Edit ${item.employee}`}
                              onClick={() => navigate(`/employees/${item.id}/general`, { state: item })}
                            />
                            <ActionBtn
                              color="#dc2626"
                              icon="i-Close-Window"
                              label={`Delete ${item.employee}`}
                              onClick={() => handleDelete(item)}
                            />
                            <ActionBtn
                              color="#d97706"
                              icon="i-File-Horizontal-Text"
                              label={`PDF for ${item.employee}`}
                              onClick={() => alert("PDF for ID: " + item.id)}
                            />
                            <ActionBtn
                              color="#2563eb"
                              icon="i-Map-Marker"
                              label={`Map for ${item.employee}`}
                              onClick={() => alert("Map for ID: " + item.id)}
                            />
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="et-pagination">
            <div className="et-pagination-left">
              <span className="et-pg-label">Rows per page</span>
              <select
                className="et-pg-select"
                value={rowsPerPage}
                onChange={(e) => {
                  const val = e.target.value === "all" ? filteredUsers.length : Number(e.target.value);
                  setRowsPerPage(val);
                  setCurrentPage(1);
                }}
              >
                <option value={5}>5</option>
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value="all">All</option>
              </select>
              <span className="et-pg-info">
                {totalRows === 0 ? "0" : startIndex + 1}–{Math.min(startIndex + rowsPerPage, totalRows)} of {totalRows}
              </span>
            </div>
            <div style={{ display: "flex", gap: 4 }}>
              {[
                { label: "⏮", title: "First", onClick: () => setCurrentPage(1), disabled: currentPage === 1 },
                { label: "◀", title: "Previous", onClick: () => setCurrentPage((p) => p - 1), disabled: currentPage === 1 },
                { label: "▶", title: "Next", onClick: () => setCurrentPage((p) => p + 1), disabled: currentPage >= totalPages },
                { label: "⏭", title: "Last", onClick: () => setCurrentPage(totalPages), disabled: currentPage >= totalPages },
              ].map((btn) => (
                <button
                  key={btn.title}
                  className="et-pg-btn"
                  title={btn.title}
                  aria-label={btn.title}
                  disabled={btn.disabled}
                  onClick={btn.onClick}
                >
                  {btn.label}
                </button>
              ))}
            </div>
          </div>
        </Card.Body>
      </Card>

      {/* ═══════════════════════════════════════════════════════════════════
          ADD EMPLOYEE MODAL
      ═══════════════════════════════════════════════════════════════════ */}
      <Modal show={showModal} onHide={() => setShowModal(false)} size="lg" centered>
        <Modal.Header closeButton className="et-modal-header">
          <Modal.Title className="et-modal-title">Add employee</Modal.Title>
        </Modal.Header>
        <Modal.Body style={{ padding: "8px 28px 16px" }}>
          <ModalSection title="Personal info" />
          <Row className="g-3">
            <Col md={6}>
              <FieldGroup label="First name" required error={modalErrors.first_name}>
                <Form.Control placeholder="First name" value={formData.first_name}
                  onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                  isInvalid={!!modalErrors.first_name} />
              </FieldGroup>
            </Col>
            <Col md={6}>
              <FieldGroup label="Last name" required error={modalErrors.last_name}>
                <Form.Control placeholder="Last name" value={formData.last_name}
                  onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                  isInvalid={!!modalErrors.last_name} />
              </FieldGroup>
            </Col>
            <Col md={6}>
              <FieldGroup label="Staff ID">
                <Form.Control placeholder="e.g. EMP-001" value={formData.staff_id || ""}
                  onChange={(e) => setFormData({ ...formData, staff_id: e.target.value })} />
              </FieldGroup>
            </Col>
            <Col md={6}>
              <FieldGroup label="Email" required error={modalErrors.email}>
                <Form.Control type="email" placeholder="name@company.com" value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  isInvalid={!!modalErrors.email} />
              </FieldGroup>
            </Col>
            <Col md={6}>
              <FieldGroup label="Phone" error={modalErrors.contact_no}>
                <Form.Control placeholder="+91 98XXX XXXXX" value={formData.contact_no}
                  onChange={(e) => setFormData({ ...formData, contact_no: e.target.value })}
                  isInvalid={!!modalErrors.contact_no} />
              </FieldGroup>
            </Col>
            <Col md={6}>
              <FieldGroup label="Date of birth" error={modalErrors.date_of_birth}>
                <Form.Control type="date" value={formData.date_of_birth}
                  onChange={(e) => setFormData({ ...formData, date_of_birth: e.target.value })}
                  isInvalid={!!modalErrors.date_of_birth} />
              </FieldGroup>
            </Col>
            <Col md={6}>
              <FieldGroup label="Gender" required error={modalErrors.gender}>
                <Form.Select value={formData.gender}
                  onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                  isInvalid={!!modalErrors.gender}>
                  <option value="">Select gender…</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                </Form.Select>
              </FieldGroup>
            </Col>
            <Col md={6}>
              <FieldGroup label="Profile image" error={modalImageError}>
                <Form.Control type="file" accept="image/jpeg,image/png,image/gif"
                  onChange={handleModalImageChange} isInvalid={!!modalImageError} />
              </FieldGroup>
            </Col>
          </Row>

          <ModalSection title="Work details" />
          <Row className="g-3">
            <Col md={6}>
              <FieldGroup label="Department" required error={modalErrors.department_id}>
                <Form.Select value={formData.department_id}
                  onChange={(e) => setFormData({ ...formData, department_id: e.target.value, designation_id: "" })}
                  isInvalid={!!modalErrors.department_id}>
                  <option value="">Select department…</option>
                  {departments.map((d) => <option key={d.id} value={d.id}>{d.department_name}</option>)}
                </Form.Select>
              </FieldGroup>
            </Col>
            <Col md={6}>
              <FieldGroup label="Designation" required error={modalErrors.designation_id}>
                <Form.Select value={formData.designation_id}
                  onChange={(e) => setFormData({ ...formData, designation_id: e.target.value })}
                  isInvalid={!!modalErrors.designation_id}
                  disabled={!formData.department_id}>
                  <option value="">Select designation…</option>
                  {designations.map((d) => <option key={d.id} value={d.id}>{d.designation_name}</option>)}
                </Form.Select>
              </FieldGroup>
            </Col>
            <Col md={6}>
              <FieldGroup label="Office shift" required error={modalErrors.office_shift_id}>
                <Form.Select value={formData.office_shift_id}
                  onChange={(e) => setFormData({ ...formData, office_shift_id: e.target.value })}
                  isInvalid={!!modalErrors.office_shift_id}>
                  <option value="">Select shift…</option>
                  {shifts.map((s) => <option key={s.id} value={s.id}>{s.shift_name}</option>)}
                </Form.Select>
              </FieldGroup>
            </Col>
            <Col md={6}>
              <FieldGroup label="Role" required error={modalErrors.role_users_id}>
                <Form.Select value={formData.role_users_id}
                  onChange={(e) => setFormData({ ...formData, role_users_id: e.target.value })}
                  isInvalid={!!modalErrors.role_users_id}>
                  <option value="">Select role…</option>
                  {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                </Form.Select>
              </FieldGroup>
            </Col>
            <Col md={6}>
              <FieldGroup label="Attendance type" required error={modalErrors.attendance_type}>
                <Form.Select value={formData.attendance_type}
                  onChange={(e) => setFormData({ ...formData, attendance_type: e.target.value })}
                  isInvalid={!!modalErrors.attendance_type}>
                  <option value="">Select type…</option>
                  <option value="Daily">Daily</option>
                  <option value="Hourly">Hourly</option>
                </Form.Select>
              </FieldGroup>
            </Col>
            <Col md={6}>
              <FieldGroup label="Date of joining" required error={modalErrors.joining_date}>
                <Form.Control type="date" value={formData.joining_date}
                  onChange={(e) => setFormData({ ...formData, joining_date: e.target.value })}
                  isInvalid={!!modalErrors.joining_date} />
              </FieldGroup>
            </Col>
            <Col md={6}>
              <FieldGroup label="Geo location" required error={modalErrors.location_id}>
                <Form.Select value={formData.location_id}
                  onChange={(e) => setFormData({ ...formData, location_id: e.target.value })}
                  isInvalid={!!modalErrors.location_id}>
                  <option value="">Select location…</option>
                  {locations.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
                </Form.Select>
              </FieldGroup>
            </Col>
          </Row>

          <ModalSection title="Account" />
          <Row className="g-3">
            <Col md={6}>
              <FieldGroup label="Username" required error={modalErrors.username}>
                <Form.Control placeholder="Username" value={formData.username}
                  onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                  isInvalid={!!modalErrors.username} />
              </FieldGroup>
            </Col>
            <Col md={6} />
            <Col md={6}>
              <FieldGroup label="Password" required>
                <Form.Control type="password" placeholder="••••••••" value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })} />
              </FieldGroup>
            </Col>
            <Col md={6}>
              <FieldGroup label="Confirm password" required>
                <Form.Control type="password" placeholder="••••••••" value={formData.confirm_password}
                  onChange={(e) => setFormData({ ...formData, confirm_password: e.target.value })} />
              </FieldGroup>
            </Col>
          </Row>

          <ModalSection title="Address" />
          <Row className="g-3">
            <Col md={6}>
              <FieldGroup label="Country">
                <Form.Select value={formData.country || ""}
                  onChange={(e) => setFormData({ ...formData, country: e.target.value })}>
                  <option value="">Select country…</option>
                  <option value="India">India</option>
                </Form.Select>
              </FieldGroup>
            </Col>
            <Col md={6}>
              <FieldGroup label="State">
                <Form.Select value={formData.state || ""}
                  onChange={(e) => setFormData({ ...formData, state: e.target.value })}>
                  <option value="">Select state…</option>
                  <option value="Maharashtra">Maharashtra</option>
                  <option value="Rajasthan">Rajasthan</option>
                  <option value="Gujarat">Gujarat</option>
                </Form.Select>
              </FieldGroup>
            </Col>
            <Col md={6}>
              <FieldGroup label="City">
                <Form.Control placeholder="Enter city" value={formData.city || ""}
                  onChange={(e) => setFormData({ ...formData, city: e.target.value })} />
              </FieldGroup>
            </Col>
            <Col md={6}>
              <FieldGroup label="Zip code">
                <Form.Control placeholder="Enter zip code" value={formData.zip_code || ""}
                  onChange={(e) => setFormData({ ...formData, zip_code: e.target.value })} />
              </FieldGroup>
            </Col>
            <Col md={12}>
              <FieldGroup label="Address">
                <Form.Control placeholder="Enter full address" value={formData.address || ""}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })} />
              </FieldGroup>
            </Col>
          </Row>
        </Modal.Body>
        <Modal.Footer className="et-modal-footer">
          <Button variant="light" onClick={() => setShowModal(false)}>Cancel</Button>
          <button className="et-btn et-btn-purple" onClick={handleAddEmployee}>
            <i className="i-Business-Mens"></i>
            Add employee
          </button>
        </Modal.Footer>
      </Modal>

      {/* ═══════════════════════════════════════════════════════════════════
          BULK LEAVE MODAL
      ═══════════════════════════════════════════════════════════════════ */}
      <Modal show={showBulkLeaveModal} onHide={() => setShowBulkLeaveModal(false)} size="md" centered>
        <Modal.Header closeButton className="et-modal-header">
          <Modal.Title className="et-modal-title">
            Apply leave policy
            <span className="et-modal-badge">{selectedRows.length} employees</span>
          </Modal.Title>
        </Modal.Header>
        <Modal.Body style={{ padding: "16px 24px" }}>
          <p style={{ fontSize: 13, color: "#6B7280", marginBottom: 14 }}>
            Select a leave policy to assign to the selected employees:
          </p>
          {leavePolicies.length === 0 ? (
            <div className="et-loading">Loading leave policies…</div>
          ) : (
            <Form.Select
              value={selectedLeavePolicy || ""}
              onChange={(e) => setSelectedLeavePolicy(e.target.value ? parseInt(e.target.value) : null)}
              style={{ marginBottom: 16 }}
            >
              <option value="">Select a policy...</option>
              {leavePolicies.map((policy) => (
                <option key={policy.id} value={policy.id}>
                  {policy.title} (Level {policy.level}) - {policy.components?.length || 0} leave types
                </option>
              ))}
            </Form.Select>
          )}

          {selectedLeavePolicy && (
            <div style={{ background: "#f8f9fa", padding: 12, borderRadius: 8, marginTop: 8 }}>
              <p style={{ fontSize: 12, fontWeight: 600, marginBottom: 8, color: "#663399" }}>
                Policy Details:
              </p>
              {leavePolicies
                .find((p) => p.id === selectedLeavePolicy)
                ?.components?.map((comp, i) => (
                  <div key={i} style={{ fontSize: 12, marginBottom: 4, display: "flex", justifyContent: "space-between" }}>
                    <span>{comp.leave_type}</span>
                    <span style={{ color: "#6B7280" }}>
                      {comp.allocated_days} days {comp.is_paid ? "(Paid)" : "(Unpaid)"}
                    </span>
                  </div>
                ))}
            </div>
          )}
        </Modal.Body>
        <Modal.Footer className="et-modal-footer">
          <Button variant="light" onClick={() => setShowBulkLeaveModal(false)}>Cancel</Button>
          <button
            className="et-btn et-btn-green"
            onClick={handleApplyLeavePolicy}
            disabled={!selectedLeavePolicy}
          >
            <i className="i-Checked-User"></i>
            Apply leave policy
          </button>
        </Modal.Footer>
      </Modal>

      {/* ═══════════════════════════════════════════════════════════════════
          BULK SALARY MODAL
      ═══════════════════════════════════════════════════════════════════ */}
      <Modal show={showBulkSalaryModal} onHide={() => setShowBulkSalaryModal(false)} size="md" centered>
        <Modal.Header closeButton className="et-modal-header">
          <Modal.Title className="et-modal-title">
            Apply salary
            <span className="et-modal-badge">{selectedRows.length} employees</span>
          </Modal.Title>
        </Modal.Header>
        <Modal.Body style={{ padding: "16px 24px" }}>
          <Row className="g-3">
            <Col md={12}>
              <FieldGroup label="Monthly gross salary (₹)" required>
                <Form.Control
                  type="number"
                  placeholder="e.g. 50000"
                  value={monthlyGross}
                  onChange={(e) => setMonthlyGross(e.target.value)}
                />
              </FieldGroup>
            </Col>
            <Col md={12}>
              <FieldGroup label="Salary policy (optional)">
                <Form.Select
                  value={selectedSalaryPolicy || ""}
                  onChange={(e) => setSelectedSalaryPolicy(e.target.value || null)}
                >
                  <option value="">No policy selected</option>
                  {salaryPolicies.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
                </Form.Select>
              </FieldGroup>
            </Col>
          </Row>
          <div className="et-info-note mt-3">
            <i className="i-Information"></i>
            Monthly gross salary is required. Policy is optional for future reference.
          </div>
        </Modal.Body>
        <Modal.Footer className="et-modal-footer">
          <Button variant="light" onClick={() => setShowBulkSalaryModal(false)}>Cancel</Button>
          <button
            className="et-btn et-btn-amber"
            onClick={handleApplySalaryPolicy}
            disabled={!monthlyGross}
          >
            <i className="i-Money-2"></i>
            Apply salary
          </button>
        </Modal.Footer>
      </Modal>
    </section>
  );
}