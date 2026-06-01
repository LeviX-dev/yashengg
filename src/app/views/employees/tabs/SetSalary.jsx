import React, { useEffect, useMemo, useState } from "react";
import { Row, Col, Card, Button, Form, Badge, Table, Alert, Spinner } from "react-bootstrap";
import Breadcrumb from "app/components/Breadcrumb";
import api from "app/services/api";

const currency = new Intl.NumberFormat("en-IN", {
  maximumFractionDigits: 2,
  minimumFractionDigits: 2,
});

const parseAmount = (value) => Number(value || 0);

const formatAmount = (value) => `₹ ${currency.format(Number(value || 0))}`;

const matchesBasic = (component = "") => /basic/i.test(component);

const calculateComponentAmount = (component, baseAmount, basicAmount) => {
  const value = parseAmount(component.value);
  const base = component.based_on === "Basic" ? basicAmount : baseAmount;

  if (component.type === "amount") {
    return value;
  }

  return (base * value) / 100;
};

const SectionCard = ({ title, tone = "#663399", rows = [], loading = false }) => (
  <Card className="h-100 shadow-sm" style={{ borderRadius: 12, border: "1px solid #ece7f6" }}>
    <Card.Body>
      <div className="d-flex align-items-center justify-content-between mb-3">
        <div>
          <div style={{ fontSize: 12, fontWeight: 700, color: tone, textTransform: "uppercase", letterSpacing: ".08em" }}>
            {title}
          </div>
          <div style={{ fontSize: 12, color: "#6b7280" }}>
            {rows.length} component{rows.length === 1 ? "" : "s"}
          </div>
        </div>
        <Badge bg="light" text="dark" style={{ border: `1px solid ${tone}22`, color: tone }}>
          Live
        </Badge>
      </div>

      {loading ? (
        <div className="py-4 text-center text-muted">
          <Spinner animation="border" size="sm" className="me-2" />
          Loading components...
        </div>
      ) : rows.length === 0 ? (
        <div className="py-4 text-center text-muted" style={{ fontSize: 13 }}>
          No components found for this policy.
        </div>
      ) : (
        <Table responsive bordered size="sm" className="mb-0 align-middle" style={{ fontSize: 13 }}>
          <thead style={{ background: "#faf8ff" }}>
            <tr>
              <th>Component</th>
              <th style={{ width: 120 }}>Type</th>
              <th style={{ width: 120 }}>Base</th>
              <th style={{ width: 120 }} className="text-end">Value</th>
              <th style={{ width: 140 }} className="text-end">Amount</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={`${row.component}-${index}`}>
                <td style={{ fontWeight: 600 }}>{row.component || "Unnamed"}</td>
                <td>
                  {row.type === "percentage" ? (
                    <Badge bg="info" style={{ fontSize: 11 }}>Percentage</Badge>
                  ) : (
                    <Badge bg="secondary" style={{ fontSize: 11 }}>Amount</Badge>
                  )}
                </td>
                <td>{row.baseLabel}</td>
                <td className="text-end">{row.type === "percentage" ? `${parseAmount(row.value)}%` : formatAmount(row.value)}</td>
                <td className="text-end" style={{ fontWeight: 700 }}>{formatAmount(row.amount)}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </Card.Body>
  </Card>
);

export default function SetSalary({ employee, onSalarySaved }) {
  const [salaryPolicies, setSalaryPolicies] = useState([]);
  const [selectedPolicyId, setSelectedPolicyId] = useState("");
  const [policyComponents, setPolicyComponents] = useState({
    earnings: [],
    deductions: [],
    contributions: [],
  });
  const [ctc, setCtc] = useState("");
  const [loadingPolicies, setLoadingPolicies] = useState(false);
  const [loadingPolicyDetails, setLoadingPolicyDetails] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });

  const isHourlyEmployee = employee?.attendance_type === "Hourly";

  useEffect(() => {
    let active = true;

    const fetchAssignedSalary = async () => {
      if (!employee?.id) {
        setCtc("");
        setSelectedPolicyId("");
        return;
      }

      try {
        const res = await api.get(`/api/employees/${employee.id}/salary`);
        if (!active) return;

        if (res.data?.success && res.data?.has_salary && res.data?.data) {
          setSelectedPolicyId(String(res.data.data.policy_id || ""));
          setCtc(res.data.data.monthly_gross ? String(res.data.data.monthly_gross) : "");
        } else {
          setSelectedPolicyId("");
          setCtc("");
        }
      } catch (err) {
        console.error("Failed to load assigned salary:", err);
        if (active) {
          setSelectedPolicyId("");
          setCtc("");
        }
      }
    };

    fetchAssignedSalary();

    return () => {
      active = false;
    };
  }, [employee]);

  useEffect(() => {
    let active = true;

    const fetchPolicies = async () => {
      setLoadingPolicies(true);
      try {
        const res = await api.get("/api/salary-policies");
        if (!active) return;

        const list = Array.isArray(res.data?.data) ? res.data.data : [];
        setSalaryPolicies(list);
      } catch (err) {
        console.error("Failed to fetch salary policies:", err);
        if (active) {
          setMessage({ type: "danger", text: "Unable to load salary policies." });
        }
      } finally {
        if (active) setLoadingPolicies(false);
      }
    };

    fetchPolicies();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    const fetchPolicyComponents = async () => {
      if (!selectedPolicyId) {
        setPolicyComponents({ earnings: [], deductions: [], contributions: [] });
        return;
      }

      setLoadingPolicyDetails(true);
      setMessage({ type: "", text: "" });

      try {
        const [earnRes, dedRes, conRes] = await Promise.all([
          api.get(`/api/salary-policies/${selectedPolicyId}/earnings`),
          api.get(`/api/salary-policies/${selectedPolicyId}/deductions`),
          api.get(`/api/salary-policies/${selectedPolicyId}/contributions`),
        ]);

        if (!active) return;

        setPolicyComponents({
          earnings: Array.isArray(earnRes.data?.data) ? earnRes.data.data : [],
          deductions: Array.isArray(dedRes.data?.data) ? dedRes.data.data : [],
          contributions: Array.isArray(conRes.data?.data) ? conRes.data.data : [],
        });
      } catch (err) {
        console.error("Failed to fetch salary policy details:", err);
        if (active) {
          setMessage({ type: "danger", text: "Unable to load policy components." });
          setPolicyComponents({ earnings: [], deductions: [], contributions: [] });
        }
      } finally {
        if (active) setLoadingPolicyDetails(false);
      }
    };

    fetchPolicyComponents();

    return () => {
      active = false;
    };
  }, [selectedPolicyId]);

  const selectedPolicy = useMemo(
    () => salaryPolicies.find((policy) => String(policy.id) === String(selectedPolicyId)),
    [salaryPolicies, selectedPolicyId],
  );

  const baseAmount = parseAmount(ctc);

  const earnings = useMemo(() => {
    return policyComponents.earnings.map((component) => ({
      ...component,
      amount: calculateComponentAmount(component, baseAmount, baseAmount),
      baseLabel: "CTC",
    }));
  }, [policyComponents.earnings, baseAmount]);

  const basicAmount = useMemo(() => {
    const basicRow = earnings.find((row) => matchesBasic(row.component));
    return basicRow ? basicRow.amount : baseAmount;
  }, [earnings, baseAmount]);

  const deductions = useMemo(() => {
    return policyComponents.deductions.map((component) => ({
      ...component,
      amount: calculateComponentAmount(component, baseAmount, basicAmount),
      baseLabel: component.type === "percentage" ? "CTC" : "Fixed",
    }));
  }, [policyComponents.deductions, baseAmount, basicAmount]);

  const contributions = useMemo(() => {
    return policyComponents.contributions.map((component) => ({
      ...component,
      amount: calculateComponentAmount(component, baseAmount, basicAmount),
      baseLabel: component.based_on || "CTC",
    }));
  }, [policyComponents.contributions, baseAmount, basicAmount]);

  const earningsTotal = useMemo(
    () => earnings.reduce((sum, row) => sum + parseAmount(row.amount), 0),
    [earnings],
  );

  const deductionsTotal = useMemo(
    () => deductions.reduce((sum, row) => sum + parseAmount(row.amount), 0),
    [deductions],
  );

  const contributionsTotal = useMemo(
    () => contributions.reduce((sum, row) => sum + parseAmount(row.amount), 0),
    [contributions],
  );

  const estimatedNetPay = Math.max(0, earningsTotal - deductionsTotal);

  const handleApplySalary = async () => {
    if (!employee?.id) {
      setMessage({ type: "danger", text: "Employee not found." });
      return;
    }

    if (!selectedPolicyId) {
      setMessage({ type: "danger", text: "Select a salary policy first." });
      return;
    }

    if (!baseAmount || baseAmount <= 0) {
      setMessage({ type: "danger", text: "Enter a valid monthly CTC." });
      return;
    }

    setSaving(true);
    setMessage({ type: "", text: "" });

    const payload = {
      salary_policy_id: Number(selectedPolicyId),
      monthly_gross: baseAmount,
      gross_salary: baseAmount,
      total_gross: baseAmount,
      basic_salary: baseAmount,
    };

    try {
      const res = await api.put(`/api/employees/${employee.id}/salary`, payload);

      if (res.data?.success) {
        setSelectedPolicyId(String(selectedPolicyId));
        setCtc(String(baseAmount));
      }

      if (typeof onSalarySaved === "function") {
        onSalarySaved({
          salary_policy_id: Number(selectedPolicyId),
          gross_salary: baseAmount,
          total_gross: baseAmount,
          basic_salary: baseAmount,
        });
      }

      setMessage({ type: "success", text: "Monthly salary applied successfully." });
    } catch (err) {
      console.error("Apply salary error:", err);
      setMessage({
        type: "danger",
        text: err.response?.data?.message || "Failed to apply monthly salary.",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section>
      <Breadcrumb
        routeSegments={[
          { name: "Dashboard", path: "/" },
          { name: "Employees", path: "/employees" },
          { name: "Set Salary" },
        ]}
      />

      {isHourlyEmployee && (
        <Alert variant="info" className="mb-3">
          This employee is marked as hourly. Monthly salary policy assignment is disabled here.
        </Alert>
      )}

      {message.text && (
        <Alert variant={message.type || "info"} className="mb-3">
          {message.text}
        </Alert>
      )}

      <Card className="shadow-sm mb-3" style={{ borderRadius: 14, border: "1px solid #ece7f6" }}>
        <Card.Body>
          <Row className="g-4 align-items-start">
            <Col lg={4}>
              <div style={{ fontSize: 12, fontWeight: 700, color: "#663399", textTransform: "uppercase", letterSpacing: ".08em" }}>
                Monthly Salary Setup
              </div>
              <h5 className="mt-2 mb-1" style={{ fontWeight: 700 }}>
                {employee ? `${employee.first_name || ""} ${employee.last_name || ""}`.trim() : "Employee"}
              </h5>
              <div className="text-muted" style={{ fontSize: 13 }}>
                {employee?.staff_id ? `Staff ID: ${employee.staff_id}` : "No staff ID available"}
              </div>

              <div className="mt-4 p-3 rounded-3" style={{ background: "linear-gradient(180deg, #f9f6ff 0%, #ffffff 100%)", border: "1px solid #ece7f6" }}>
                <Form.Group className="mb-3">
                  <Form.Label className="fw-semibold" style={{ fontSize: 13 }}>Salary Policy</Form.Label>
                  <Form.Select
                    value={selectedPolicyId}
                    onChange={(e) => setSelectedPolicyId(e.target.value)}
                    disabled={loadingPolicies}
                  >
                    <option value="">Select salary policy...</option>
                    {salaryPolicies.map((policy) => (
                      <option key={policy.id} value={policy.id}>
                        {policy.title}
                      </option>
                    ))}
                  </Form.Select>
                </Form.Group>

                <Form.Group className="mb-3">
                  <Form.Label className="fw-semibold" style={{ fontSize: 13 }}>CTC / Monthly Gross</Form.Label>
                  <Form.Control
                    type="number"
                    min="0"
                    value={ctc}
                    onChange={(e) => setCtc(e.target.value)}
                    placeholder="Enter monthly gross"
                  />
                </Form.Group>

                <div className="d-flex flex-column gap-2">
                  <div className="d-flex justify-content-between" style={{ fontSize: 13 }}>
                    <span className="text-muted">Current policy</span>
                    <span style={{ fontWeight: 600 }}>{selectedPolicy?.title || "Not applied"}</span>
                  </div>
                  <div className="d-flex justify-content-between" style={{ fontSize: 13 }}>
                    <span className="text-muted">Monthly gross</span>
                    <span style={{ fontWeight: 700, color: "#663399" }}>{formatAmount(baseAmount)}</span>
                  </div>
                </div>

                <Button
                  className="w-100 mt-3"
                  style={{ backgroundColor: "#663399", border: "none" }}
                  onClick={handleApplySalary}
                  disabled={saving || !selectedPolicyId || !baseAmount}
                >
                  {saving ? (
                    <>
                      <Spinner animation="border" size="sm" className="me-2" />
                      Applying...
                    </>
                  ) : (
                    "Apply Monthly Salary"
                  )}
                </Button>
              </div>
            </Col>

            <Col lg={8}>
              <Row className="g-3 mb-3">
                <Col md={3}>
                  <Card className="h-100" style={{ borderRadius: 12, border: "1px solid #ece7f6" }}>
                    <Card.Body>
                      <div style={{ fontSize: 12, color: "#6b7280", textTransform: "uppercase", letterSpacing: ".08em" }}>CTC</div>
                      <div style={{ fontSize: 18, fontWeight: 800, color: "#111827" }}>{formatAmount(baseAmount)}</div>
                    </Card.Body>
                  </Card>
                </Col>
                <Col md={3}>
                  <Card className="h-100" style={{ borderRadius: 12, border: "1px solid #ece7f6" }}>
                    <Card.Body>
                      <div style={{ fontSize: 12, color: "#6b7280", textTransform: "uppercase", letterSpacing: ".08em" }}>Earnings</div>
                      <div style={{ fontSize: 18, fontWeight: 800, color: "#111827" }}>{formatAmount(earningsTotal)}</div>
                    </Card.Body>
                  </Card>
                </Col>
                <Col md={3}>
                  <Card className="h-100" style={{ borderRadius: 12, border: "1px solid #ece7f6" }}>
                    <Card.Body>
                      <div style={{ fontSize: 12, color: "#6b7280", textTransform: "uppercase", letterSpacing: ".08em" }}>Deductions</div>
                      <div style={{ fontSize: 18, fontWeight: 800, color: "#111827" }}>{formatAmount(deductionsTotal)}</div>
                    </Card.Body>
                  </Card>
                </Col>
                <Col md={3}>
                  <Card className="h-100" style={{ borderRadius: 12, border: "1px solid #ece7f6" }}>
                    <Card.Body>
                      <div style={{ fontSize: 12, color: "#6b7280", textTransform: "uppercase", letterSpacing: ".08em" }}>Net Pay</div>
                      <div style={{ fontSize: 18, fontWeight: 800, color: "#111827" }}>{formatAmount(estimatedNetPay)}</div>
                    </Card.Body>
                  </Card>
                </Col>
              </Row>

              <Card className="shadow-sm mb-3" style={{ borderRadius: 12, border: "1px solid #ece7f6" }}>
                <Card.Body>
                  <div className="d-flex align-items-center justify-content-between mb-2">
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 700 }}>Selected policy preview</div>
                      <div className="text-muted" style={{ fontSize: 13 }}>
                        {selectedPolicy?.title || "Select a salary policy to preview its monthly components."}
                      </div>
                    </div>
                    {loadingPolicyDetails && <Spinner animation="border" size="sm" />}
                  </div>
                </Card.Body>
              </Card>

              <Row className="g-3">
                <Col xl={6}>
                  <SectionCard title="Earnings" tone="#5b3fa0" rows={earnings} loading={loadingPolicyDetails && !earnings.length} />
                </Col>
                <Col xl={6}>
                  <SectionCard title="Deductions" tone="#c4302b" rows={deductions} loading={loadingPolicyDetails && !deductions.length} />
                </Col>
                <Col xl={12}>
                  <SectionCard title="Contributions" tone="#1d7a5f" rows={contributions} loading={loadingPolicyDetails && !contributions.length} />
                </Col>
              </Row>

              <Card className="mt-3" style={{ borderRadius: 12, border: "1px solid #ece7f6", background: "#fcfbff" }}>
                <Card.Body className="d-flex flex-wrap gap-3 justify-content-between align-items-center">
                  <div>
                    <div style={{ fontSize: 12, color: "#6b7280", textTransform: "uppercase", letterSpacing: ".08em" }}>Employer contributions</div>
                    <div style={{ fontSize: 20, fontWeight: 800 }}>{formatAmount(contributionsTotal)}</div>
                  </div>
                  <div className="text-muted" style={{ fontSize: 13 }}>
                    CTC changes update the salary breakdown immediately. Hourly salary remains separate.
                  </div>
                </Card.Body>
              </Card>
            </Col>
          </Row>
        </Card.Body>
      </Card>
    </section>
  );
}