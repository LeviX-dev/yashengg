// import { useEffect, useState } from "react";
// import { Card, Button, Modal, Form, Table } from "react-bootstrap";
// import Breadcrumb from "app/components/Breadcrumb";
// import { useNavigate } from "react-router-dom";
// import api from "app/services/api";

// export default function SearchInDataTable() {
//   const navigate = useNavigate();

//   const [users, setUsers] = useState([]);
//   const [search, setSearch] = useState("");

//   // BONUS STATES
//   const [showBonusModal, setShowBonusModal] = useState(false);
//   const [selectedShift, setSelectedShift] = useState(null);
//   const [rules, setRules] = useState([]);
//   const [showAddForm, setShowAddForm] = useState(false);

//   const [bonusForm, setBonusForm] = useState({
//     day: "General",
//     rule_name: "",
//     from_time: "",
//     to_time: "",
//     bonus_time: "",
//   });

//   // ================= FETCH SHIFTS =================
//   useEffect(() => {
//     api.get("/api/office-shifts").then((res) => {
//       setUsers(res.data);
//     });
//   }, []);

//   // ================= FETCH RULES =================
//   const fetchRules = async (shiftId) => {
//     const res = await api.get(`/api/shift-bonus/${shiftId}`);
//     setRules(res.data);
//   };

//   // ================= OPEN MODAL =================
//   const handleOpenBonusModal = (shift) => {
//     setSelectedShift(shift);
//     setShowBonusModal(true);
//     fetchRules(shift.id);
//   };

//   // ================= SAVE RULE =================
//   const handleSaveBonus = async () => {
//     const newFrom = bonusForm.from_time;
//     const newTo = bonusForm.to_time;

//     if (!bonusForm.day || !newFrom || !newTo || !bonusForm.bonus_time) {
//       alert("All fields required ❌");
//       return;
//     }

//     if (newFrom >= newTo) {
//       alert("Invalid time range ❌");
//       return;
//     }

//     const isOverlap = rules.some((r) => {
//       if (r.day !== bonusForm.day) return false;
//       return newFrom < r.to_time && newTo > r.from_time;
//     });

//     if (isOverlap) {
//       alert("Rule overlap ❌");
//       return;
//     }

//     const formattedDay =
//       bonusForm.day.charAt(0).toUpperCase() +
//       bonusForm.day.slice(1).toLowerCase();

//     try {
//       await api.post("/api/shift-bonus", {
//         shift_id: selectedShift.id,
//         ...bonusForm,
//         day: formattedDay,
//       });

//       fetchRules(selectedShift.id);
//       setShowAddForm(false);
//     } catch (err) {
//       console.error(err);
//     }
//   };

//   // ================= DELETE RULE =================
//   const handleDeleteRule = async (id) => {
//     if (!window.confirm("Delete rule?")) return;

//     await api.delete(`/api/shift-bonus/${id}`);
//     fetchRules(selectedShift.id);
//   };

//   // ================= FILTER =================
//   const filteredUsers = users.filter((item) =>
//     item.Shift?.toLowerCase().includes(search.toLowerCase()),
//   );

//   return (
//     <section>
//       <Breadcrumb
//         routeSegments={[
//           { name: "Dashboard", path: "/" },
//           { name: "Office Shift" },
//         ]}
//       />

//       <Card body className="mb-3">
//         <div className="d-flex justify-content-between">
//           <Button
//             style={{ backgroundColor: "#663399", border: "none" }}
//             onClick={() => navigate("/organization/ManageShift")}
//           >
//             Manage Shift
//           </Button>
//         </div>
//       </Card>

//       <Card body>
//         <div className="d-flex justify-content-between mb-2">
//           <h5>Office Shift</h5>

//           <input
//             type="text"
//             placeholder="Search"
//             onChange={(e) => setSearch(e.target.value)}
//           />
//         </div>

//         <Table bordered>
//           <thead>
//             <tr>
//               <th>No</th>
//               <th>Shift</th>
//               <th>Mon</th>
//               <th>Tue</th>
//               <th>Wed</th>
//               <th>Thu</th>
//               <th>Fri</th>
//               <th>Sat</th>
//               <th>Sun</th>
//               <th>Action</th>
//             </tr>
//           </thead>

//           <tbody>
//             {filteredUsers.map((item, index) => (
//               <tr key={item.id}>
//                 <td>{index + 1}</td>
//                 <td>{item.Shift}</td>
//                 <td>{item.Monday}</td>
//                 <td>{item.Tuesday}</td>
//                 <td>{item.Wednesday}</td>
//                 <td>{item.Thursday}</td>
//                 <td>{item.Friday}</td>
//                 <td>{item.Saturday}</td>
//                 <td>{item.Sunday}</td>

//                 <td>
//                   <div className="d-flex gap-2">
//                     <Button
//                       style={{ backgroundColor: "green" }}
//                       onClick={() => handleOpenBonusModal(item)}
//                     >
//                       Manage Bonus
//                     </Button>

//                     <Button
//                       style={{ backgroundColor: "#663399" }}
//                       onClick={() =>
//                         navigate("/organization/editshift", {
//                           state: { editData: item },
//                         })
//                       }
//                     >
//                       Edit
//                     </Button>

//                     <Button
//                       style={{ backgroundColor: "red" }}
//                       onClick={() =>
//                         api.delete(`/api/office-shifts/${item.id}`)
//                       }
//                     >
//                       Delete
//                     </Button>
//                   </div>
//                 </td>
//               </tr>
//             ))}
//           </tbody>
//         </Table>
//       </Card>

//       {/* ================= BONUS MODAL ================= */}
//       <Modal
//         size="lg"
//         show={showBonusModal}
//         onHide={() => setShowBonusModal(false)}
//       >
//         <Modal.Header closeButton>
//           <Modal.Title>Manage Bonus Rules</Modal.Title>
//         </Modal.Header>

//         <Modal.Body>
//           {/* HEADER */}
//           <div className="d-flex justify-content-between align-items-center mb-3">
//             <h5 className="mb-0">Bonus Rules</h5>

//             <Button onClick={() => setShowAddForm(!showAddForm)}>
//               + Add Rule
//             </Button>
//           </div>

//           {/* ADD FORM */}
//           {showAddForm && (
//             <div className="border p-3 mb-3 bg-light rounded">
//               <Form className="row g-3">
//                 {/* DAY */}
//                 <div className="col-md-2">
//                   <Form.Label>Day</Form.Label>
//                   <Form.Control
//                     type="text"
//                     placeholder="General / Sunday"
//                     value={bonusForm.day}
//                     onChange={(e) =>
//                       setBonusForm({ ...bonusForm, day: e.target.value })
//                     }
//                   />
//                 </div>

//                 {/* RULE NAME */}
//                 <div className="col-md-2">
//                   <Form.Label>Rule Name</Form.Label>
//                   <Form.Control
//                     type="text"
//                     placeholder="e.g. Sun Morning"
//                     value={bonusForm.rule_name}
//                     onChange={(e) =>
//                       setBonusForm({ ...bonusForm, rule_name: e.target.value })
//                     }
//                   />
//                 </div>

//                 {/* FROM */}
//                 <div className="col-md-2">
//                   <Form.Label>From Time</Form.Label>
//                   <Form.Control
//                     type="time"
//                     onChange={(e) =>
//                       setBonusForm({
//                         ...bonusForm,
//                         from_time: e.target.value,
//                       })
//                     }
//                   />
//                 </div>

//                 {/* TO */}
//                 <div className="col-md-2">
//                   <Form.Label>To Time</Form.Label>
//                   <Form.Control
//                     type="time"
//                     onChange={(e) =>
//                       setBonusForm({
//                         ...bonusForm,
//                         to_time: e.target.value,
//                       })
//                     }
//                   />
//                 </div>

//                 {/* BONUS */}
//                 <div className="col-md-2">
//                   <Form.Label>Bonus Time</Form.Label>
//                   <Form.Control
//                     type="time"
//                     onChange={(e) =>
//                       setBonusForm({
//                         ...bonusForm,
//                         bonus_time: e.target.value,
//                       })
//                     }
//                   />
//                 </div>

//                 {/* SAVE */}
//                 <div className="col-md-2 d-flex align-items-end">
//                   <Button onClick={handleSaveBonus} className="w-100">
//                     Save
//                   </Button>
//                 </div>
//               </Form>

//               <small className="text-muted">
//                 Bonus apply hoga jab work time is range ke andar hoga
//               </small>
//             </div>
//           )}

//           {/* RULE TABLE */}
//           <Table className="mb-0 align-middle text-center">
//             <thead
//               style={{
//                 background: "#f8fafc",
//                 fontSize: "13px",
//                 textTransform: "uppercase",
//               }}
//             >
//               <tr>
//                 <th style={{ width: "60px" }}>#</th>
//                 <th style={{ width: "120px" }}>Day</th>
//                 <th>Rule Name</th>
//                 <th style={{ width: "140px" }}>From</th>
//                 <th style={{ width: "140px" }}>To</th>
//                 <th style={{ width: "120px" }}>Bonus</th>
//                 <th style={{ width: "120px" }}>Action</th>
//               </tr>
//             </thead>

//             <tbody>
//               {rules.length === 0 && (
//                 <tr>
//                   <td colSpan="7" className="py-4 text-muted">
//                     🚫 No rules found
//                   </td>
//                 </tr>
//               )}

//               {rules.map((r, i) => (
//                 <tr key={r.id} style={{ fontSize: "14px" }}>
//                   {/* INDEX */}
//                   <td className="fw-medium">{i + 1}</td>

//                   {/* DAY */}
//                   <td>
//                     <span className="badge rounded-pill bg-primary px-3 py-2">
//                       {r.day}
//                     </span>
//                   </td>

//                   {/* RULE NAME */}
//                   <td className="text-start fw-semibold">
//                     {r.rule_name || "-"}
//                   </td>

//                   {/* FROM */}
//                   <td>
//                     <span
//                       style={{
//                         background: "#f1f5f9",
//                         padding: "6px 10px",
//                         borderRadius: "8px",
//                         display: "inline-block",
//                         minWidth: "90px",
//                       }}
//                     >
//                       ⏰ {r.from_time}
//                     </span>
//                   </td>

//                   {/* TO */}
//                   <td>
//                     <span
//                       style={{
//                         background: "#f1f5f9",
//                         padding: "6px 10px",
//                         borderRadius: "8px",
//                         display: "inline-block",
//                         minWidth: "90px",
//                       }}
//                     >
//                       ⏰ {r.to_time}
//                     </span>
//                   </td>

//                   {/* BONUS */}
//                   <td>
//                     <span className="badge rounded-pill bg-success px-3 py-2">
//                       +{r.bonus_time}
//                     </span>
//                   </td>

//                   {/* ACTION */}
//                   <td>
//                     <Button
//                       size="sm"
//                       variant="outline-danger"
//                       onClick={() => handleDeleteRule(r.id)}
//                       style={{ borderRadius: "20px", padding: "4px 12px" }}
//                     >
//                       Delete
//                     </Button>
//                   </td>
//                 </tr>
//               ))}
//             </tbody>
//           </Table>
//         </Modal.Body>
//       </Modal>
//     </section>
//   );
// }

import { useEffect, useState } from "react";
import { Card, Button, Modal, Form, Table } from "react-bootstrap";
import Breadcrumb from "app/components/Breadcrumb";
import { useNavigate } from "react-router-dom";
import api from "app/services/api";

export default function SearchInDataTable() {
  const navigate = useNavigate();

  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState("");

  // BONUS STATES
  const [showBonusModal, setShowBonusModal] = useState(false);
  const [selectedShift, setSelectedShift] = useState(null);
  const [rules, setRules] = useState([]);
  const [showAddForm, setShowAddForm] = useState(false);

  const [bonusForm, setBonusForm] = useState({
    day_type: "General",
    rule_name: "",
    start_time: "",
    end_time: "",
    min_hours: "",
    max_hours: "",
    bonus_time: "",
  });

  // ================= FETCH SHIFTS =================
  useEffect(() => {
    const fetchShifts = async () => {
      try {
        console.log("API CALL 🔥");

        const res = await api.get("/api/office-shifts/manage");

        console.log("DATA:", res.data);

        setUsers(res.data);
      } catch (err) {
        console.error("Error:", err);
      }
    };

    fetchShifts();
  }, []);

  // ================= FETCH RULES =================
  const fetchRules = async (shiftId) => {
    const res = await api.get(`/api/shift-bonus/${shiftId}`);
    setRules(res.data);
  };

  // ================= OPEN MODAL =================
  const handleOpenBonusModal = (shift) => {
    setSelectedShift(shift);
    setShowBonusModal(true);
    fetchRules(shift.id);
  };

  // ================= SAVE RULE =================
  const timeToDecimal = (t) => {
    if (!t) return 0;
    const [h, m] = t.split(":").map(Number);
    return h + m / 60;
  };

  const handleSaveBonus = async () => {
    if (
      !bonusForm.day_type ||
      !bonusForm.min_hours ||
      !bonusForm.max_hours ||
      !bonusForm.bonus_time
    ) {
      alert("All fields required ❌");
      return;
    }

    const min = timeToDecimal(bonusForm.min_hours);
    const max = timeToDecimal(bonusForm.max_hours);

    if (min >= max) {
      alert("Invalid range ❌");
      return;
    }

    try {
      await api.post("/api/shift-bonus", {
        shift_id: selectedShift.id,
        day_type: bonusForm.day_type,
        rule_name: bonusForm.rule_name,
        start_time: bonusForm.start_time,
        end_time: bonusForm.end_time,
        min_hours: min,
        max_hours: max,
        bonus_time: bonusForm.bonus_time,
      });

      fetchRules(selectedShift.id);
      setShowAddForm(false);
    } catch (err) {
      console.error(err);
    }
  };
  // ================= DELETE RULE =================
  const handleDeleteRule = async (id) => {
    if (!window.confirm("Delete rule?")) return;

    await api.delete(`/api/shift-bonus/${id}`);
    fetchRules(selectedShift.id);
  };

  // ================= FILTER =================
  const filteredUsers = users.filter((item) =>
    item.Shift?.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <section>
      <Breadcrumb
        routeSegments={[
          { name: "Dashboard", path: "/" },
          { name: "Office Shift" },
        ]}
      />

      <Card body className="mb-3">
        <div className="d-flex justify-content-between">
          <Button
            style={{ backgroundColor: "#663399", border: "none" }}
            onClick={() => navigate("/organization/ManageShift")}
          >
            Manage Shift
          </Button>
        </div>
      </Card>

      <Card body>
        <div className="d-flex justify-content-between mb-2">
          <h5>Office Shift</h5>

          <input
            type="text"
            placeholder="Search"
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <Table bordered>
          <thead>
            <tr>
              <th>No</th>
              <th>Shift</th>
              <th>Mon</th>
              <th>Tue</th>
              <th>Wed</th>
              <th>Thu</th>
              <th>Fri</th>
              <th>Sat</th>
              <th>Sun</th>
              <th>Action</th>
            </tr>
          </thead>

          <tbody>
            {filteredUsers.map((item, index) => (
              <tr key={item.id}>
                <td>{index + 1}</td>
                <td>{item.Shift}</td>
                <td>{item.Monday}</td>
                <td>{item.Tuesday}</td>
                <td>{item.Wednesday}</td>
                <td>{item.Thursday}</td>
                <td>{item.Friday}</td>
                <td>{item.Saturday}</td>
                <td>{item.Sunday}</td>

                <td>
                  <div className="d-flex gap-2">
                    <Button
                      style={{ backgroundColor: "green" }}
                      onClick={() => handleOpenBonusModal(item)}
                    >
                      Manage Bonus
                    </Button>

                    <Button
                      style={{ backgroundColor: "#663399" }}
                      onClick={() =>
                        navigate("/organization/editshift", {
                          state: { editData: item },
                        })
                      }
                    >
                      Edit
                    </Button>

                    <Button
                      style={{ backgroundColor: "red" }}
                      onClick={() =>
                        api.delete(`/api/office-shifts/${item.id}`)
                      }
                    >
                      Delete
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>

      {/* ================= BONUS MODAL ================= */}
      <Modal
        size="lg"
        show={showBonusModal}
        onHide={() => setShowBonusModal(false)}
      >
        <Modal.Header closeButton>
          <Modal.Title>Manage Bonus Rules</Modal.Title>
        </Modal.Header>

        <Modal.Body>
          {/* HEADER */}
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h5 className="mb-0">Bonus Rules</h5>

            <Button onClick={() => setShowAddForm(!showAddForm)}>
              + Add Rule
            </Button>
          </div>

          {/* ADD FORM */}
          {showAddForm && (
            <div className="border p-3 mb-3 bg-light rounded">
              <Form className="row g-3">
                {/* DAY */}
                {/* TYPE */}
                <div className="col-md-2">
                  <Form.Label>Type</Form.Label>
                  <Form.Select
                    value={bonusForm.day_type}
                    onChange={(e) =>
                      setBonusForm({ ...bonusForm, day_type: e.target.value })
                    }
                  >
                    <option>General</option>
                    <option>Weekoff</option>
                    <option>Night</option>
                  </Form.Select>
                </div>

                {/* RULE NAME */}
                <div className="col-md-2">
                  <Form.Label>Rule Name</Form.Label>
                  <Form.Control
                    type="text"
                    value={bonusForm.rule_name}
                    onChange={(e) =>
                      setBonusForm({ ...bonusForm, rule_name: e.target.value })
                    }
                  />
                </div>
                <div className="col-md-2">
                  <Form.Label>Start Time</Form.Label>
                  <Form.Control
                    type="time"
                    onChange={(e) =>
                      setBonusForm({ ...bonusForm, start_time: e.target.value })
                    }
                  />
                </div>

                {/* END TIME */}
                <div className="col-md-2">
                  <Form.Label>End Time</Form.Label>
                  <Form.Control
                    type="time"
                    onChange={(e) =>
                      setBonusForm({ ...bonusForm, end_time: e.target.value })
                    }
                  />
                </div>

                {/* MIN HOURS */}
                <div className="col-md-2">
                  <Form.Label>Min Hours</Form.Label>
                  <Form.Control
                    type="time"
                    onChange={(e) =>
                      setBonusForm({ ...bonusForm, min_hours: e.target.value })
                    }
                  />
                </div>

                {/* MAX HOURS */}
                <div className="col-md-2">
                  <Form.Label>Max Hours</Form.Label>
                  <Form.Control
                    type="time"
                    onChange={(e) =>
                      setBonusForm({ ...bonusForm, max_hours: e.target.value })
                    }
                  />
                </div>

                {/* BONUS */}
                <div className="col-md-2">
                  <Form.Label>Bonus</Form.Label>
                  <Form.Control
                    type="time"
                    onChange={(e) =>
                      setBonusForm({ ...bonusForm, bonus_time: e.target.value })
                    }
                  />
                </div>

                {/* SAVE */}
                <div className="col-md-2 d-flex align-items-end">
                  <Button onClick={handleSaveBonus} className="w-100">
                    Save
                  </Button>
                </div>
              </Form>

              <small className="text-muted">
                Bonus apply hoga jab work time is range ke andar hoga
              </small>
            </div>
          )}

          {/* RULE TABLE */}

          <Table
            className="mb-0 align-middle text-center"
            style={{
              width: "100%",
              tableLayout: "auto", // 👈 important
            }}
          >
            <thead
              style={{
                background: "#f8fafc",
                fontSize: "11px",
                textTransform: "uppercase",
              }}
            >
              <tr>
                <th>Sr</th>
                <th>Type</th>
                <th>Rule</th>
                <th>Start</th>
                <th>End</th>
                <th>Min</th>
                <th>Max</th>
                <th>Bonus</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {rules.length === 0 && (
                <tr>
                  <td colSpan="9" className="py-3 text-muted">
                    🚫 No rules found
                  </td>
                </tr>
              )}

              {rules.map((r, i) => (
                <tr key={r.id} style={{ fontSize: "12px" }}>
                  <td>{i + 1}</td>

                  {/* TYPE */}
                  <td>
                    <span
                      className="badge rounded-pill px-2 py-1"
                      style={{
                        background:
                          r.day_type === "Night"
                            ? "#111827"
                            : r.day_type === "Weekoff"
                              ? "#6366f1"
                              : "#0ea5e9",
                        fontSize: "10px",
                      }}
                    >
                      {r.day_type}
                    </span>
                  </td>

                  {/* RULE NAME */}
                  <td style={{ wordBreak: "break-word", maxWidth: "120px" }}>
                    {r.rule_name || "-"}
                  </td>

                  {/* START */}
                  <td>
                    <span style={{ fontSize: "11px" }}>
                      {r.start_time || "-"}
                    </span>
                  </td>

                  {/* END */}
                  <td>
                    <span style={{ fontSize: "11px" }}>
                      {r.end_time || "-"}
                    </span>
                  </td>

                  {/* MIN */}
                  <td>{r.min_hours}</td>

                  {/* MAX */}
                  <td>{r.max_hours}</td>

                  {/* BONUS */}
                  <td>
                    <span
                      className="badge bg-success"
                      style={{ fontSize: "10px" }}
                    >
                      +{r.bonus_time}
                    </span>
                  </td>

                  {/* ACTION */}
                  <td>
                    <Button
                      size="sm"
                      variant="outline-danger"
                      onClick={() => handleDeleteRule(r.id)}
                      style={{ fontSize: "10px", padding: "2px 8px" }}
                    >
                      Delete
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Modal.Body>
      </Modal>
    </section>
  );
}
