

import { useEffect, useMemo, useState } from "react";
import Card from "react-bootstrap/Card";
import { RBTable } from "@pallassystems/react-bootstrap-table";

import Breadcrumb from "app/components/Breadcrumb";
import api from "app/services/api";

export default function RemainingLeave({ employeeId }) {
  const [leaveBalance, setLeaveBalance] = useState([]);

  const columns = useMemo(
    () => [
      { accessorKey: "leave_type", header: "Leave Type", searchable: true },
      { accessorKey: "allocated_day", header: "Allocated", searchable: true },
      { accessorKey: "remaining_allocated_day", header: "Remaining", searchable: true }
    ],
    []
  );

  const fetchLeaveBalance = async () => {
    if (!employeeId) return;
    try {
      const res = await api.get(`/api/employee/${employeeId}/leave-balance`);
      if (res.data?.success) {
        setLeaveBalance(res.data.data);
      }
    } catch (err) {
      console.error("Remaining Leave API Error:", err);
    }
  };

  useEffect(() => {
    fetchLeaveBalance();
  }, [employeeId]);


  return (
    <section>
      <Breadcrumb
        routeSegments={[
          { name: "Dashboard", path: "/" },
          { name: "Employees", path: "/employees" },
          { name: "Remaining Leave" }
        ]}
      />

      <Card body>
        <Card.Title>Remaining Leave</Card.Title>

        {leaveBalance.length > 0 && (
          <RBTable
            data={leaveBalance}
            columns={columns}
            varient="primary"
            footer={{ enablePagination: true }}
            toolbar={{
              enableFilters: true,
              enableGlobalFilter: true,
              enableDensityToggle: true,
              enableExportButton: true
            }}
          />
        )}
      </Card>
    </section>
  );
}
