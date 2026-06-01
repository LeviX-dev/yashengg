import React from "react";
import { Row, Col, Card, Button, Form } from "react-bootstrap";
import Breadcrumb from "app/components/Breadcrumb";

export default function ImportEmployees() {
  return (
    <div>
      <Breadcrumb
        routeSegments={[
          { name: "Employees", path: "/employees" },
          { name: "Import Employees" }
        ]}
      />

      <Card
        body
        style={{
          borderRadius: "10px",
          padding: "20px",
          marginTop: "20px",
          boxShadow: "0 2px 10px rgba(0,0,0,0.1)"
        }}
      >
        <h5 style={{ marginBottom: "15px" }}>Import EXCEL/CSV file only</h5>

        {/* Download Sample Button */}
        <Row className="mb-3">
          <Col md="auto">
            <Button
              style={{
                backgroundColor: "#6f42c1",
                borderColor: "#6f42c1",
                color: "#fff",
                display: "flex",
                alignItems: "center",
                gap: "8px",
                borderRadius: "5px",
                padding: "8px 16px"
              }}
            >
              <i className="i-Download"></i>
              Download Sample File
            </Button>
          </Col>
        </Row>

        {/* Instructions */}
        <p style={{ fontSize: "14px", color: "#959292ff", marginBottom: "10px" }}>
          The first line in downloaded sample file should remain as it is. Please do not change the order of columns in file.
        </p>
        <p style={{ fontSize: "14px", color: "#959292ff", marginBottom: "10px" }}>
          The correct column order is (First Name, Last Name, Staff Id, Username, Email, Password, Joining Date, Gender, Date of Birth, Contact Number, Address, City, Zip, County, Attendance Type, Company Name, Department Name, Designation Name, Shift Name, Role Name).
        </p>
        <ul style={{ fontSize: "14px", color: "#0c0c0cff", paddingLeft: "20px", marginBottom: "20px"}}>
          <li>Date format should be (According to general settings)</li>
          <li>Company, Department, Designation, Shift and Role name must be matched with your existing data.</li>
          <li>Gender must be Male / Female / Other.</li>
          <li>Attendance Type must be general / ip_based.</li>
          <li>You must follow the file, otherwise you will get an error while importing the file.</li>
        </ul>

        {/* File Upload */}
        <Form.Group controlId="formFile" className="mb-3">
          <Form.Label>Upload File</Form.Label>
          <Form.Control
            type="file"
            style={{
              borderRadius: "5px",
              padding: "6px 12px"
            }}
          />
          <small style={{ fontSize: "12px", color: "#777" }}>
            Please select excel/csv file (allowed file size 2MB)
          </small>
        </Form.Group>

        {/* Save Button */}
        <Row>
          <Col md="auto">
            <Button
              style={{
                backgroundColor: "#6f42c1",
                borderColor: "#6f42c1",
                color: "#fff",
                borderRadius: "5px",
                padding: "8px 16px"
              
              }}
            > <i className="i-Data-Save" style={{ marginRight: '8px' }}></i>
             Save
            </Button>
          </Col>
        </Row>
      </Card>
    </div>
  );
}