import { useEffect, useState } from "react";
import Col from "react-bootstrap/Col";
import Card from "react-bootstrap/Card";
import ReactEcharts from "echarts-for-react";
import api from "app/services/api";

export default function Sales() {
  const [chartData, setChartData] = useState({
    dates: [],
    hours: [],
  });

  useEffect(() => {
    fetchWorkChart();
  }, []);

  // ===== HH:MM TO HOURS =====
  const convertToHours = (time) => {
    if (!time) return 0;

    const parts = time.split(":").map(Number);

    const h = parts[0] || 0;
    const m = parts[1] || 0;

    return Number((h + m / 60).toFixed(2));
  };

  // ===== FETCH API =====
  const fetchWorkChart = async () => {
    try {
      const res = await api.get("/api/dashboard/work-chart");

      const data = res.data || [];

      console.log("Work Chart Data:", data);

      setChartData({
        dates: data.map((item) => item.date),
        hours: data.map((item) => convertToHours(item.total_work)),
      });
    } catch (err) {
      console.error("Chart Error:", err);
    }
  };

  // ===== MONTH + YEAR =====
  const now = new Date();

  // Current month running => last month show
  const lastMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);

  const monthYear = lastMonthDate.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  // ===== CHART OPTIONS =====
  const option = {
    tooltip: {
      trigger: "axis",
    },

    grid: {
      left: "8%",
      right: "5%",
      bottom: "25%",
      top: "12%",
    },

    xAxis: {
      type: "category",

      // 🔥 ONLY DATE NUMBER
      data: chartData.dates.map((date) => {
        const d = new Date(date);

        return d.getDate();
      }),

      axisLabel: {
        rotate: 0,
        fontSize: 11,
      },

      // 🔥 MONTH YEAR
      name: monthYear,
      nameLocation: "middle",
      nameGap: 50,

      nameTextStyle: {
        fontWeight: "bold",
        fontSize: 13,
      },
    },

    yAxis: {
      type: "value",
      name: "Hours",
    },

    series: [
      {
        data: chartData.hours,
        type: "line",
        smooth: true,
        areaStyle: {},

        lineStyle: {
          width: 3,
        },

        symbolSize: 7,
      },
    ],
  };

  return (
    <Col lg={6}>
      <Card
        className="mb-4"
        style={{
          height: "350px",
        }}
      >
        <Card.Body className="p-0">
          <Card.Title className="mb-0 p-3">
            Last Month Daily Working Hours
          </Card.Title>

          <ReactEcharts
            option={option}
            style={{
              height: "300px",
              width: "100%",
            }}
          />
        </Card.Body>
      </Card>
    </Col>
  );
}
