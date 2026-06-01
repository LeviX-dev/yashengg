// MonthlyPayslips.jsx — Admin: Bulk Generate Monthly Payslips for Employees
// Route: /monthly-payslips
//
// Features:
//  - Month / Year selector (default = previous month)
//  - Employee multi-select checkboxes (only employees without payslip for selected month/year)
//  - Preview modal before generating
//  - Bulk generate selected employees
//  - Table shows all generated payslips for selected month
//  - PDF print helper

import { useEffect, useState, useCallback } from "react";
import Card from "react-bootstrap/Card";
import Button from "react-bootstrap/Button";
import Modal from "react-bootstrap/Modal";
import Badge from "react-bootstrap/Badge";
import Form from "react-bootstrap/Form";
import Breadcrumb from "app/components/Breadcrumb";
import api from "app/services/api";

// ─── helpers ──────────────────────────────────────────────────────────────────
const MONTHS = [
  { v: 1, l: "January" }, { v: 2, l: "February" }, { v: 3, l: "March" },
  { v: 4, l: "April" }, { v: 5, l: "May" }, { v: 6, l: "June" },
  { v: 7, l: "July" }, { v: 8, l: "August" }, { v: 9, l: "September" },
  { v: 10, l: "October" }, { v: 11, l: "November" }, { v: 12, l: "December" },
];

const fmt = (n) =>
  `₹ ${Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const prevMonth = () => {
  const d = new Date();
  d.setMonth(d.getMonth() - 1);
  return { month: d.getMonth() + 1, year: d.getFullYear() };
};

// ─── PDF print helper ─────────────────────────────────────────────────────────
const printPayslip = (slip) => {
  if (!slip) return;
  const d = slip.payslip_data || {};
  const att = d.attendance || {};
  const sal = d.salary || {};
  const MONTH_NAMES = ["", "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"];

  const html = `
<!DOCTYPE html><html><head><title>Payslip</title>
<style>
  body{font-family:Arial,sans-serif;font-size:12px;color:#333;margin:0;padding:20px}
  .header{text-align:center;border-bottom:2px solid #333;padding-bottom:10px;margin-bottom:16px}
  .header h2{margin:0 0 4px;font-size:18px}.header p{margin:0;font-size:11px}
  .info-grid{display:grid;grid-template-columns:1fr 1fr;gap:4px 20px;margin-bottom:16px}
  .info-grid div{font-size:11px} .info-grid strong{display:inline-block;width:130px}
  .section-title{background:#f0f0f0;padding:4px 8px;font-weight:bold;margin:12px 0 6px;font-size:12px}
  table{width:100%;border-collapse:collapse;margin-bottom:12px}
  th,td{border:1px solid #ddd;padding:5px 8px;font-size:11px}
  th{background:#f5f5f5;font-weight:bold} .text-right{text-align:right}
  .att-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:6px;margin-bottom:12px}
  .att-box{border:1px solid #ddd;padding:6px;text-align:center;border-radius:4px}
  .att-box .num{font-size:18px;font-weight:bold;color:#663399}
  .att-box .lbl{font-size:10px;color:#666}
  .total-row{background:#f9f9f9;font-weight:bold}
  .net-box{background:#663399;color:#fff;padding:10px;text-align:center;border-radius:6px;margin-top:10px}
  .net-box .net-lbl{font-size:11px;opacity:.85} .net-box .net-val{font-size:20px;font-weight:bold}
  @media print{body{padding:10px}}
</style></head><body>
  <div class="header">
    <h2>${d.company_name || "Company Name"}</h2>
    <p>${d.company_address || ""}</p>
    <p style="font-size:14px;font-weight:bold;margin-top:6px">
      PAY SLIP — ${MONTH_NAMES[d.salary_month || 1]} ${d.salary_year || ""}
    </p>
  </div>
  <div class="info-grid">
    <div><strong>Employee Name:</strong> ${d.employee_name || "-"}</div>
    <div><strong>Staff ID:</strong> ${d.staff_id || "-"}</div>
    <div><strong>Designation:</strong> ${d.designation_name || "-"}</div>
    <div><strong>Department:</strong> ${d.department_name || "-"}</div>
    <div><strong>PF/UAN:</strong> ${d.pf_uan_number || "-"}</div>
    <div><strong>ESIC:</strong> ${d.esic_ip_number || "-"}</div>
    <div><strong>Payslip No:</strong> ${slip.payslip_key || slip.id || "-"}</div>
    <div><strong>Generated On:</strong> ${slip.created_at ? new Date(slip.created_at).toLocaleDateString("en-IN") : "-"}</div>
  </div>
  <div class="section-title">Attendance Summary</div>
  <div class="att-grid">
    <div class="att-box"><div class="num">${att.present_days ?? "-"}</div><div class="lbl">Days Present</div></div>
    <div class="att-box"><div class="num">30</div><div class="lbl">Total Days</div></div>
  </div>
  <table>
    <thead><tr><th>Earnings</th><th class="text-right">Amount</th><th>Deductions</th><th class="text-right">Amount</th></tr></thead>
    <tbody>
      ${(() => {
        const earn = sal.earnings || [];
        const dedu = sal.deductions || [];
        const max = Math.max(earn.length, dedu.length);
        let rows = "";
        for (let i = 0; i < max; i++) {
          const e = earn[i] || {};
          const dd = dedu[i] || {};
          rows += `<tr>
            <td>${e.component || ""}</td><td class="text-right">${e.component ? fmt(e.amount) : ""}</td>
            <td>${dd.component || ""}</td><td class="text-right">${dd.component ? fmt(dd.amount) : ""}</td>
          </tr>`;
        }
        return rows;
      })()}
      <tr class="total-row">
        <td>Gross Earnings</td><td class="text-right">${fmt(sal.payable_gross)}</td>
        <td>Total Deductions</td><td class="text-right">${fmt(sal.total_deductions)}</td>
      </tr>
    </tbody>
  </table>
  <div class="net-box">
    <div class="net-lbl">Net Salary Payable</div>
    <div class="net-val">${fmt(sal.net_salary)}</div>
  </div>
  <p style="font-size:10px;color:#999;margin-top:16px;text-align:center">
    This is a computer-generated payslip. No signature required.
  </p>
</body></html>`;

  const win = window.open("", "_blank", "width=800,height=650");
  win.document.write(html);
  win.document.close();
  win.onload = () => { win.focus(); win.print(); };
};

// =============================================================================
export default function MonthlyPayslips() {
  const def = prevMonth();
  const [selMonth, setSelMonth] = useState(def.month);
  const [selYear, setSelYear] = useState(def.year);

  // employees without a payslip for the selected month
  const [unpaidEmployees, setUnpaidEmployees] = useState([]);
  const [empLoading, setEmpLoading] = useState(false);
  const [selectedEmployees, setSelectedEmployees] = useState([]); // array of IDs

  // all payslips for selected month
  const [payslips, setPayslips] = useState([]);
  const [psLoading, setPsLoading] = useState(false);

  // preview modal
  const [showModal, setShowModal] = useState(false);
  const [preview, setPreview] = useState(null);
  const [previewing, setPreviewing] = useState(false);
  const [previewEmployeeId, setPreviewEmployeeId] = useState(null);

  // bulk generate
  const [generating, setGenerating] = useState(false);
  const [genMsg, setGenMsg] = useState("");
  const [showBulkResult, setShowBulkResult] = useState(false);
  const [bulkResult, setBulkResult] = useState(null);

  // delete confirm
  const [deleteId, setDeleteId] = useState(null);

  // status toggle
  const [togglingId, setTogglingId] = useState(null);

  const years = Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - i);

  // ── fetch employees who have NO payslip for this month/year ─────────────────
  const fetchUnpaidEmployees = useCallback(async () => {
    setEmpLoading(true);
    setSelectedEmployees([]);
    try {
      const res = await api.get("/api/payslips/available-employees", {
        params: { month: selMonth, year: selYear },
      });
      setUnpaidEmployees(res.data?.data || []);
    } catch {
      setUnpaidEmployees([]);
    } finally {
      setEmpLoading(false);
    }
  }, [selMonth, selYear]);

  // ── fetch ALL payslips for this month/year ───────────────────────────────────
  const fetchMonthPayslips = useCallback(async () => {
    setPsLoading(true);
    try {
      const res = await api.get("/api/payslips/by-month", {
        params: { month: selMonth, year: selYear },
      });
      setPayslips(res.data?.data || []);
    } catch {
      setPayslips([]);
    } finally {
      setPsLoading(false);
    }
  }, [selMonth, selYear]);

  useEffect(() => {
    fetchUnpaidEmployees();
    fetchMonthPayslips();
  }, [fetchUnpaidEmployees, fetchMonthPayslips]);

  // ── toggle employee selection ────────────────────────────────────────────────
  const toggleEmployee = (empId) => {
    setSelectedEmployees((prev) =>
      prev.includes(empId) ? prev.filter((id) => id !== empId) : [...prev, empId]
    );
  };

  // ── select/deselect all ────────────────────────────────────────────────────
  const toggleSelectAll = () => {
    if (selectedEmployees.length === unpaidEmployees.length) {
      setSelectedEmployees([]);
    } else {
      setSelectedEmployees(unpaidEmployees.map((e) => e.id));
    }
  };

  // ── open preview modal for single employee ───────────────────────────────────
  const openPreview = async (employeeId) => {
    setPreviewEmployeeId(employeeId);
    setPreviewing(true);
    setGenMsg("");
    try {
      const res = await api.get("/api/payslips/preview", {
        params: { employee_id: employeeId, month: selMonth, year: selYear },
      });
      setPreview(res.data);
      setShowModal(true);
    } catch (err) {
      setGenMsg(err.response?.data?.message || "Failed to load preview.");
    } finally {
      setPreviewing(false);
    }
  };

  // ── confirm generate single ──────────────────────────────────────────────────
  const confirmGenerateSingle = async () => {
    if (!previewEmployeeId) return;
    setGenerating(true);
    setGenMsg("");
    try {
      await api.post("/api/payslips/generate", {
        employee_id: previewEmployeeId,
        month: selMonth,
        year: selYear,
      });
      setShowModal(false);
      setPreview(null);
      setPreviewEmployeeId(null);
      await fetchUnpaidEmployees();
      await fetchMonthPayslips();
    } catch (err) {
      setGenMsg(err.response?.data?.message || "Generation failed.");
    } finally {
      setGenerating(false);
    }
  };

  // ── bulk generate ────────────────────────────────────────────────────────────
  const handleBulkGenerate = async () => {
    if (selectedEmployees.length === 0) {
      setGenMsg("Please select at least one employee.");
      return;
    }
    setGenerating(true);
    setGenMsg("");
    try {
      const res = await api.post("/api/payslips/bulk-generate", {
        employee_ids: selectedEmployees,
        month: selMonth,
        year: selYear,
      });
      setBulkResult(res.data);
      setShowBulkResult(true);
      setSelectedEmployees([]);
      await fetchUnpaidEmployees();
      await fetchMonthPayslips();
    } catch (err) {
      setGenMsg(err.response?.data?.message || "Bulk generation failed.");
    } finally {
      setGenerating(false);
    }
  };

  // ── delete ────────────────────────────────────────────────────────────────────
  const confirmDelete = async () => {
    if (!deleteId) return;
    try {
      await api.delete(`/api/payslips/${deleteId}`);
      setDeleteId(null);
      await fetchUnpaidEmployees();
      await fetchMonthPayslips();
    } catch {
      alert("Delete failed.");
    }
  };

  // ── toggle status (paid/unpaid) ───────────────────────────────────────────────
  const toggleStatus = async (payslipId, currentStatus) => {
    const newStatus = currentStatus === 1 ? 0 : 1;
    setTogglingId(payslipId);
    try {
      await api.put(`/api/payslips/${payslipId}/status`, { status: newStatus });
      setPayslips((prev) =>
        prev.map((p) => (p.id === payslipId ? { ...p, status: newStatus, statusLabel: newStatus === 1 ? "Paid" : "Generated" } : p))
      );
    } catch (err) {
      alert(err.response?.data?.message || "Failed to update status");
    } finally {
      setTogglingId(null);
    }
  };

  // ── download PDF ──────────────────────────────────────────────────────────────
  const handleDownload = async (row) => {
    try {
      const res = await api.get(`/api/payslips/${row.id}`);
      printPayslip(res.data);
    } catch {
      alert("Could not load payslip details.");
    }
  };

  const MONTH_NAME = MONTHS.find((m) => m.v === selMonth)?.l || "";

  // ─── Preview Modal ────────────────────────────────────────────────────────────
  const PreviewModal = () => {
    if (!preview) return null;
    const att = preview.attendance || {};
    const sal = preview.salary || {};
    const selectedEmp = unpaidEmployees.find((e) => e.id === previewEmployeeId);

    return (
      <Modal show={showModal} onHide={() => setShowModal(false)} size="lg" centered>
        <Modal.Header closeButton style={{ background: "#663399", color: "#fff" }}>
          <Modal.Title style={{ fontSize: 16 }}>
            Payslip Preview — {selectedEmp?.name || `Employee #${previewEmployeeId}`} | {MONTH_NAME} {selYear}
          </Modal.Title>
        </Modal.Header>

        <Modal.Body style={{ padding: "20px 24px" }}>
          {preview.alreadyGenerated && (
            <div className="alert alert-warning py-2 mb-3" style={{ fontSize: 13 }}>
              ⚠️ A payslip already exists for this month (ID #{preview.existing_payslip_id}).
              Generating again is blocked.
            </div>
          )}

          {/* Attendance */}
          <h6 className="fw-bold mb-2" style={{ color: "#663399" }}>Attendance</h6>
          <div className="row g-2 mb-3">
            <div className="col-6">
              <div className="border rounded p-2 text-center" style={{ fontSize: 12 }}>
                <div style={{ fontSize: 20, fontWeight: 700, color: "#198754" }}>{att.present_days ?? 0}</div>
                <div style={{ color: "#666" }}>Days Present / 30</div>
              </div>
            </div>
          </div>

          {/* Earnings */}
          <h6 className="fw-bold mb-2" style={{ color: "#663399" }}>Earnings</h6>
          <table className="table table-sm table-bordered mb-3" style={{ fontSize: 12 }}>
            <tbody>
              {(sal.earnings || []).map((e, i) => (
                <tr key={i}>
                  <td>{e.component}</td>
                  <td className="text-end">{fmt(e.amount)}</td>
                </tr>
              ))}
              <tr className="fw-bold table-light">
                <td>Payable Gross</td>
                <td className="text-end">{fmt(sal.payable_gross)}</td>
              </tr>
            </tbody>
          </table>

          {/* Deductions */}
          <h6 className="fw-bold mb-2" style={{ color: "#663399" }}>Deductions</h6>
          <table className="table table-sm table-bordered mb-3" style={{ fontSize: 12 }}>
            <tbody>
              {(sal.deductions || []).map((d, i) => (
                <tr key={i}>
                  <td>{d.component}</td>
                  <td className="text-end">{fmt(d.amount)}</td>
                </tr>
              ))}
              <tr className="fw-bold table-light">
                <td>Total Deductions</td>
                <td className="text-end">{fmt(sal.total_deductions)}</td>
              </tr>
            </tbody>
          </table>

          {/* Net */}
          <div className="rounded p-3 text-center text-white" style={{ background: "#663399" }}>
            <div style={{ fontSize: 12, opacity: 0.85 }}>Net Salary Payable</div>
            <div style={{ fontSize: 24, fontWeight: 700 }}>{fmt(sal.net_salary)}</div>
          </div>

          {genMsg && (
            <div className="alert alert-danger mt-2 py-2 mb-0" style={{ fontSize: 12 }}>
              {genMsg}
            </div>
          )}
        </Modal.Body>

        <Modal.Footer>
          <Button variant="secondary" size="sm" onClick={() => setShowModal(false)}>
            Cancel
          </Button>
          {!preview.alreadyGenerated && (
            <Button
              size="sm"
              disabled={generating}
              onClick={confirmGenerateSingle}
              style={{ background: "#663399", border: "none", minWidth: 150 }}
            >
              {generating ? "Generating…" : "✅ Confirm & Generate"}
            </Button>
          )}
        </Modal.Footer>
      </Modal>
    );
  };

  // ─── Bulk Result Modal ───────────────────────────────────────────────────────
  const BulkResultModal = () => {
    if (!bulkResult) return null;
    return (
      <Modal show={showBulkResult} onHide={() => setShowBulkResult(false)} centered size="sm">
        <Modal.Header closeButton>
          <Modal.Title style={{ fontSize: 15 }}>Bulk Generation Result</Modal.Title>
        </Modal.Header>
        <Modal.Body style={{ fontSize: 13 }}>
          <div className="mb-2">
            <Badge bg="success" className="me-2">{bulkResult.success}</Badge>
            payslip(s) generated successfully
          </div>
          {bulkResult.failed?.length > 0 && (
            <div className="mt-3">
              <div className="text-danger mb-1">Failed ({bulkResult.failed.length}):</div>
              <ul className="list-unstyled mb-0" style={{ fontSize: 12 }}>
                {bulkResult.failed.map((f, i) => (
                  <li key={i} className="text-muted">• Employee #{f.id}: {f.reason}</li>
                ))}
              </ul>
            </div>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button size="sm" onClick={() => setShowBulkResult(false)} style={{ background: "#663399", border: "none" }}>
            OK
          </Button>
        </Modal.Footer>
      </Modal>
    );
  };

  // ─── Delete confirm modal ─────────────────────────────────────────────────────
  const DeleteModal = () => (
    <Modal show={!!deleteId} onHide={() => setDeleteId(null)} centered size="sm">
      <Modal.Header closeButton>
        <Modal.Title style={{ fontSize: 15 }}>Delete Payslip</Modal.Title>
      </Modal.Header>
      <Modal.Body style={{ fontSize: 13 }}>
        Are you sure you want to delete this payslip? This cannot be undone.
      </Modal.Body>
      <Modal.Footer>
        <Button variant="secondary" size="sm" onClick={() => setDeleteId(null)}>Cancel</Button>
        <Button variant="danger" size="sm" onClick={confirmDelete}>Delete</Button>
      </Modal.Footer>
    </Modal>
  );

  // ─── Main render ──────────────────────────────────────────────────────────────
  return (
    <section>
      <div className="d-flex align-items-center justify-content-between mb-3">
        <Breadcrumb
          routeSegments={[
            { name: "Dashboard", path: "/" },
            { name: "Monthly Payslips" },
          ]}
        />
      </div>

      {/* ── Controls card ── */}
      <Card body className="mb-3">
        <div className="d-flex flex-wrap align-items-end gap-3 mb-3">
          {/* Month */}
          <div>
            <label className="form-label mb-1" style={{ fontSize: 12, fontWeight: 600 }}>
              Month
            </label>
            <select
              className="form-select form-select-sm"
              value={selMonth}
              onChange={(e) => setSelMonth(Number(e.target.value))}
              style={{ width: 140 }}
            >
              {MONTHS.map((m) => (
                <option key={m.v} value={m.v}>{m.l}</option>
              ))}
            </select>
          </div>

          {/* Year */}
          <div>
            <label className="form-label mb-1" style={{ fontSize: 12, fontWeight: 600 }}>
              Year
            </label>
            <select
              className="form-select form-select-sm"
              value={selYear}
              onChange={(e) => setSelYear(Number(e.target.value))}
              style={{ width: 100 }}
            >
              {years.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>

          {/* Generate Selected button */}
          <Button
            size="sm"
            disabled={selectedEmployees.length === 0 || generating}
            onClick={handleBulkGenerate}
            style={{
              background: selectedEmployees.length > 0 ? "#663399" : "#adb5bd",
              border: "none",
              height: 34,
              minWidth: 170,
            }}
          >
            {generating ? "Generating…" : `📋 Generate Selected (${selectedEmployees.length})`}
          </Button>

          {genMsg && (
            <span style={{ fontSize: 12, color: "#dc3545" }}>{genMsg}</span>
          )}
        </div>

        {/* Employee selection list */}
        <div className="border rounded p-3" style={{ background: "#f8f9fa" }}>
          <div className="d-flex justify-content-between align-items-center mb-2">
            <h6 className="mb-0" style={{ fontSize: 14, fontWeight: 600, color: "#663399" }}>
              Available Employees (No payslip for {MONTH_NAME} {selYear})
              {empLoading && (
                <span
                  className="spinner-border spinner-border-sm ms-2"
                  style={{ color: "#663399", width: 12, height: 12, borderWidth: 2 }}
                />
              )}
            </h6>
            {unpaidEmployees.length > 0 && (
              <Form.Check
                type="checkbox"
                label="Select All"
                checked={selectedEmployees.length === unpaidEmployees.length && unpaidEmployees.length > 0}
                onChange={toggleSelectAll}
                style={{ fontSize: 12 }}
              />
            )}
          </div>

          {unpaidEmployees.length === 0 ? (
            <p className="text-muted mb-0" style={{ fontSize: 13 }}>
              {empLoading ? "Loading..." : "✅ All employees have payslips generated for this month."}
            </p>
          ) : (
            <div className="row g-2">
              {unpaidEmployees.map((emp) => (
                <div key={emp.id} className="col-md-4 col-lg-3">
                  <div
                    className="d-flex align-items-center gap-2 p-2 border rounded"
                    style={{ background: selectedEmployees.includes(emp.id) ? "#e8dff5" : "#fff", cursor: "pointer" }}
                    onClick={() => toggleEmployee(emp.id)}
                  >
                    <Form.Check
                      type="checkbox"
                      checked={selectedEmployees.includes(emp.id)}
                      onChange={() => {}}
                      style={{ pointerEvents: "none" }}
                    />
                    <div className="flex-grow-1" style={{ fontSize: 12 }}>
                      <div className="fw-semibold">{emp.name}</div>
                      <div className="text-muted">{emp.staff_id || `#${emp.id}`}</div>
                    </div>
                    <button
                      className="btn btn-sm"
                      style={{ background: "#ffc107", border: "none", padding: "2px 8px", fontSize: 11 }}
                      onClick={(e) => {
                        e.stopPropagation();
                        openPreview(emp.id);
                      }}
                      disabled={previewing}
                    >
                      🔍 Preview
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </Card>

      {/* ── Generated payslips table ── */}
      <Card body>
        <div className="d-flex align-items-center justify-content-between mb-2">
          <Card.Title className="mb-0" style={{ fontSize: 15 }}>
            Generated Payslips — {MONTH_NAME} {selYear}
          </Card.Title>
          <span style={{ fontSize: 12, color: "#6c757d" }}>
            {payslips.length} record{payslips.length !== 1 ? "s" : ""}
          </span>
        </div>

        {psLoading ? (
          <div className="text-center py-4">
            <div className="spinner-border spinner-border-sm" style={{ color: "#663399" }} />
            <p className="mt-2 text-muted" style={{ fontSize: 13 }}>Loading…</p>
          </div>
        ) : payslips.length === 0 ? (
          <p className="text-muted text-center py-3" style={{ fontSize: 13 }}>
            No payslips generated for {MONTH_NAME} {selYear}. Select employees above to generate.
          </p>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle" style={{ fontSize: 13 }}>
              <thead className="table-light">
                <tr>
                  <th>#</th>
                  <th>Employee</th>
                  <th>Staff ID</th>
                  <th>Month</th>
                  <th className="text-center">Present Days</th>
                  <th className="text-end">Gross</th>
                  <th className="text-end" style={{ color: "#198754" }}>Net Salary</th>
                  <th className="text-center">Status</th>
                  <th className="text-center">Actions</th>
                </tr>
              </thead>
              <tbody>
                {payslips.map((ps, idx) => (
                  <tr key={ps.id}>
                    <td className="text-muted">{idx + 1}</td>
                    <td className="fw-semibold">{ps.employee_name || `Employee #${ps.employee_id}`}</td>
                    <td style={{ color: "#663399", fontWeight: 600 }}>{ps.staff_id || "-"}</td>
                    <td>{ps.salaryMonth}</td>
                    <td className="text-center">{ps.present_days}</td>
                    <td className="text-end">
                      {`₹ ${Number(ps.gross_salary || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`}
                    </td>
                    <td className="text-end fw-bold" style={{ color: "#198754" }}>
                      {ps.netSalaryFmt}
                    </td>
                    <td className="text-center">
                      <button
                        className="btn btn-sm"
                        onClick={() => toggleStatus(ps.id, ps.status)}
                        disabled={togglingId === ps.id}
                        style={{
                          background: ps.status === 1 ? "#198754" : "#dc3545",
                          border: "none",
                          color: "white",
                          padding: "6px 12px",
                          borderRadius: "4px",
                          fontSize: "12px",
                          fontWeight: "600",
                          cursor: togglingId === ps.id ? "not-allowed" : "pointer",
                          opacity: togglingId === ps.id ? 0.6 : 1,
                        }}
                      >
                        {togglingId === ps.id ? (
                          <>
                            <span style={{ marginRight: "4px" }}>⟳</span>
                            Updating...
                          </>
                        ) : ps.status === 1 ? (
                          <>
                            <span style={{ marginRight: "4px" }}>✓</span>
                            Paid
                          </>
                        ) : (
                          <>
                            <span style={{ marginRight: "4px" }}>✕</span>
                            Unpaid
                          </>
                        )}
                      </button>
                    </td>
                    <td className="text-center">
                      <div className="d-flex gap-1 justify-content-center">
                        {/* Download PDF */}
                        <button
                          className="btn btn-sm"
                          title="Download PDF"
                          onClick={() => handleDownload(ps)}
                          style={{ background: "#ffc107", border: "none", width: 30, height: 30, padding: 0 }}
                        >
                          <i className="i-File-Download text-white" style={{ fontSize: 14 }} />
                        </button>
                        {/* Delete */}
                        <button
                          className="btn btn-sm btn-danger"
                          title="Delete"
                          onClick={() => setDeleteId(ps.id)}
                          style={{ width: 30, height: 30, padding: 0 }}
                        >
                          <i className="i-Close-Window text-white" style={{ fontSize: 14 }} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>

              {/* Totals footer */}
              {payslips.length > 0 && (
                <tfoot className="table-light fw-bold">
                  <tr>
                    <td colSpan={5} className="text-end">Totals</td>
                    <td className="text-end">
                      {fmt(payslips.reduce((s, p) => s + Number(p.gross_salary || 0), 0))}
                    </td>
                    <td className="text-end" style={{ color: "#198754" }}>
                      {fmt(payslips.reduce((s, p) => s + Number(p.net_salary || 0), 0))}
                    </td>
                    <td colSpan={2} />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        )}
      </Card>

      <PreviewModal />
      <BulkResultModal />
      <DeleteModal />
    </section>
  );
}
