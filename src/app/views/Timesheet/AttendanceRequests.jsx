import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import { RBTable } from "@pallassystems/react-bootstrap-table";
import {
  Row,
  Col,
  Card,
  Button,
  Badge,
  Modal,
  Form,
  Dropdown
} from "react-bootstrap";
import Breadcrumb from "app/components/Breadcrumb";
import api from "app/services/api";

export default function SearchInDataTable() {
  const navigate = useNavigate();
  const [users, setUsers] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [editData, setEditData] = useState({});

  /* =========================
     TABLE COLUMNS
  ========================= */
  const columns = useMemo(
    () => [
      { accessorKey: "index", header: "No" },
      { accessorKey: "Employee", header: "Employee", searchable: true },
      { accessorKey: "Date", header: "Date", searchable: true },
      { accessorKey: "CheckIn", header: "CheckIn", searchable: true },
      { accessorKey: "Checkout", header: "Checkout", searchable: true },
      { accessorKey: "Reason", header: "Reason", searchable: true },
      {
        accessorKey: "Status",
        header: "Status",
        Cell: ({ row }) => {
          const status = row?.original?.Status || "Approved";
          return (
            <Badge bg={status === "Approved" ? "success" : "warning"}>
              {status}
            </Badge>
          );
        }
      }
    ],
    []
  );

  /* =========================
     TABLE DATA
  ========================= */
  useEffect(() => {
    const attendanceData = [
      {
        Employee: "PRAFUL KUMAR",
        Date: "2025-07-30",
        CheckIn: "",
        Checkout: "",
        Reason: "App install late",
        Status: "Approved"
      },
      {
        Employee: "Akshay Wanjale",
        Date: "2025-07-30",
        CheckIn: "",
        Checkout: "",
        Reason: "Location is not receive",
        Status: "Approved"
      },
      {
        Employee: "AASHISH KUMAR",
        Date: "2025-07-30",
        CheckIn: "",
        Checkout: "",
        Reason: "Came afternoon 12 but app logged & installed now.",
        Status: "Approved"
      },
      {
        Employee: "Sushant Belhekar",
        Date: "2025-07-31",
        CheckIn: "",
        Checkout: "",
        Reason: "Check In Issue",
        Status: "Approved"
      },
      {
        Employee: "Akshay Wanjale",
        Date: "2025-07-31",
        CheckIn: "",
        Checkout: "",
        Reason: "Location is not receive",
        Status: "Approved"
      },
      {
        Employee: "Akshay Wanjale",
        Date: "2025-07-31",
        CheckIn: "",
        Checkout: "",
        Reason: "30july punching is not",
        Status: "Approved"
      }
    ];

    const mappedData = attendanceData.map((item, index) => ({
      index: index + 1,
      ...item
    }));

    setUsers(mappedData);
  }, []);

  return (
    <section>
      {/* =========================
          BREADCRUMB
      ========================= */}
    <Breadcrumb
            routeSegments={[
              { name: "Dashboard", path: "/" },
              { name: "User", path: "/user/UserList" },
              { name: "Employee Attendance" }
            ]}
          />

      {/* =========================
          RIGHT SIDE BUTTON GROUP
      ========================= */}
        

      {/* =========================
          TABLE CARD
      ========================= */}
      <Card body className="mt-4">
        <Card.Title>Search In Table</Card.Title>

        {users.length > 0 ? (
          <div className="table-responsive">
            <RBTable data={users} varient="primary" columns={columns} />
          </div>
        ) : (
          <div className="text-center p-4">Loading data...</div>
        )}
      </Card>

      {/* =========================
          EDIT MODAL
      ========================= */}
      <Modal show={showModal} onHide={() => setShowModal(false)} centered size="lg">
        <Modal.Header closeButton>
          <Modal.Title>Edit Attendance</Modal.Title>
        </Modal.Header>

        <Modal.Body>
          <Form>
            <Row>
              <Col md={6} className="mb-3">
                <Form.Label>Employee</Form.Label>
                <Form.Control defaultValue={editData?.Employee} />
              </Col>
              <Col md={6} className="mb-3">
                <Form.Label>Date</Form.Label>
                <Form.Control defaultValue={editData?.Date} />
              </Col>
            </Row>

            <Row>
              <Col md={6} className="mb-3">
                <Form.Label>CheckIn</Form.Label>
                <Form.Control defaultValue={editData?.CheckIn} />
              </Col>
              <Col md={6} className="mb-3">
                <Form.Label>Checkout</Form.Label>
                <Form.Control defaultValue={editData?.Checkout} />
              </Col>
            </Row>

            <Row>
              <Col md={12} className="mb-3">
                <Form.Label>Reason</Form.Label>
                <Form.Control defaultValue={editData?.Reason} />
              </Col>
            </Row>
          </Form>
        </Modal.Body>

        <Modal.Footer className="justify-content-center border-0">
          <Button
            style={{ backgroundColor: "#663399", border: "none", padding: "8px 60px" }}
            onClick={() => setShowModal(false)}
          >
            Save
          </Button>
        </Modal.Footer>
      </Modal>
    </section>
  );
}
