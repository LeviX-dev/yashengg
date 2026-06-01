import React, { useState, useEffect } from "react";
import { Row, Col, Card, Modal, Button, Form, Table, Badge, Tabs, Tab } from "react-bootstrap";
import Breadcrumb from "app/components/Breadcrumb";
import api from "app/services/api";

export default function LeaveCalendar() {
  // ── Holidays State ─────────────────────────────────────────────────────────
  const [holidays, setHolidays] = useState([]);
  const [showHolidayModal, setShowHolidayModal] = useState(false);
  const [holidayForm, setHolidayForm] = useState({
    title: "",
    date: "",
    description: "",
    isRecurring: false,
  });
  const [editingHoliday, setEditingHoliday] = useState(null);

  // ── Leave Requests State ───────────────────────────────────────────────────
  const [leaveRequests, setLeaveRequests] = useState([]);
  const [loadingLeaves, setLoadingLeaves] = useState(false);

  // ── Calendar View State ────────────────────────────────────────────────────
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [calendarData, setCalendarData] = useState([]);

  // ================= FETCH DATA =================
  const fetchHolidays = async () => {
    try {
      const res = await api.get("/api/holidays/list");
      setHolidays(res.data?.data || []);
    } catch (err) {
      console.error("Fetch holidays error:", err);
    }
  };

  const fetchLeaveRequests = async () => {
    try {
      setLoadingLeaves(true);
      const res = await api.get("/api/leave/all");
      setLeaveRequests(res.data?.data || []);
    } catch (err) {
      console.error("Fetch leaves error:", err);
    } finally {
      setLoadingLeaves(false);
    }
  };

  const fetchCalendarData = async () => {
    try {
      const year = currentMonth.getFullYear();
      const month = currentMonth.getMonth() + 1;
      const res = await api.get(`/api/calendar/${year}/${month}`);
      setCalendarData(res.data?.data || []);
    } catch (err) {
      console.error("Fetch calendar error:", err);
    }
  };

  useEffect(() => {
    fetchHolidays();
    fetchLeaveRequests();
  }, []);

  useEffect(() => {
    fetchCalendarData();
  }, [currentMonth]);

  // ================= HOLIDAY HANDLERS =================
  const handleHolidaySave = async () => {
    try {
      if (!holidayForm.title || !holidayForm.date) {
        alert("Title and date are required");
        return;
      }

      const payload = {
        title: holidayForm.title,
        date: holidayForm.date,
        description: holidayForm.description,
        is_recurring: holidayForm.isRecurring ? 1 : 0,
      };

      if (editingHoliday) {
        await api.put(`/api/holidays/update/${editingHoliday.id}`, payload);
        alert("Holiday updated successfully");
      } else {
        await api.post("/api/holidays/create", payload);
        alert("Holiday added successfully");
      }

      setShowHolidayModal(false);
      setHolidayForm({ title: "", date: "", description: "", isRecurring: false });
      setEditingHoliday(null);
      fetchHolidays();
    } catch (err) {
      console.error("Save holiday error:", err);
      alert("Error saving holiday");
    }
  };

  const handleHolidayEdit = (holiday) => {
    setEditingHoliday(holiday);
    setHolidayForm({
      title: holiday.title,
      date: holiday.date,
      description: holiday.description || "",
      isRecurring: holiday.is_recurring === 1,
    });
    setShowHolidayModal(true);
  };

  const handleHolidayDelete = async (id) => {
    if (!window.confirm("Delete this holiday?")) return;
    try {
      await api.delete(`/api/holidays/delete/${id}`);
      alert("Holiday deleted");
      fetchHolidays();
    } catch (err) {
      console.error(err);
      alert("Error deleting holiday");
    }
  };

  // ================= LEAVE HANDLERS =================
  const handleLeaveAction = async (leaveId, action) => {
    try {
      await api.post(`/api/leave/${leaveId}/${action}`);
      alert(`Leave ${action}ed successfully`);
      fetchLeaveRequests();
    } catch (err) {
      console.error(err);
      alert(`Error ${action}ing leave`);
    }
  };

  const getStatusBadge = (status) => {
    const colors = { approved: "success", rejected: "danger", pending: "warning" };
    return <Badge bg={colors[status] || "secondary"}>{status}</Badge>;
  };

  // ================= CALENDAR HELPERS =================
  const getDaysInMonth = (date) => {
    return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  };

  const getFirstDayOfMonth = (date) => {
    return new Date(date.getFullYear(), date.getMonth(), 1).getDay();
  };

  const formatDate = (date) => {
    return date.toISOString().split("T")[0];
  };

  const getDayData = (day) => {
    const dateStr = formatDate(new Date(currentMonth.getFullYear(), currentMonth.getMonth(), day));
    const holiday = holidays.find((h) => h.date === dateStr);
    const leaves = leaveRequests.filter((l) => l.start_date <= dateStr && l.end_date >= dateStr);
    return { holiday, leaves };
  };

  // ================= RENDER =================
  return (
    <section>
      <Breadcrumb
        routeSegments={[
          { name: "Dashboard", path: "/" },
          { name: "Leave & Holiday Management" },
        ]}
      />

      <Tabs defaultActiveKey="calendar" className="mb-3">
        {/* ════════════════════════════════════════════════════════════════════════
            CALENDAR TAB
        ════════════════════════════════════════════════════════════════════════ */}
        <Tab eventKey="calendar" title="Calendar View">
          <Card className="p-3">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h5 className="mb-0">
                {currentMonth.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
              </h5>
              <div className="d-flex gap-2">
                <Button
                  variant="outline-secondary"
                  onClick={() => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1))}
                >
                  Previous
                </Button>
                <Button
                  variant="outline-primary"
                  onClick={() => setCurrentMonth(new Date())}
                >
                  Today
                </Button>
                <Button
                  variant="outline-secondary"
                  onClick={() => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1))}
                >
                  Next
                </Button>
              </div>
            </div>

            {/* Calendar Grid */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: "1px", background: "#ddd" }}>
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
                <div key={day} style={{ background: "#f8f9fa", padding: "10px", textAlign: "center", fontWeight: "bold" }}>
                  {day}
                </div>
              ))}

              {Array.from({ length: getFirstDayOfMonth(currentMonth) }).map((_, i) => (
                <div key={`empty-${i}`} style={{ background: "#fff", minHeight: "100px" }} />
              ))}

              {Array.from({ length: getDaysInMonth(currentMonth) }).map((_, i) => {
                const day = i + 1;
                const { holiday, leaves } = getDayData(day);
                const isWeekend = [0, 6].includes(new Date(currentMonth.getFullYear(), currentMonth.getMonth(), day).getDay());

                return (
                  <div
                    key={day}
                    style={{
                      background: holiday ? "#ffe6e6" : isWeekend ? "#f8f9fa" : "#fff",
                      minHeight: "100px",
                      padding: "8px",
                      border: "1px solid #eee",
                    }}
                  >
                    <div className="d-flex justify-content-between align-items-start">
                      <span style={{ fontWeight: 500, color: isWeekend ? "#999" : "#333" }}>{day}</span>
                      {holiday && (
                        <Badge bg="danger" style={{ fontSize: "10px" }}>H</Badge>
                      )}
                    </div>
                    {holiday && (
                      <div style={{ fontSize: "11px", color: "#dc3545", marginTop: "4px" }}>
                        {holiday.title}
                      </div>
                    )}
                    {leaves.length > 0 && (
                      <div style={{ marginTop: "4px" }}>
                        {leaves.slice(0, 2).map((leave, idx) => (
                          <div
                            key={idx}
                            style={{
                              fontSize: "10px",
                              background: leave.status === "approved" ? "#d4edda" : "#fff3cd",
                              padding: "2px 4px",
                              borderRadius: "3px",
                              marginBottom: "2px",
                            }}
                          >
                            {leave.employee_name} - {leave.leave_type}
                          </div>
                        ))}
                        {leaves.length > 2 && (
                          <div style={{ fontSize: "10px", color: "#666" }}>+{leaves.length - 2} more</div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-3 d-flex gap-3">
              <div className="d-flex align-items-center gap-2">
                <div style={{ width: "20px", height: "20px", background: "#ffe6e6", border: "1px solid #ddd" }} />
                <span style={{ fontSize: "12px" }}>Holiday</span>
              </div>
              <div className="d-flex align-items-center gap-2">
                <div style={{ width: "20px", height: "20px", background: "#d4edda", border: "1px solid #ddd" }} />
                <span style={{ fontSize: "12px" }}>Approved Leave</span>
              </div>
              <div className="d-flex align-items-center gap-2">
                <div style={{ width: "20px", height: "20px", background: "#fff3cd", border: "1px solid #ddd" }} />
                <span style={{ fontSize: "12px" }}>Pending Leave</span>
              </div>
            </div>
          </Card>
        </Tab>

        {/* ════════════════════════════════════════════════════════════════════════
            HOLIDAYS TAB
        ════════════════════════════════════════════════════════════════════════ */}
        <Tab eventKey="holidays" title="Manage Holidays">
          <Card className="p-3">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h5 className="mb-0">Holidays</h5>
              <Button
                style={{ backgroundColor: "#663399", border: "none" }}
                onClick={() => {
                  setEditingHoliday(null);
                  setHolidayForm({ title: "", date: "", description: "", isRecurring: false });
                  setShowHolidayModal(true);
                }}
              >
                Add Holiday
              </Button>
            </div>

            <Table bordered size="sm">
              <thead style={{ backgroundColor: "#cfc7d9" }}>
                <tr>
                  <th>Date</th>
                  <th>Title</th>
                  <th>Description</th>
                  <th>Recurring</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {holidays.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="text-center">No holidays defined</td>
                  </tr>
                ) : (
                  holidays.map((h) => (
                    <tr key={h.id}>
                      <td>{h.date}</td>
                      <td>{h.title}</td>
                      <td>{h.description || "-"}</td>
                      <td>{h.is_recurring ? "Yes" : "No"}</td>
                      <td>
                        <div className="d-flex gap-2">
                          <Button
                            size="sm"
                            style={{ backgroundColor: "#663399", border: "none" }}
                            onClick={() => handleHolidayEdit(h)}
                          >
                            Edit
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() => handleHolidayDelete(h.id)}
                          >
                            Delete
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </Table>
          </Card>
        </Tab>

        {/* ════════════════════════════════════════════════════════════════════════
            LEAVE REQUESTS TAB
        ════════════════════════════════════════════════════════════════════════ */}
        <Tab eventKey="leaves" title="Manage Leaves">
          <Card className="p-3">
            <h5 className="mb-3">Leave Requests</h5>

            {loadingLeaves ? (
              <div className="text-center py-4">
                <div className="spinner-border" role="status">
                  <span className="visually-hidden">Loading...</span>
                </div>
              </div>
            ) : (
              <Table bordered size="sm">
                <thead style={{ backgroundColor: "#cfc7d9" }}>
                  <tr>
                    <th>Employee</th>
                    <th>Leave Type</th>
                    <th>Start Date</th>
                    <th>End Date</th>
                    <th>Days</th>
                    <th>Description</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {leaveRequests.length === 0 ? (
                    <tr>
                      <td colSpan="8" className="text-center">No leave requests</td>
                    </tr>
                  ) : (
                    leaveRequests.map((leave) => (
                      <tr key={leave.id}>
                        <td>{leave.employee_name}</td>
                        <td>{leave.leave_type}</td>
                        <td>{leave.start_date}</td>
                        <td>{leave.end_date}</td>
                        <td>{leave.total_days}</td>
                        <td>{leave.description || "-"}</td>
                        <td>{getStatusBadge(leave.status)}</td>
                        <td>
                          {leave.status === "pending" ? (
                            <div className="d-flex gap-2">
                              <Button
                                size="sm"
                                variant="success"
                                onClick={() => handleLeaveAction(leave.id, "approve")}
                              >
                                Approve
                              </Button>
                              <Button
                                size="sm"
                                variant="danger"
                                onClick={() => handleLeaveAction(leave.id, "reject")}
                              >
                                Reject
                              </Button>
                            </div>
                          ) : (
                            <span className="text-muted" style={{ fontSize: "12px" }}>
                              {leave.status === "approved" ? "Approved" : "Rejected"}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </Table>
            )}
          </Card>
        </Tab>
      </Tabs>

      {/* ════════════════════════════════════════════════════════════════════════
          HOLIDAY MODAL
      ════════════════════════════════════════════════════════════════════════ */}
      <Modal show={showHolidayModal} onHide={() => setShowHolidayModal(false)} centered>
        <Modal.Header closeButton>
          <Modal.Title>{editingHoliday ? "Edit Holiday" : "Add Holiday"}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form.Group className="mb-3">
            <Form.Label>Title *</Form.Label>
            <Form.Control
              value={holidayForm.title}
              onChange={(e) => setHolidayForm({ ...holidayForm, title: e.target.value })}
              placeholder="e.g., Diwali, Christmas"
            />
          </Form.Group>
          <Form.Group className="mb-3">
            <Form.Label>Date *</Form.Label>
            <Form.Control
              type="date"
              value={holidayForm.date}
              onChange={(e) => setHolidayForm({ ...holidayForm, date: e.target.value })}
            />
          </Form.Group>
          <Form.Group className="mb-3">
            <Form.Label>Description</Form.Label>
            <Form.Control
              as="textarea"
              rows={2}
              value={holidayForm.description}
              onChange={(e) => setHolidayForm({ ...holidayForm, description: e.target.value })}
              placeholder="Optional description"
            />
          </Form.Group>
          <Form.Group className="mb-3">
            <Form.Check
              type="switch"
              id="recurring-switch"
              label="Recurring Annual Holiday"
              checked={holidayForm.isRecurring}
              onChange={(e) => setHolidayForm({ ...holidayForm, isRecurring: e.target.checked })}
            />
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="light" onClick={() => setShowHolidayModal(false)}>
            Cancel
          </Button>
          <Button
            style={{ backgroundColor: "#663399", border: "none" }}
            onClick={handleHolidaySave}
          >
            {editingHoliday ? "Update" : "Save"}
          </Button>
        </Modal.Footer>
      </Modal>
    </section>
  );
}
