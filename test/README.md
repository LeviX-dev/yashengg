# Leave System Test Suite - How to Run

## 🎯 Quick Start (Choose One Method)

### Method 1: Browser-Based Test (Easiest)
**Best for:** Manual UX testing with visual feedback

1. **Open the test file in browser:**
   ```
   Double-click: test/browser-test.html
   Or drag it into browser window
   ```

2. **Configure:**
   - Backend API URL: `http://localhost:5000/api`
   - Frontend URL: `http://localhost:3000`
   - Auth Token: Login to your app → Open DevTools → Application → Local Storage → Copy token
   - Employee ID: Test employee (e.g., 1)

3. **Run Tests:**
   - Click individual "Run API Test" buttons
   - Or click "Run All API Tests" at bottom
   - Click route links to open pages for manual testing

---

### Method 2: Automated Node.js Test
**Best for:** CI/CD, regression testing

1. **Install dependencies:**
   ```bash
   cd test
   npm init -y
   npm install axios
   ```

2. **Set auth token:**
   ```bash
   # Windows
   set AUTH_TOKEN=your_token_here
   
   # Or edit leave-system.test.js and set CONFIG.AUTH_TOKEN
   ```

3. **Run tests:**
   ```bash
   node leave-system.test.js
   ```

---

### Method 3: Manual API Testing with curl
**Best for:** Quick backend verification

```bash
# 1. Get Leave Policies
curl -X GET http://localhost:5000/api/leave-policy/list \
  -H "Authorization: Bearer YOUR_TOKEN"

# 2. Bulk Assign Policy
curl -X POST http://localhost:5000/api/leave-policy/bulk-assign \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "policy_id": 1,
    "employee_ids": [1, 2, 3],
    "assigned_by": 1
  }'

# 3. Check Employee Balance
curl -X GET http://localhost:5000/api/employee/1/leave-balance \
  -H "Authorization: Bearer YOUR_TOKEN"

# 4. Apply for Leave
curl -X POST http://localhost:5000/api/leave/apply \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "employee_id": 1,
    "leave_type_id": 1,
    "start_date": "2026-06-01",
    "end_date": "2026-06-02",
    "total_days": 2,
    "leave_reason": "Test",
    "company_id": 1,
    "department_id": 1
  }'
```

---

## 📋 Test Routes Reference

| Test | Browser Route | API Endpoint |
|------|--------------|--------------|
| View Policies | `/organization/leave-policy` | `GET /api/leave-policy/list` |
| Create Policy | `/organization/leave-policy` | `POST /api/leave-policy/create` |
| Bulk Assign | `/employees` | `POST /api/leave-policy/bulk-assign` |
| Apply Leave | `/employees/:id/leave` | `POST /api/leave/apply` |
| HR Approval | `/hrcal/leave-holiday-manager` | `PUT /api/leave/update-status/:id` |

---

## 🔧 Prerequisites

1. **Backend running:** `npm run dev` or `node server/index.js`
2. **Frontend running:** `npm start`
3. **Database tables created:** Run `create_leave_policy_tables.sql`
4. **Logged in user:** To get auth token

---

## 🐛 Troubleshooting

| Issue | Solution |
|-------|----------|
| "401 Unauthorized" | Check auth token is valid and not expired |
| "Cannot connect" | Verify backend is running on port 5000 |
| "Table doesn't exist" | Run SQL scripts to create tables |
| "Policy has no components" | Create policy with leave types first |
| CORS errors | Ensure backend has CORS enabled |

---

## 📊 Test Coverage

### ✅ Covered Tests:
- [x] Create leave policy with components
- [x] View all policies
- [x] Bulk assign policy to employees
- [x] Employee leave balance check
- [x] Apply for leave
- [x] Insufficient balance protection
- [x] Leave application status tracking

### 📝 Manual Tests Needed:
- Policy edit/update
- Policy delete
- Leave approval/rejection by HR
- Leave calendar view
- Payslip generation with leave deduction

---

## 🎨 Browser Test Features

The `browser-test.html` includes:
- ✅ Interactive test cards with steps
- ✅ One-click API test execution
- ✅ Quick access routes to pages
- ✅ Visual pass/fail indicators
- ✅ Real-time test summary
- ✅ Configurable endpoints

---

**Start testing:** Open `browser-test.html` in your browser!
