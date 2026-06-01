import api from "app/services/api";
import React, { useState } from "react";

const Page = () => {
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleFileChange = (e) => {
    setFile(e.target.files[0]);
  };

  const handleSave = async () => {
    if (!file) {
      alert("Please choose a file before saving!");
      return;
    }

    try {
      setLoading(true);

      const formData = new FormData();
      formData.append("file", file);

      const response = await api.post("/api/upload-attendance", formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });

      if (response?.data?.success) {
        alert("File uploaded successfully!");
        setFile(null);
      } else {
        alert(response?.data?.error || "Upload failed");
      }

      setLoading(false);
    } catch (err) {
      console.error("Upload error:", err);
      alert("Server error");
      setLoading(false);
    }
  };

  const styles = {
    container: {
      padding: "32px",
      backgroundColor: "#f3f3f3",
      minHeight: "100vh",
      width: "100%",
      boxSizing: "border-box",
      fontFamily: "Arial, sans-serif",
    },
    card: {
      width: "100%",
      maxWidth: "900px", // controls content width
      backgroundColor: "#ffffff",
      boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
      borderRadius: "12px",
      padding: "24px",
    },
    heading: {
      fontSize: "24px",
      fontWeight: "600",
      marginBottom: "16px",
    },
    button: {
      backgroundColor: "#6b21a8",
      color: "#ffffff",
      padding: "8px 16px",
      borderRadius: "8px",
      border: "none",
      cursor: "pointer",
      marginBottom: "16px",
    },
    paragraph: {
      color: "#6b7280",
      marginBottom: "8px",
    },
    list: {
      color: "#6b7280",
      marginBottom: "16px",
      paddingLeft: "20px",
    },
    input: {
      width: "100%",
      padding: "8px",
      borderRadius: "6px",
      border: "1px solid #ccc",
      marginBottom: "4px",
    },
    smallText: {
      color: "#9ca3af",
      fontSize: "12px",
      marginTop: "4px",
    },
    selectedFile: {
      marginTop: "8px",
      color: "#374151",
    },
  };

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <h2 style={styles.heading}>Import EXCEL/CSV file (Manual)</h2>

        <button
          style={styles.button}
          onClick={() => window.open("/sample-file.xlsx", "_blank")}
        >
          Download Sample File
        </button>

        <p style={styles.paragraph}>
          The first line in downloaded sample file should remain as it is.
          Please do not change the order of columns in file.
        </p>
        <p style={styles.paragraph}>
          The correct column order is (Staff Id, Attendance Date, Clock In,
          Clock Out).
        </p>

        <ul style={styles.list}>
          <li>Date format should be (According to general settings)</li>
          <li>
            You must follow the file, otherwise you will get an error while
            importing the file.
          </li>
        </ul>

        <div style={{ marginBottom: "16px" }}>
          <label
            style={{ display: "block", marginBottom: "8px", fontWeight: "500" }}
          >
            Upload File
          </label>
          <input
            type="file"
            accept=".csv, .xlsx"
            onChange={handleFileChange}
            style={styles.input}
            key={file ? file.name : ""}
          />
          <p style={styles.smallText}>
            Please select excel/csv file (allowed file size 2MB)
          </p>
        </div>

        <button onClick={handleSave} style={styles.button} disabled={loading}>
          {loading ? "Uploading..." : "Save"}
        </button>

        {file && (
          <p style={styles.selectedFile}>
            Selected file: <strong>{file.name}</strong>
          </p>
        )}
      </div>
    </div>
  );
};

export default Page;
