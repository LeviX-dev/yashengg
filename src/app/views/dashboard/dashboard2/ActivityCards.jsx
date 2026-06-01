import { useEffect, useState } from "react";
import Col from "react-bootstrap/Col";
import Row from "react-bootstrap/Row";
import Card from "react-bootstrap/Card";
import api from "app/services/api";

export default function ActivityCards() {
  const [dashboard, setDashboard] = useState({
    totalEmployees: 0,
    totalShift: 0,
    totalWorkHours: "00:00",
    totalBonusHours: "00:00",
  });

  useEffect(() => {
    fetchDashboard();
  }, []);

  const fetchDashboard = async () => {
    try {
      const res = await api.get("/api/dashboard/summary");
      setDashboard(res.data);
    } catch (err) {
      console.error("Dashboard Error:", err);
    }
  };

  const CARDS = [
    {
      icon: "i-Add-User",
      subtitle: "Total Employees",
      title: dashboard.totalEmployees || 0,
    },
    {
      icon: "i-Clock-4",
      subtitle: "Total Shift",
      title: dashboard.totalShift || 0,
    },
    {
      icon: "i-Clock-Forward",
      subtitle: "Last Month Work Hours",
      title: dashboard.totalWorkHours || "00:00",
    },
    {
      icon: "i-Money-Bag",
      subtitle: "Last Month Bonus",
      title: dashboard.totalBonusHours || "00:00",
    },
  ];

  return (
    <Col lg={6}>
      <Row>
        {CARDS.map((card, index) => (
          <Col md={6} key={index}>
            <Card
              className="card-icon-big mb-4"
              style={{
                height: "150px",
              }}
            >
              <Card.Body className="text-center d-flex flex-column justify-content-center">
                <i
                  className={card.icon}
                  style={{
                    fontSize: "34px",
                    color: "#7B5CD6",
                  }}
                />

                <p className="text-muted mt-3 mb-1 text-capitalize">
                  {card.subtitle}
                </p>

                <h4
                  style={{
                    fontWeight: "600",
                    color: "#111827",
                  }}
                >
                  {card.title}
                </h4>
              </Card.Body>
            </Card>
          </Col>
        ))}
      </Row>
    </Col>
  );
}
