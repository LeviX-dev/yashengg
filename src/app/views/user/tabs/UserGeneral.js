import { Row, Col, Card, Form, Button } from "react-bootstrap";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "app/services/api";

export default function UserGeneral({ user }) {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    username: "",
    email: "",
    phone: "",
    role: "",
    status: "",
    password: "", // 🔥 NEW
  });

  useEffect(() => {
    if (!user) return;

    setFormData({
      firstName: user.first_name || "",
      lastName: user.last_name || "",
      username: user.username || "",
      email: user.email || "",
      phone: user.contact_no || "",
      role: user.role_users_id || "",
      status: user.is_active === 1 ? "Active" : "Inactive",
      password: "", // empty always
    });
  }, [user]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  // ✅ SAVE USER + PASSWORD
  const handleSave = async () => {
    try {
      // 🔥 USER UPDATE
      await api.put(`/api/users/${user.id}`, {
        first_name: formData.firstName,
        last_name: formData.lastName,
        username: formData.username,
        email: formData.email,
        contact_no: formData.phone,
        role_users_id: formData.role,
        is_active: formData.status === "Active" ? 1 : 0,
      });

      // 🔥 PASSWORD UPDATE (only if filled)
      if (formData.password) {
        await api.put(`/api/users/${user.id}/password`, {
          password: formData.password,
        });
      }

      alert("User updated successfully ✅");
    } catch (err) {
      console.error(err);
      alert("Update failed ❌");
    }
  };

  return (
    <Row>
      <Col md={12}>
        <Card body>
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h5>User Information</h5>

            {/* 🔥 BACK BUTTON */}
            <Button
              variant="secondary"
              onClick={() => navigate("/user/UserList")}
            >
              ← Back
            </Button>
          </div>

          <Row className="mb-3">
            <Col md={4}>
              <Form.Label>First Name</Form.Label>
              <Form.Control
                name="firstName"
                value={formData.firstName}
                onChange={handleChange}
              />
            </Col>

            <Col md={4}>
              <Form.Label>Last Name</Form.Label>
              <Form.Control
                name="lastName"
                value={formData.lastName}
                onChange={handleChange}
              />
            </Col>

            <Col md={4}>
              <Form.Label>Username</Form.Label>
              <Form.Control
                name="username"
                value={formData.username}
                onChange={handleChange}
              />
            </Col>
          </Row>

          <Row className="mb-3">
            <Col md={4}>
              <Form.Label>Email</Form.Label>
              <Form.Control
                name="email"
                value={formData.email}
                onChange={handleChange}
              />
            </Col>

            <Col md={4}>
              <Form.Label>Phone</Form.Label>
              <Form.Control
                name="phone"
                value={formData.phone}
                onChange={handleChange}
              />
            </Col>

            <Col md={4}>
              <Form.Label>Status</Form.Label>
              <Form.Select
                name="status"
                value={formData.status}
                onChange={handleChange}
              >
                <option>Active</option>
                <option>Inactive</option>
              </Form.Select>
            </Col>
          </Row>

          {/* 🔥 PASSWORD FIELD */}
          <Row className="mb-3">
            <Col md={4}>
              <Form.Label>New Password</Form.Label>
              <Form.Control
                type="password"
                name="password"
                value={formData.password}
                onChange={handleChange}
                placeholder="Leave blank to keep same"
              />
            </Col>
          </Row>

          <div className="text-end">
            <Button onClick={handleSave}>Save</Button>
          </div>
        </Card>
      </Col>
    </Row>
  );
}
