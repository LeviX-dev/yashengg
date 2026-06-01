import { useEffect, useState } from "react";
import { Card, Button, Table, Row, Col, Form } from "react-bootstrap";
import Breadcrumb from "app/components/Breadcrumb";
import api from "app/services/api";
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";

export default function EmployeeReport() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);

  const today = new Date().toISOString().split("T")[0];

  // ✅ DATE FILTER
  const [filters, setFilters] = useState({
    from_date: today,
    to_date: today,
  });

  const fetchReport = async () => {
    try {
      setLoading(true);

      console.log("📤 Sending:", filters);

      const res = await api.get("/api/attendance/monthly-report", {
        params: filters,
      });

      setData(res.data || []);
      console.log("respnsedata", res.data || []);
    } catch (err) {
      console.error("❌ API Error:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
  }, []);

  // ================= EXCEL =================
  const exportToExcel = () => {
    const worksheet = XLSX.utils.json_to_sheet(
      data.map((e, i) => ({
        No: i + 1,
        EmpCode : e.employee_id,
        Employee: e.employee,
        Present: e.present,
        Absent: e.absent,
        Weekoff: e.weekoff,
        Work: e.total_work,
        Bonus: e.total_bonus,
        Final: e.final_total,
      })),
    );

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Report");

    const buffer = XLSX.write(workbook, {
      bookType: "xlsx",
      type: "array",
    });

    saveAs(
      new Blob([buffer]),
      `Report_${filters.from_date}_to_${filters.to_date}.xlsx`,
    );
  };

  return (
    <section>
      <Breadcrumb
        routeSegments={[
          { name: "Dashboard", path: "/" },
          { name: "Date Range Report" },
        ]}
      />

      <Card className="mt-4 p-4 shadow-sm">
        <h4 className="text-center mb-4">Employee Report (Date Range)</h4>

        {/* FILTER */}
        <Row className="mb-4 p-3 bg-white rounded shadow-sm align-items-end">
          {/* FROM DATE */}
          <Col md={3}>
            <Form.Group>
              <Form.Label className="fw-semibold text-muted">
                From Date
              </Form.Label>
              <Form.Control
                type="date"
                size="sm"
                value={filters.from_date}
                onChange={(e) =>
                  setFilters({ ...filters, from_date: e.target.value })
                }
                className="rounded-3"
              />
            </Form.Group>
          </Col>

          {/* TO DATE */}
          <Col md={3}>
            <Form.Group>
              <Form.Label className="fw-semibold text-muted">
                To Date
              </Form.Label>
              <Form.Control
                type="date"
                size="sm"
                value={filters.to_date}
                onChange={(e) =>
                  setFilters({ ...filters, to_date: e.target.value })
                }
                className="rounded-3"
              />
            </Form.Group>
          </Col>

          {/* BUTTONS */}
          <Col md={6}>
            <div className="d-flex gap-2 justify-content-end">
              <Button
                size="sm"
                onClick={fetchReport}
                className="px-4 rounded-3 fw-semibold"
                style={{
                  background: "linear-gradient(135deg, #7B5CD6, #5A3FC0)",
                  border: "none",
                  minWidth: "120px",
                }}
              >
                🔍 Search
              </Button>

              <Button
                size="sm"
                variant="light"
                onClick={() => {
                  const today = new Date().toISOString().split("T")[0];

                  setFilters({
                    from_date: today,
                    to_date: today,
                  });

                  setData([]);
                }}
                className="px-4 rounded-3 fw-semibold border"
                style={{ minWidth: "120px" }}
              >
                Reset
              </Button>
            </div>
          </Col>
        </Row>

        {/* EXPORT */}
        <div className="text-end mb-3">
          <Button
            onClick={exportToExcel}
            style={{ background: "#16a34a", border: "none" }}
          >
            Export Excel
          </Button>
        </div>

        {/* TABLE */}
        {loading ? (
          <div className="text-center py-4">Loading...</div>
        ) : data.length === 0 ? (
          <div className="text-center text-muted py-4">No data found</div>
        ) : (
          <Table bordered hover className="text-center">
            <thead style={{ background: "#f1f5f9" }}>
              <tr>
                <th>#</th>
                 <th>Emp Code</th>
                <th>Employee</th>
                <th>Present</th>
                <th>Absent</th>
                <th>Weekoff</th>
                <th>Work</th>
                <th>Bonus</th>
                <th>Final</th>
              </tr>
            </thead>
            <tbody>
              {data.map((e, i) => (
                <tr key={i}>
                  <td>{i + 1}</td>
                  <td>{e.employee_id}</td>
                  <td>{e.employee}</td>

                  <td>{e.present}</td>
                  <td>{e.absent}</td>
                  <td>{e.weekoff}</td>

                  <td>{e.total_work}</td>
                  <td>{e.total_bonus}</td>

                  <td>
                    <b>{e.final_total}</b>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </section>
  );
}
