import { useEffect, useMemo, useState } from "react";
import { RBTable } from "@pallassystems/react-bootstrap-table";
import { Row, Col, Card, Button, Badge, Modal, Form, Spinner, Dropdown } from "react-bootstrap";
import Breadcrumb from "app/components/Breadcrumb";
import api from "app/services/api";

const globalStyle = `
  .table-responsive { overflow: visible !important; }
  .dropdown-menu { z-index: 9999 !important; }
  .dropdown-toggle::after { display: none !important; }
  .emp-avatar {
    width: 32px; height: 32px; border-radius: 50%;
    background: #ede8fb; color: #534AB7;
    display: flex; align-items: center; justify-content: center;
    font-size: 11px; font-weight: 600; flex-shrink: 0;
  }
  .btn-delete {
    width: 30px; height: 30px; border-radius: 8px;
    background: #fee2e2 !important; border: none !important;
    display: flex; align-items: center; justify-content: center;
    padding: 0;
  }
  .btn-delete:hover { background: #fecaca !important; }
  .status-trigger {
    display: inline-flex; align-items: center; gap: 5px;
    padding: 5px 10px; border-radius: 20px;
    border: 1px solid #ddd !important; background: white !important;
    font-size: 12px; font-weight: 500; color: #333 !important;
    white-space: nowrap;
  }
  .dp-dot {
    display: inline-block; width: 7px; height: 7px;
    border-radius: 50%; margin-right: 8px;
  }
`;

const formatDate = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
};

const getInitials = (name = "") =>
  name
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");

const STATUS_META = {
  pending: { bg: "#FFF3CD", color: "#856404", dot: "#D9960A", label: "Pending" },
  approved: { bg: "#D1FAE5", color: "#065F46", dot: "#10B981", label: "Approved" },
  rejected: { bg: "#FEE2E2", color: "#991B1B", dot: "#EF4444", label: "Rejected" },
};

export default function LeaveManager() {
  const [loading, setLoading] = useState(false);
  const [leaves, setLeaves] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [leavePolicies, setLeavePolicies] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [tableVersion, setTableVersion] = useState(0);

  const emptyForm = {
    employee_id: "",
    leave_type: "",
    start_date: "",
    end_date: "",
    total_days: "",
    description: "",
    status: "pending",
  };

  const [form, setForm] = useState(emptyForm);

  const fetchLeaves = async () => {
    try {
      const res = await api.get("/api/leaves");
      const items = res.data?.data || [];
      const mapped = items.map((it) => ({
        ...it,
        employee_name: it.employee || it.employee_name || "",
        applied_date: formatDate(it.appliedDate || it.applied_date),
        leave_type: it.leaveType || it.leave_type || "",
        total_days: it.total_days ?? it.totalDays ?? "",
        start_date: formatDate(it.start_date || it.startDate || it.start),
        end_date: formatDate(it.end_date || it.endDate || it.end),
        department: it.department || (it.department_id ? String(it.department_id) : ""),
      }));
      setLeaves(mapped);
      setTableVersion((v) => v + 1);
    } catch (err) {
      console.error("Fetch leaves error:", err);
    }
  };

  const fetchEmployees = async () => {
    try {
      const res = await api.get("/api/employees");
      setEmployees(res.data?.data || []);
    } catch (err) {
      console.error("Fetch employees error:", err);
    }
  };

  const fetchLeavePolicies = async () => {
    try {
      const res = await api.get("/api/leave-policy/list");
      const policies = res.data?.data || res.data || [];
      const allTypes = [];
      policies.forEach((p) => {
        const types = p.components || p.leaves;
        if (!types) return;
        types.forEach((l) => {
          const typeName = l.leave_type || l.type;
          if (typeName && !allTypes.find((t) => t.type === typeName)) {
            allTypes.push({
              type: typeName,
              isPaid: l.is_paid !== undefined ? l.is_paid : l.isPaid,
            });
          }
        });
      });
      setLeavePolicies(allTypes);
    } catch (err) {
      console.error("Fetch policies error:", err);
    }
  };

  useEffect(() => {
    setLoading(true);
    Promise.all([fetchLeaves(), fetchEmployees(), fetchLeavePolicies()]).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (form.start_date && form.end_date) {
      const diff = Math.floor((new Date(form.end_date) - new Date(form.start_date)) / 86400000) + 1;
      setForm((prev) => ({ ...prev, total_days: diff > 0 ? diff : 0 }));
    }
  }, [form.start_date, form.end_date]);

  const handleFormChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const openAddModal = () => {
    setEditingId(null);
    setForm(emptyForm);
    setShowModal(true);
  };

  const handleSave = async () => {
    try {
      if (editingId) {
        await api.put(`/api/leaves/${editingId}`, form);
        alert("Leave updated successfully!");
      } else {
        await api.post("/api/leave/apply", form);
        alert("Leave added successfully!");
      }
      setShowModal(false);
      setEditingId(null);
      setForm(emptyForm);
      await fetchLeaves();
    } catch (err) {
      console.error("Save leave error:", err);
      alert("Failed to save leave");
    }
  };

  const handleChangeStatus = async (id, status) => {
    const previousLeaves = leaves;
    const normalizedId = String(id);
    setLeaves((prev) =>
      prev.map((leave) => (String(leave.id) === normalizedId ? { ...leave, status } : leave))
    );
    setTableVersion((v) => v + 1);

    try {
      await api.put(`/api/leaves/${id}`, { status });
    } catch (err) {
      console.error("Change status error:", err);
      setLeaves(previousLeaves);
      setTableVersion((v) => v + 1);
      alert("Failed to change status");
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this leave?")) return;
    try {
      await api.delete(`/api/leave/delete/${id}`);
      alert("Leave deleted successfully!");
      await fetchLeaves();
    } catch (err) {
      console.error("Delete leave error:", err);
      alert("Failed to delete leave");
    }
  };

  const columns = useMemo(
    () => [
      {
        accessorKey: "index",
        header: "#",
        size: 50,
        Cell: ({ originalRow, row }) => {
          const item = originalRow || row;
          const idx = leaves.findIndex((l) => String(l.id) === String(item?.id));
          return idx >= 0 ? idx + 1 : "-";
        },
      },
      {
        accessorKey: "employee_name",
        header: "Employee",
        searchable: true,
        Cell: ({ originalRow, row }) => {
          const item = originalRow || row;
          if (!item) return null;
          const { employee_name = "", department = "" } = item;
          return (
            <div className="d-flex align-items-center gap-2">
              <div className="emp-avatar">{getInitials(employee_name)}</div>
              <div>
                <div style={{ fontWeight: 500, fontSize: 13 }}>{employee_name || "—"}</div>
                {department && <div style={{ fontSize: 11, color: "#888", marginTop: 1 }}>{department}</div>}
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: "leave_type",
        header: "Leave Type",
        searchable: true,
        Cell: ({ originalRow, row }) => {
          const item = originalRow || row;
          return (
            <span
              style={{
                display: "inline-block",
                padding: "2px 9px",
                borderRadius: 4,
                background: "#f3f0f9",
                fontSize: 12,
                color: "#534AB7",
                border: "0.5px solid #d6ceee",
              }}
            >
              {item?.leave_type || "—"}
            </span>
          );
        },
      },
      {
        accessorKey: "duration",
        header: "Duration",
        Cell: ({ originalRow, row }) => {
          const item = originalRow || row;
          if (!item) return "N/A";
          const { start_date, end_date, total_days } = item;
          if (!start_date || !end_date) return "N/A";
          return (
            <div>
              <div style={{ fontSize: 13 }}>
                {start_date} → {end_date}
              </div>
              <div style={{ fontSize: 11, color: "#888", marginTop: 1 }}>
                {total_days || 1} day{total_days !== 1 ? "s" : ""}
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: "applied_date",
        header: "Applied",
        searchable: true,
        Cell: ({ originalRow, row }) => (
          <span style={{ fontSize: 12, color: "#888" }}>{(originalRow || row)?.applied_date || "—"}</span>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        searchable: true,
        Cell: ({ originalRow, row }) => {
          const item = originalRow || row;
          const status = item?.status || "pending";
          const meta = STATUS_META[status] || STATUS_META.pending;
          return (
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
                padding: "3px 9px",
                borderRadius: 20,
                background: meta.bg,
                color: meta.color,
                fontSize: 11,
                fontWeight: 500,
              }}
            >
              <span style={{ width: 6, height: 6, borderRadius: "50%", background: meta.dot, display: "inline-block" }} />
              {meta.label}
            </span>
          );
        },
      },
      {
        accessorKey: "action",
        header: "Actions",
        size: 150,
        Cell: ({ originalRow, row }) => {
          const item = originalRow || row;
          if (!item) return null;
          const currentMeta = STATUS_META[item.status] || STATUS_META.pending;
          return (
            <div className="d-flex align-items-center gap-2" style={{ flexWrap: "nowrap" }}>
              <Button
                className="btn-delete"
                onClick={() => handleDelete(item.id)}
                title="Delete leave"
                aria-label="Delete leave"
              >
                <i className="i-Trash" style={{ fontSize: 15, color: "#DC2626" }} />
              </Button>

              <Dropdown drop="start">
                <Dropdown.Toggle
                  as={Button}
                  id={`status-dd-${item.id}`}
                  className="status-trigger"
                  title="Change status"
                >
                  <span style={{ width: 7, height: 7, borderRadius: "50%", background: currentMeta.dot, display: "inline-block" }} />
                  {currentMeta.label}
                  <i className="i-Arrow-Down" style={{ fontSize: 10, opacity: 0.6 }} />
                </Dropdown.Toggle>

                <Dropdown.Menu renderOnMount popperConfig={{ strategy: "fixed", modifiers: [{ name: "offset", options: { offset: [0, 4] } }] }}>
                  {Object.entries(STATUS_META).map(([key, meta]) => (
                    <Dropdown.Item
                      key={key}
                      onClick={() => handleChangeStatus(item.id, key)}
                      style={{ fontSize: 13, fontWeight: item.status === key ? 600 : 400 }}
                    >
                      <span className="dp-dot" style={{ background: meta.dot }} />
                      {meta.label}
                      {item.status === key && <i className="i-Yes" style={{ float: "right", fontSize: 13, color: "#663399" }} />}
                    </Dropdown.Item>
                  ))}
                </Dropdown.Menu>
              </Dropdown>
            </div>
          );
        },
      },
    ],
    [leaves]
  );

  return (
    <section>
      <style>{globalStyle}</style>

      <Breadcrumb
        routeSegments={[
          { name: "Dashboard", path: "/" },
          { name: "HR Calendar" },
          { name: "Manage Leaves" },
        ]}
      />

      <Card className="mb-3">
        <Card.Body className="d-flex justify-content-between align-items-center py-3">
          <div>
            <h5 className="mb-0" style={{ fontWeight: 600 }}>Manage Leaves</h5>
            <p className="mb-0 text-muted" style={{ fontSize: 13 }}>
              {leaves.length} total record{leaves.length !== 1 ? "s" : ""}
            </p>
          </div>
          <Button style={{ backgroundColor: "#663399", border: "none", borderRadius: 8 }} onClick={openAddModal}>
            <i className="i-Add text-white mr-2" /> Add Leave
          </Button>
        </Card.Body>
      </Card>

      <Card className="mb-3">
        <Card.Body className="p-0">
          {loading ? (
            <div className="text-center py-5">
              <Spinner animation="border" style={{ color: "#663399" }} />
              <p className="mt-2 text-muted" style={{ fontSize: 13 }}>Loading leaves…</p>
            </div>
          ) : (
            <div className="table-responsive" style={{ overflow: "visible" }}>
              <RBTable
                key={tableVersion}
                data={leaves}
                columns={columns}
                varient="primary"
                toolbar={{
                  enableFilters: true,
                  enableGlobalFilter: true,
                  enableDensityToggle: true,
                  enableExportButton: true,
                }}
                footer={{ enablePagination: true, pageSize: 10 }}
              />
            </div>
          )}
        </Card.Body>
      </Card>

      <Modal show={showModal} onHide={() => setShowModal(false)} size="lg" centered>
        <Modal.Header closeButton style={{ backgroundColor: "#663399", color: "white" }}>
          <Modal.Title style={{ fontSize: 16 }}>{editingId ? "Edit Leave" : "Add Leave"}</Modal.Title>
        </Modal.Header>

        <Modal.Body className="pt-4">
          <Form>
            <Row>
              <Col md={6} className="mb-3">
                <Form.Label>Employee <span className="text-danger">*</span></Form.Label>
                <Form.Select name="employee_id" value={form.employee_id} onChange={handleFormChange}>
                  <option value="">Select employee…</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} — {emp.department}
                    </option>
                  ))}
                </Form.Select>
              </Col>

              <Col md={6} className="mb-3">
                <Form.Label>Leave Type <span className="text-danger">*</span></Form.Label>
                <Form.Select name="leave_type" value={form.leave_type} onChange={handleFormChange}>
                  <option value="">Select type…</option>
                  {leavePolicies.map((lp, idx) => (
                    <option key={idx} value={lp.type}>
                      {lp.type} {lp.isPaid ? "(Paid)" : "(Unpaid)"}
                    </option>
                  ))}
                </Form.Select>
              </Col>

              <Col md={6} className="mb-3">
                <Form.Label>Start Date <span className="text-danger">*</span></Form.Label>
                <Form.Control type="date" name="start_date" value={form.start_date} onChange={handleFormChange} />
              </Col>

              <Col md={6} className="mb-3">
                <Form.Label>End Date <span className="text-danger">*</span></Form.Label>
                <Form.Control type="date" name="end_date" value={form.end_date} onChange={handleFormChange} />
              </Col>

              <Col md={6} className="mb-3">
                <Form.Label>Total Days</Form.Label>
                <Form.Control type="text" name="total_days" value={form.total_days} readOnly style={{ background: "#f8f9fa", cursor: "not-allowed" }} />
              </Col>

              <Col md={6} className="mb-3">
                <Form.Label>Status</Form.Label>
                <Form.Select name="status" value={form.status} onChange={handleFormChange}>
                  <option value="pending">Pending</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                </Form.Select>
              </Col>

              <Col md={12} className="mb-1">
                <Form.Label>Description</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={3}
                  name="description"
                  value={form.description}
                  onChange={handleFormChange}
                  placeholder="Enter reason or notes…"
                />
              </Col>
            </Row>
          </Form>
        </Modal.Body>

        <Modal.Footer>
          <Button variant="light" style={{ borderRadius: 8 }} onClick={() => { setShowModal(false); setEditingId(null); }}>
            Cancel
          </Button>
          <Button style={{ backgroundColor: "#663399", border: "none", borderRadius: 8 }} onClick={handleSave}>
            {editingId ? "Update Leave" : "Save Leave"}
          </Button>
        </Modal.Footer>
      </Modal>
    </section>
  );
}
