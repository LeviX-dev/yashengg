// import { useEffect, useMemo, useState } from "react";
// import Card from "react-bootstrap/Card";
// import { RBTable } from "@pallassystems/react-bootstrap-table";
// import Breadcrumb from "app/components/Breadcrumb";
// import { axios } from "fake-db/mock"; 

// export default function Leave() {
//   const [users, setUsers] = useState([]);

  
//   useEffect(() => {
//     axios
//       .get("/api/user/all")
//       .then((res) => {
//         console.log("Leave API Response:", res.data);

//         // Map API response to table structure
//         const leaveTypes = ["Casual Leave", "Sick Leave", "Paid Leave"];
//         const departments = ["HR", "IT", "Admin", "Sales"];
//         const durations = ["1 Day", "2 Days", "3 Days"];
//         const statuses = ["Pending", "Approved", "Rejected"];

//         const list = (res.data || []).map((user, index) => ({
//           leaveType: leaveTypes[index % leaveTypes.length],
//           department: departments[index % departments.length],
//           duration: durations[index % durations.length],
//           appliedDate: `0${(index % 9) + 1}-01-2026`, // generates 01-01-2026 to 09-01-2026
//           status: statuses[index % statuses.length],
//         }));

//         setUsers(list);
//       })
//       .catch((err) => {
//         console.error("Leave API Error:", err);

//         // fallback static data
//         setUsers([
//           {
//             leaveType: "Casual Leave",
//             department: "HR",
//             duration: "2 Days",
//             appliedDate: "12-01-2026",
//             status: "Pending",
//           },
//           {
//             leaveType: "Sick Leave",
//             department: "IT",
//             duration: "1 Day",
//             appliedDate: "10-01-2026",
//             status: "Approved",
//           },
//           {
//             leaveType: "Paid Leave",
//             department: "Admin",
//             duration: "3 Days",
//             appliedDate: "09-01-2026",
//             status: "Rejected",
//           },
//         ]);
//       });
//   }, []);

//   return (
//     <section>
//       <Breadcrumb
//         routeSegments={[
//           { name: "Dashboard", path: "/" },
//           { name: "Employees", path: "/employees" },
//           { name: "Leave" },
//         ]}
//       />

//       <Card body>
//         <Card.Title>Leave Info</Card.Title>

//         {users.length > 0 && (
//           <RBTable
//             data={users}
//             columns={columns}
//             varient="primary"
//             header={{
//               enableFilters: true,
//               enableGlobalFilter: true,
//               enableDensityToggle: true,
//               enableExportButton: true,
//             }}
//             footer={{
//               enablePagination: true,
//               pageSize: 5,
//               pageSizeOptions: [5, 10, 20, 50],
//             }}
//           />
//         )}
//       </Card>
//     </section>
//   );
// }

import { useEffect, useMemo, useState } from "react";
import Card from "react-bootstrap/Card";
import Button from "react-bootstrap/Button";
import Modal from "react-bootstrap/Modal";
import Form from "react-bootstrap/Form";
import Badge from "react-bootstrap/Badge";
import { RBTable } from "@pallassystems/react-bootstrap-table";
import Breadcrumb from "app/components/Breadcrumb";
import api from "app/services/api";

export default function Leave({ employeeId }) {
  const [leaves, setLeaves] = useState([]);
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [leaveTypes, setLeaveTypes] = useState([]);
  const [formData, setFormData] = useState({
    leave_type_id: "",
    start_date: "",
    end_date: "",
    total_days: "",
    leave_reason: ""
  });

  // Define columns here
  const columns = useMemo(
    () => [
      { accessorKey: "leave_type", header: "Leave Type", searchable: true },
      { accessorKey: "total_days", header: "Duration", Cell: ({ row }) => `${row.original.total_days} Day(s)` },
      { accessorKey: "start_date", header: "Start Date" },
      { accessorKey: "end_date", header: "End Date" },
      { accessorKey: "leave_reason", header: "Reason", searchable: true },
      { 
        accessorKey: "status", 
        header: "Status", 
        searchable: true,
        Cell: ({ row }) => (
          <Badge bg={row.original.status === 'approved' ? 'success' : row.original.status === 'rejected' ? 'danger' : 'warning'}>
            {row.original.status}
          </Badge>
        )
      },
      { accessorKey: "remarks", header: "Remarks" },
    ],
    []
  );

  const fetchLeaves = async () => {
    if (!employeeId) return;
    try {
      console.log("leave is trying to calling")
      const res = await api.get(`/api/employee/${employeeId}/leaves`);
      if (res.data?.success) {
        setLeaves(res.data.data);
      }
    } catch (err) {
      console.error("Leave API Error:", err);
    }
  };

  useEffect(() => {
    fetchLeaves();
  }, [employeeId]);

  const fetchLeaveTypes = async () => {
    try {
      // First try to get employee's assigned policy leave types
      const balanceRes = await api.get(`/api/employee/${employeeId}/leave-balance`);
      if (balanceRes.data?.success && balanceRes.data.data?.length > 0) {
        // Map leave balance to leave types format
        const types = balanceRes.data.data.map(lt => ({
          id: lt.leave_type_id,
          leave_type: lt.leave_type,
          allocated_day: lt.remaining_allocated_day // Show remaining days
        }));
        setLeaveTypes(types);
      } else {
        // Fallback to all leave types
        const res = await api.get("/api/leave-types");
        if (res.data?.success) {
          setLeaveTypes(res.data.data);
        }
      }
    } catch (err) {
      console.error("Fetch Leave Types Error:", err);
      // Final fallback
      try {
        const res = await api.get("/api/leave-types");
        if (res.data?.success) setLeaveTypes(res.data.data);
      } catch (e) { console.error(e); }
    }
  };

  const openApplyModal = () => {
    fetchLeaveTypes();
    setShowApplyModal(true);
  };

  const handleApplyLeave = async (e) => {
    e.preventDefault();
    if (!formData.leave_type_id || !formData.start_date || !formData.end_date || !formData.total_days) {
      alert("Please fill all required fields");
      return;
    }
    try {
      await api.post("/api/leave/apply", {
        employee_id: employeeId,
        leave_type_id: formData.leave_type_id,
        start_date: formData.start_date,
        end_date: formData.end_date,
        total_days: parseInt(formData.total_days),
        leave_reason: formData.leave_reason
      });
      alert("Leave application submitted successfully");
      setShowApplyModal(false);
      setFormData({ leave_type_id: "", start_date: "", end_date: "", total_days: "", leave_reason: "" });
      fetchLeaves();
    } catch (err) {
      console.error("Apply Leave Error:", err);
      alert(err.response?.data?.message || "Failed to apply for leave");
    }
  };

  return (
    <section>
      <Breadcrumb
        routeSegments={[
          { name: "Dashboard", path: "/" },
          { name: "Employees", path: "/employees" },
          { name: "Leave" },
        ]}
      />

       <Card body>
        <div className="d-flex justify-content-between align-items-center mb-3">
          <Card.Title className="mb-0">Leave Info</Card.Title>
          <Button 
            style={{ backgroundColor: "#663399", border: "none" }}
            onClick={openApplyModal}
          >
            <i className="i-Add text-16 mr-2"></i>
            Apply for Leave
          </Button>
        </div>

        {leaves.length > 0 ? (
          <RBTable
            data={leaves}
            columns={columns}
            varient="primary"
            footer={{ enablePagination: true }}
            toolbar={{
              enableFilters: true,
              enableGlobalFilter: true,
              enableDensityToggle: true,
              enableExportButton: true,
            }}
          />
        ) : (
          <p className="text-muted">No leave applications found.</p>
        )}
      </Card>

      {/* Apply Leave Modal */}
      <Modal show={showApplyModal} onHide={() => setShowApplyModal(false)}>
        <Modal.Header closeButton style={{ backgroundColor: "#663399", color: "white" }}>
          <Modal.Title>Apply for Leave</Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleApplyLeave}>
          <Modal.Body>
            <Form.Group className="mb-3">
              <Form.Label>Leave Type *</Form.Label>
              <Form.Select
                value={formData.leave_type_id}
                onChange={(e) => setFormData({ ...formData, leave_type_id: e.target.value })}
                required
              >
                <option value="">Select Leave Type...</option>
                {leaveTypes.map((lt) => (
                  <option key={lt.id} value={lt.id}>
                    {lt.leave_type} ({lt.allocated_day} days available)
                  </option>
                ))}
              </Form.Select>
            </Form.Group>

            <Form.Group className="mb-3">
              <Form.Label>Start Date *</Form.Label>
              <Form.Control
                type="date"
                value={formData.start_date}
                onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                required
              />
            </Form.Group>

            <Form.Group className="mb-3">
              <Form.Label>End Date *</Form.Label>
              <Form.Control
                type="date"
                value={formData.end_date}
                onChange={(e) => setFormData({ ...formData, end_date: e.target.value })}
                required
              />
            </Form.Group>

            <Form.Group className="mb-3">
              <Form.Label>Total Days *</Form.Label>
              <Form.Control
                type="number"
                min="1"
                value={formData.total_days}
                onChange={(e) => setFormData({ ...formData, total_days: e.target.value })}
                required
              />
            </Form.Group>

            <Form.Group className="mb-3">
              <Form.Label>Reason</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                value={formData.leave_reason}
                onChange={(e) => setFormData({ ...formData, leave_reason: e.target.value })}
                placeholder="Enter reason for leave..."
              />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowApplyModal(false)}>
              Cancel
            </Button>
            <Button type="submit" style={{ backgroundColor: "#663399", border: "none" }}>
              Submit Application
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </section>
  );
}
