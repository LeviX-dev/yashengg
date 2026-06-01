import React, { useState, useEffect } from "react";
import { Row, Col, Card, Modal, Button, Form, Table, Spinner, Badge, Nav, Tab } from "react-bootstrap";
import { RBTable } from "@pallassystems/react-bootstrap-table";
import Breadcrumb from "app/components/Breadcrumb";
import api from "app/services/api";

export default function LeavePolicyDashboard({ employee }) {
  const [activeTab, setActiveTab] = useState("balance");

  // Policy data
  const [policies, setPolicies] = useState([]);
  const [selectedPolicy, setSelectedPolicy] = useState(null);
  const [appliedPolicyId, setAppliedPolicyId] = useState(null);
  const [policyLeaveTypes, setPolicyLeaveTypes] = useState([]);

  // Leave data
  const [leaveData, setLeaveData] = useState([]);
  const [showApplyModal, setShowApplyModal] = useState(false);

  // Remaining leave data
  const [remainingLeave, setRemainingLeave] = useState([]);
  const [remainingLoading, setRemainingLoading] = useState(false);

  // Form state
  const [form, setForm] = useState({
    leaveType: "",
    startDate: "",
    endDate: "",
    totalDays: "",
    description: "",
    policyApplied: "",
  });

  // ================= FETCH =================
  const fetchPolicies = async () => {
    try {
      const res = await api.get("/api/leave-policy/list");
      setPolicies(res.data?.data || []);
    } catch (err) {
      console.error("Fetch policies error:", err);
    }
  };

  const fetchLeaves = async () => {
    try {
      if (!employee?.id) return;
      const res = await api.get("/api/leave/list", {
        params: { employee_id: employee.id },
      });
      setLeaveData(res.data?.data || []);
    } catch (err) {
      console.error("Fetch leaves error:", err);
    }
  };

  const fetchRemaining = async () => {
    try {
      if (!employee?.id) return;
      setRemainingLoading(true);
      const res = await api.get("/api/leave/remaining", {
        params: {
          employee_id: employee.id,
          policy_id: employee.policy_id || appliedPolicyId,
        },
      });
      setRemainingLeave(res.data?.success ? res.data.data || [] : []);
    } catch (err) {
      console.error("Fetch remaining error:", err);
      setRemainingLeave([]);
    } finally {
      setRemainingLoading(false);
    }
  };

  // ================= HELPERS =================
  const getUsedLeaves = (leaveType) => {
    return leaveData
      .filter((l) => l.leave_type === leaveType && l.status !== "rejected")
      .reduce((sum, l) => sum + Number(l.total_days || 0), 0);
  };

  const getAllowedDays = (type) => {
    const policy = policies.find((p) => p.id === appliedPolicyId);
    if (!policy) return 0;
    const leave = policy.leaves?.find((l) => l.type === type);
    return leave?.days || 0;
  };

  const getStatusBadge = (status) => {
    const colorMap = { approved: "success", rejected: "danger", pending: "warning" };
    return (
      <Badge bg={colorMap[status] || "secondary"} style={{ fontSize: "11px" }}>
        {status}
      </Badge>
    );
  };

  // ================= EFFECTS =================
  useEffect(() => {
    if (appliedPolicyId && policies.length) {
      const selected = policies.find((p) => p.id === appliedPolicyId);
      if (selected) {
        setPolicyLeaveTypes(selected.leaves || []);
        setForm((prev) => ({ ...prev, policyApplied: appliedPolicyId }));
      }
    }
  }, [appliedPolicyId, policies]);

  useEffect(() => {
    fetchPolicies();
    if (employee?.id) {
      fetchLeaves();
      fetchRemaining();
    }
    if (employee?.leave_policy_id) {
      setAppliedPolicyId(employee.leave_policy_id);
    }
  }, [employee]);

  useEffect(() => {
    const refresh = () => {
      fetchLeaves();
      fetchRemaining();
    };
    window.addEventListener("leaveUpdated", refresh);
    return () => window.removeEventListener("leaveUpdated", refresh);
  }, []);

  // ================= HANDLERS =================
  const handleChange = (e) => {
    const { name, value } = e.target;
    let updatedForm = { ...form, [name]: value };

    if (name === "startDate" || name === "endDate") {
      const { startDate, endDate } = updatedForm;
      if (startDate && endDate) {
        const start = new Date(startDate);
        const end = new Date(endDate);
        if (end >= start) {
          const diffDays = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
          updatedForm.totalDays = diffDays;
        } else {
          updatedForm.totalDays = "";
        }
      }
    }

    setForm(updatedForm);
  };

  const handleApplyLeave = async () => {
    try {
      if (!employee?.id) {
        alert("Employee not found ❌");
        return;
      }
      if (!form.leaveType) {
        alert("Please select leave type ❌");
        return;
      }
      if (!form.startDate || !form.endDate) {
        alert("Select dates ❌");
        return;
      }

      const allowed = getAllowedDays(form.leaveType);
      const used = getUsedLeaves(form.leaveType);
      const requested = Number(form.totalDays);
      const remaining = allowed - used;

      if (requested > remaining) {
        alert(`Not allowed ❌\nRemaining ${form.leaveType} leaves: ${remaining}`);
        return;
      }

      const payload = {
        start_date: form.startDate,
        end_date: form.endDate,
        total_days: requested,
        description: form.description || "",
        employee_id: employee.id,
        policy_id: appliedPolicyId,
        leave_type: form.leaveType,
      };

      await api.post("/api/leave/apply", payload);
      alert("Leave Applied Successfully ✅");

      setShowApplyModal(false);
      setForm({
        leaveType: "",
        startDate: "",
        endDate: "",
        totalDays: "",
        description: "",
        policyApplied: appliedPolicyId,
      });

      fetchLeaves();
      fetchRemaining();
      window.dispatchEvent(new Event("leaveUpdated"));
    } catch (err) {
      console.error("Apply leave error:", err);
      alert("Error applying leave ❌");
    }
  };

  const handleSaveLeavePolicy = async () => {
    try {
      if (!employee?.id) {
        alert("Employee not found ❌");
        return;
      }
      if (!selectedPolicy) {
        alert("Select policy first ❌");
        return;
      }

      await api.post("/api/apply-leave-policy", {
        employee_id: employee.id,
        policy_id: selectedPolicy.id,
        policy_name: selectedPolicy.title,
      });

      setAppliedPolicyId(selectedPolicy.id);
      alert("Leave Policy Saved Successfully ✅");
      fetchRemaining();
    } catch (err) {
      console.error("Save policy error:", err);
      alert("Error saving leave policy ❌");
    }
  };

  // ================= TABLE COLUMNS =================
  const leaveColumns = [
    { accessorKey: "leave_type", header: "Leave Type" },
    { accessorKey: "start_date", header: "Start Date" },
    { accessorKey: "end_date", header: "End Date" },
    { accessorKey: "total_days", header: "Days" },
    { accessorKey: "description", header: "Description" },
    {
      accessorKey: "status",
      header: "Status",
      Cell: ({ row }) => getStatusBadge(row.original.status),
    },
  ];

  return (
    <section>
      <Breadcrumb
        routeSegments={[
          { name: "Dashboard", path: "/" },
          { name: "Employees", path: "/employees" },
          { name: "Leave & Policy" },
        ]}
      />

      {/* Header */}
      <Card className="mb-3">
        <Card.Body>
          <div className="d-flex justify-content-between align-items-center">
            <div>
              <h5 className="mb-1">Leave & Policy Dashboard</h5>
              {appliedPolicyId && (
                <small className="text-muted">
                  Current Policy:{" "}
                  <span className="fw-medium" style={{ color: "#663399" }}>
                    {policies.find((p) => p.id === appliedPolicyId)?.title || "Unknown"}
                  </span>
                </small>
              )}
            </div>
            <div className="d-flex gap-2">
              <Button style={{ backgroundColor: "#663399", border: "none" }} onClick={() => setShowApplyModal(true)}>
                <i className="i-Add text-white mr-2"></i>
                Apply Leave
              </Button>
            </div>
          </div>
        </Card.Body>
      </Card>

      {/* Tabs */}
      <Tab.Container activeKey={activeTab} onSelect={(k) => setActiveTab(k)}>
        <Card>
          <Card.Header>
            <Nav variant="tabs">
              <Nav.Item>
                <Nav.Link eventKey="balance">
                  <i className="i-Money-2 mr-2"></i>
                  Leave Balance
                </Nav.Link>
              </Nav.Item>
              <Nav.Item>
                <Nav.Link eventKey="history">
                  <i className="i-Jordan mr-2"></i>
                  Leave History ({leaveData.length})
                </Nav.Link>
              </Nav.Item>
              <Nav.Item>
                <Nav.Link eventKey="policy">
                  <i className="i-Structure mr-2"></i>
                  Manage Policy
                </Nav.Link>
              </Nav.Item>
            </Nav>
          </Card.Header>
          <Card.Body>
            <Tab.Content>
              {/* Leave Balance Tab */}
              <Tab.Pane eventKey="balance">
                <h6 className="mb-3" style={{ color: "#663399", fontWeight: 600 }}>
                  Remaining Leave Balance
                </h6>

                {remainingLoading && (
                  <div className="text-center py-4">
                    <Spinner animation="border" size="sm" />
                    <span className="ms-2 text-muted">Loading balances...</span>
                  </div>
                )}

                {!remainingLoading && remainingLeave.length > 0 && (
                  <Row className="g-3">
                    {remainingLeave.map((item, i) => (
                      <Col key={i} xs={12} sm={6} md={4} lg={3}>
                        <Card
                          className="text-center h-100"
                          style={{ border: "1px solid #e0d6f5", borderRadius: "8px" }}
                        >
                          <Card.Body className="p-3">
                            <div
                              style={{
                                fontSize: "11px",
                                fontWeight: 600,
                                color: "#6f42c1",
                                marginBottom: "8px",
                                textTransform: "uppercase",
                                letterSpacing: "0.5px",
                              }}
                            >
                              {item.leave_type}
                            </div>
                            <div className="d-flex justify-content-around">
                              <div>
                                <div style={{ fontSize: "20px", fontWeight: 700, color: "#333" }}>
                                  {item.allocated_days}
                                </div>
                                <div style={{ fontSize: "10px", color: "#888" }}>Allocated</div>
                              </div>
                              <div>
                                <div style={{ fontSize: "20px", fontWeight: 700, color: "#e67e22" }}>
                                  {item.used_days}
                                </div>
                                <div style={{ fontSize: "10px", color: "#888" }}>Used</div>
                              </div>
                              <div>
                                <div
                                  style={{
                                    fontSize: "20px",
                                    fontWeight: 700,
                                    color: item.remaining_days > 0 ? "#28a745" : "#dc3545",
                                  }}
                                >
                                  {item.remaining_days}
                                </div>
                                <div style={{ fontSize: "10px", color: "#888" }}>Remaining</div>
                              </div>
                            </div>
                          </Card.Body>
                        </Card>
                      </Col>
                    ))}
                  </Row>
                )}

                {!remainingLoading && !employee?.id && (
                  <p className="text-center text-muted">Select an employee to view leave balance</p>
                )}

                {!remainingLoading && employee?.id && remainingLeave.length === 0 && (
                  <div className="text-center py-4">
                    <p className="text-muted">No remaining leave data found</p>
                    <Button
                      variant="outline-primary"
                      size="sm"
                      onClick={() => setActiveTab("policy")}
                    >
                      Assign Leave Policy
                    </Button>
                  </div>
                )}
              </Tab.Pane>

              {/* Leave History Tab */}
              <Tab.Pane eventKey="history">
                <h6 className="mb-3" style={{ color: "#663399", fontWeight: 600 }}>
                  Applied Leaves
                </h6>
                {leaveData.length > 0 ? (
                  <div className="table-responsive">
                    <RBTable
                      data={leaveData}
                      columns={leaveColumns}
                      varient="primary"
                      footer={{ enablePagination: true, pageSize: 5 }}
                    />
                  </div>
                ) : (
                  <div className="text-center py-4">
                    <p className="text-muted">No leaves applied yet</p>
                    <Button
                      style={{ backgroundColor: "#663399", border: "none" }}
                      size="sm"
                      onClick={() => setShowApplyModal(true)}
                    >
                      Apply for Leave
                    </Button>
                  </div>
                )}
              </Tab.Pane>

              {/* Policy Management Tab */}
              <Tab.Pane eventKey="policy">
                <Row>
                  <Col md={4}>
                    <Card className="h-100">
                      <Card.Header className="bg-light">
                        <h6 className="mb-0">Available Policies</h6>
                      </Card.Header>
                      <Card.Body style={{ maxHeight: "400px", overflowY: "auto" }}>
                        {policies.map((item) => {
                          const isApplied = appliedPolicyId === item.id;
                          return (
                            <div
                              key={item.id}
                              onClick={() => setSelectedPolicy(item)}
                              className="p-3 mb-2 border rounded cursor-pointer"
                              style={{
                                cursor: "pointer",
                                background: isApplied ? "#6f42c1" : selectedPolicy?.id === item.id ? "#d6c4f0" : "#fff",
                                color: isApplied ? "#fff" : "#000",
                                transition: "all 0.2s",
                              }}
                            >
                              <div className="d-flex justify-content-between align-items-start">
                                <div>
                                  <div className="fw-medium">{item.title}</div>
                                  <small style={{ opacity: isApplied ? 0.9 : 0.7 }}>
                                    {item.leaves?.length || 0} leave types
                                  </small>
                                </div>
                                {isApplied && (
                                  <Badge bg="light" text="dark" style={{ fontSize: "10px" }}>
                                    ✅ Applied
                                  </Badge>
                                )}
                              </div>
                            </div>
                          );
                        })}
                        {policies.length === 0 && (
                          <p className="text-muted text-center">No policies available</p>
                        )}
                      </Card.Body>
                    </Card>
                  </Col>

                  <Col md={8}>
                    <Card className="h-100">
                      <Card.Header className="bg-light">
                        <h6 className="mb-0">Policy Details</h6>
                      </Card.Header>
                      <Card.Body>
                        {!selectedPolicy ? (
                          <div className="text-center py-5 text-muted">
                            <i className="i-Structure" style={{ fontSize: "48px", opacity: 0.3 }}></i>
                            <p className="mt-3">Select a policy to view details</p>
                          </div>
                        ) : (
                          <>
                            <div className="mb-3">
                              <h5 style={{ color: "#663399" }}>{selectedPolicy.title}</h5>
                              <p className="text-muted">{selectedPolicy.description || "No description"}</p>
                            </div>

                            <h6 className="text-muted mb-2">Leave Components</h6>
                            <Table bordered size="sm">
                              <thead style={{ backgroundColor: "#e9ecef" }}>
                                <tr>
                                  <th>Type</th>
                                  <th>Days</th>
                                  <th>Payment</th>
                                </tr>
                              </thead>
                              <tbody>
                                {selectedPolicy?.leaves?.length > 0 ? (
                                  selectedPolicy.leaves.map((l, i) => (
                                    <tr key={i}>
                                      <td>{l.type}</td>
                                      <td>{l.days} days</td>
                                      <td>
                                        <Badge bg={l.isPaid ? "success" : "danger"}>
                                          {l.isPaid ? "Paid" : "Unpaid"}
                                        </Badge>
                                      </td>
                                    </tr>
                                  ))
                                ) : (
                                  <tr>
                                    <td colSpan="3" className="text-center text-muted">
                                      No Leaves Defined
                                    </td>
                                  </tr>
                                )}
                              </tbody>
                            </Table>

                            {selectedPolicy.leaves?.length > 0 && (
                              <div className="mt-3 p-3 bg-light rounded">
                                <div className="d-flex justify-content-between">
                                  <span className="text-muted">Total Paid Days:</span>
                                  <span className="fw-bold text-success">
                                    {selectedPolicy.leaves
                                      .filter((l) => l.isPaid)
                                      .reduce((sum, l) => sum + Number(l.days || 0), 0)}{" "}
                                    days
                                  </span>
                                </div>
                                <div className="d-flex justify-content-between mt-1">
                                  <span className="text-muted">Total Unpaid Days:</span>
                                  <span className="fw-bold text-danger">
                                    {selectedPolicy.leaves
                                      .filter((l) => !l.isPaid)
                                      .reduce((sum, l) => sum + Number(l.days || 0), 0)}{" "}
                                    days
                                  </span>
                                </div>
                              </div>
                            )}

                            <div className="d-flex justify-content-end mt-3">
                              <Button
                                style={{ backgroundColor: "#28a745", borderColor: "#28a745" }}
                                disabled={appliedPolicyId === selectedPolicy?.id}
                                onClick={handleSaveLeavePolicy}
                              >
                                {appliedPolicyId === selectedPolicy?.id
                                  ? "Already Applied"
                                  : "Apply This Policy"}
                              </Button>
                            </div>
                          </>
                        )}
                      </Card.Body>
                    </Card>
                  </Col>
                </Row>
              </Tab.Pane>
            </Tab.Content>
          </Card.Body>
        </Card>
      </Tab.Container>

      {/* Apply Leave Modal */}
      <Modal show={showApplyModal} onHide={() => setShowApplyModal(false)} size="lg" centered>
        <Modal.Header closeButton style={{ backgroundColor: "#663399", color: "white" }}>
          <Modal.Title style={{ fontWeight: 600 }}>Apply Leave</Modal.Title>
        </Modal.Header>

        <Modal.Body style={{ padding: "25px 30px" }}>
          <Form>
            <Row className="mb-3">
              <Col md={12}>
                <Form.Group>
                  <Form.Label style={{ fontWeight: 500 }}>Leave Type *</Form.Label>
                  <Form.Select
                    name="leaveType"
                    value={form.leaveType}
                    onChange={handleChange}
                    disabled={!appliedPolicyId}
                    style={{ height: "45px" }}
                  >
                    <option value="">
                      {!appliedPolicyId ? "Please apply a policy first" : "Select Leave Type"}
                    </option>
                    {policyLeaveTypes.map((l, i) => {
                      const allowed = l.days || 0;
                      const used = getUsedLeaves(l.type);
                      const remaining = allowed - used;
                      return (
                        <option key={i} value={l.type}>
                          {l.type} ({remaining} remaining / {allowed} total) {l.isPaid ? "- Paid" : "- Unpaid"}
                        </option>
                      );
                    })}
                  </Form.Select>
                  {!appliedPolicyId && (
                    <Form.Text className="text-muted">
                      Go to "Manage Policy" tab to select and apply a leave policy.
                    </Form.Text>
                  )}
                </Form.Group>
              </Col>
            </Row>

            <Row className="mb-3">
              <Col md={6}>
                <Form.Group>
                  <Form.Label style={{ fontWeight: 500 }}>Start Date *</Form.Label>
                  <Form.Control
                    type="date"
                    name="startDate"
                    value={form.startDate}
                    onChange={handleChange}
                    style={{ height: "45px" }}
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group>
                  <Form.Label style={{ fontWeight: 500 }}>End Date *</Form.Label>
                  <Form.Control
                    type="date"
                    name="endDate"
                    value={form.endDate}
                    onChange={handleChange}
                    style={{ height: "45px" }}
                  />
                </Form.Group>
              </Col>
            </Row>

            <Row>
              <Col md={6}>
                <Form.Group>
                  <Form.Label style={{ fontWeight: 500 }}>Total Days</Form.Label>
                  <Form.Control
                    value={form.totalDays}
                    readOnly
                    style={{ height: "45px", backgroundColor: "#f5f5f5" }}
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group>
                  <Form.Label style={{ fontWeight: 500 }}>Description</Form.Label>
                  <Form.Control
                    as="textarea"
                    rows={2}
                    name="description"
                    placeholder="Enter reason for leave..."
                    value={form.description}
                    onChange={handleChange}
                    style={{ resize: "none" }}
                  />
                </Form.Group>
              </Col>
            </Row>
          </Form>
        </Modal.Body>

        <Modal.Footer style={{ borderTop: "1px solid #eee" }}>
          <Button variant="light" onClick={() => setShowApplyModal(false)}>
            Cancel
          </Button>
          <Button
            style={{ backgroundColor: "#6f42c1", borderColor: "#6f42c1", padding: "6px 18px", fontWeight: 500 }}
            onClick={handleApplyLeave}
            disabled={!appliedPolicyId}
          >
            Apply
          </Button>
        </Modal.Footer>
      </Modal>
    </section>
  );
}
