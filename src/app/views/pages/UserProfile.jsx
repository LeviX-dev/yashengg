import { useEffect, useMemo, useState } from "react";
import { Formik } from "formik";
import * as yup from "yup";
import { Card, Col, Row } from "react-bootstrap";
import Breadcrumb from "app/components/Breadcrumb";
import api from "app/services/api";

const fieldConfig = {
  firstName: { label: "First Name", editable: true, type: "text" },
  lastName: { label: "Last Name", editable: true, type: "text" },
  email: { label: "Email", editable: true, type: "email" },
  phone: { label: "Phone", editable: true, type: "text" },
  role: { label: "Role", editable: false, type: "text" },
  company: { label: "Company", editable: false, type: "text" },
  designation: { label: "Designation", editable: false, type: "text" },
};

export default function UserProfile() {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const fieldKeys = useMemo(() => Object.keys(fieldConfig), []);
  const editableFieldKeys = useMemo(
    () => fieldKeys.filter((field) => fieldConfig[field].editable),
    [fieldKeys],
  );
  const readOnlyFieldKeys = useMemo(
    () => fieldKeys.filter((field) => !fieldConfig[field].editable),
    [fieldKeys],
  );

  const initialValues = useMemo(() => {
    return fieldKeys.reduce((acc, field) => {
      acc[field] = profile?.[field] || "";
      return acc;
    }, {});
  }, [fieldKeys, profile]);

  const validationSchema = useMemo(() => {
    const shape = {};

    editableFieldKeys.forEach((field) => {
      if (field === "email") {
        shape[field] = yup
          .string()
          .trim()
          .email("Enter a valid email")
          .required("Email is required");
        return;
      }

      if (field === "phone") {
        shape[field] = yup
          .string()
          .trim()
          .matches(/^[+\d\s()-]{7,20}$/, "Enter a valid phone number")
          .required("Phone is required");
        return;
      }

      shape[field] = yup.string().trim().required(`${fieldConfig[field].label} is required`);
    });

    return yup.object().shape(shape);
  }, [editableFieldKeys]);

  useEffect(() => {
    const loadProfile = async () => {
      try {
        setLoading(true);
        setErrorMessage("");

        const response = await api.get("/api/users/me/profile");
        setProfile(response.data?.data || null);
      } catch (error) {
        setErrorMessage(error.response?.data?.message || "Failed to load profile");
      } finally {
        setLoading(false);
      }
    };

    loadProfile();
  }, []);

  const handleSubmit = async (values) => {
    try {
      setSaving(true);
      setSuccessMessage("");
      setErrorMessage("");

      const payload = editableFieldKeys.reduce((acc, field) => {
        acc[field] = values[field];
        return acc;
      }, {});

      const response = await api.put("/api/users/me/profile", payload);
      setProfile(response.data?.data || null);
      setSuccessMessage("Profile updated successfully.");
    } catch (error) {
      setErrorMessage(error.response?.data?.message || "Failed to update profile");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <section>
        <Breadcrumb
          routeSegments={[
            { name: "Home", path: "/" },
            { name: "Account", path: "/pages/user-profile" },
            { name: "User Profile" },
          ]}
        />
        <Card>
          <Card.Body>Loading profile...</Card.Body>
        </Card>
      </section>
    );
  }

  return (
    <section>
      <Breadcrumb
        routeSegments={[
          { name: "Home", path: "/" },
          { name: "Account", path: "/pages/user-profile" },
          { name: "User Profile" },
        ]}
      />

      {errorMessage && <div className="alert alert-danger">{errorMessage}</div>}
      {successMessage && <div className="alert alert-success">{successMessage}</div>}

      <Formik
        enableReinitialize
        initialValues={initialValues}
        validationSchema={validationSchema}
        onSubmit={handleSubmit}
      >
        {({
          values,
          errors,
          touched,
          handleBlur,
          handleChange,
          handleSubmit: submitForm,
        }) => (
          <form onSubmit={submitForm}>
            <Row>
              <Col lg={6}>
                <Card className="mb-4">
                  <Card.Header>
                    <h5 className="mb-0">Editable Fields</h5>
                  </Card.Header>
                  <Card.Body>
                    {editableFieldKeys.map((field) => (
                      <div className="form-group" key={field}>
                        <label htmlFor={field}>{fieldConfig[field].label}</label>
                        <input
                          id={field}
                          name={field}
                          type={fieldConfig[field].type}
                          className="form-control form-control-rounded"
                          onBlur={handleBlur}
                          onChange={handleChange}
                          value={values[field] || ""}
                        />
                        {touched[field] && errors[field] && (
                          <div className="text-danger mt-1 ms-2">{errors[field]}</div>
                        )}
                      </div>
                    ))}

                    <button className="btn btn-primary" type="submit" disabled={saving}>
                      {saving ? "Saving..." : "Save Changes"}
                    </button>
                  </Card.Body>
                </Card>
              </Col>

              <Col lg={6}>
                <Card className="mb-4 border-light">
                  <Card.Header className="bg-light">
                    <h5 className="mb-0">Read-Only Fields</h5>
                  </Card.Header>
                  <Card.Body>
                    {readOnlyFieldKeys.map((field) => (
                      <div className="form-group" key={field}>
                        <label htmlFor={field}>{fieldConfig[field].label}</label>
                        <input
                          id={field}
                          name={field}
                          type={fieldConfig[field].type}
                          className="form-control form-control-rounded bg-light"
                          value={values[field] || "N/A"}
                          disabled
                          readOnly
                        />
                      </div>
                    ))}
                  </Card.Body>
                </Card>
              </Col>
            </Row>
          </form>
        )}
      </Formik>
    </section>
  );
}