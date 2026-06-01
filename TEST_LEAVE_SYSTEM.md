# Leave Policy System - Test Cases
## Browser UX + Backend Integration Tests

---

## 🚀 Quick Test Routes

| Test # | Route | Purpose |
|--------|-------|---------|
| 1 | `/organization/leave-policy` | Manage Leave Policies |
| 2 | `/employees` | Bulk Assign Policy to Employees |
| 3 | `/employees/:id/leave` | Employee Apply for Leave |
| 4 | `/hrcal/leave-holiday-manager` | HR View All Leaves |

---

## 📋 TEST CASE 1: Create Leave Policy

### Browser Steps:
1. **Navigate to:** `http://localhost:3000/organization/leave-policy`
2. **Click:** "Add Leave Policy" button
3. **Fill Form:**
   - Title: `Test Manager Policy`
   - Description: `Policy for testing`
4. **Add Leave Components:**
   - Row 1: Type="Medical", Days="20", Paid=✓
   - Row 2: Type="Casual", Days="10", Paid=✓
   - Click "+" to add rows
5. **Click:** "Save" button

### Expected Result:
- ✅ Policy appears in table with title and components
- ✅ Badge shows "Paid" in green

### API Verification:
```bash
curl -X GET http://localhost:5000/api/leave-policy/list \
  -H "Authorization: Bearer YOUR_TOKEN"
```

**Expected Response:**
```json
{
  "success": true,
  "data": [{
    "title": "Test Manager Policy",
    "level": 1,
    "components": [{
      "leave_type": "Medical",
      "allocated_days": 20,
      "is_paid": 1
    }]
  }]
}
```

---

## 📋 TEST CASE 2: Bulk Assign Policy to Employees

### Browser Steps:
1. **Navigate to:** `http://localhost:3000/employees`
2. **Select Employees:** Click checkboxes on 2-3 employees
3. **Click:** "Apply Leave Policy" button (bulk action)
4. **Select Policy:** Choose "Regular Leave" from dropdown
5. **Verify:** Policy details show below (Medical1 15 days, etc.)
6. **Click:** "Apply leave policy" button

### Expected Result:
- ✅ Alert: "Leave policy assigned to X employees ✅"
- ✅ Modal closes

### API Verification:
```bash
curl -X POST http://localhost:5000/api/leave-policy/bulk-assign \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "policy_id": 1,
    "employee_ids": [1, 2, 3],
    "assigned_by": 1
  }'
```

**Expected Response:**
```json
{
  "success": true,
  "message": "Policy assigned to 3 employees",
  "new_assignments": 3,
  "updated": 0
}
```

---

## 📋 TEST CASE 3: Employee Apply for Leave

### Prerequisites:
- Employee must have policy assigned (TEST CASE 2)

### Browser Steps:
1. **Navigate to:** `http://localhost:3000/employees/1`
2. **Click:** "Leave" tab
3. **Click:** "Apply for Leave" button
4. **Verify:** Leave Type dropdown shows available days (e.g., "Medical1 (15 days available)")
5. **Fill Form:**
   - Leave Type: Select "Medical1"
   - Start Date: Tomorrow
   - End Date: Day after tomorrow
   - Total Days: 2
   - Reason: "Doctor appointment"
6. **Click:** "Submit Application"

### Expected Result:
- ✅ Alert: "Leave application submitted successfully"
- ✅ New leave appears in table with "Pending" status

### API Verification:
```bash
# Check employee leave balance before
curl -X GET http://localhost:5000/api/employee/1/leave-balance \
  -H "Authorization: Bearer YOUR_TOKEN"

# Apply for leave
curl -X POST http://localhost:5000/api/leave/apply \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "employee_id": 1,
    "leave_type_id": 1,
    "start_date": "2026-06-01",
    "end_date": "2026-06-02",
    "total_days": 2,
    "leave_reason": "Doctor appointment",
    "company_id": 1,
    "department_id": 1
  }'

# Check balance after (should be 13 days remaining)
curl -X GET http://localhost:5000/api/employee/1/leave-balance \
  -H "Authorization: Bearer YOUR_TOKEN"
```

---

## 📋 TEST CASE 4: HR Approve/Reject Leave

### Browser Steps:
1. **Navigate to:** `http://localhost:3000/hrcal/leave-holiday-manager`
2. **Click:** "Leave Applications" tab
3. **Find:** Pending leave application
4. **Click:** Status dropdown → Select "Approved"
5. **Expected:** Status changes to "Approved" with green badge

### API Verification:
```bash
# Get pending leaves
curl -X GET http://localhost:5000/api/leaves/pending \
  -H "Authorization: Bearer YOUR_TOKEN"

# Update leave status
curl -X PUT http://localhost:5000/api/leave/update-status/1 \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "status": "approved",
    "remarks": "Approved by manager"
  }'
```

---

## 📋 TEST CASE 5: Insufficient Balance Check

### Browser Steps:
1. **Navigate to:** `http://localhost:3000/employees/1`
2. **Click:** "Leave" tab
3. **Check:** Available days (e.g., "Casual (3 days available)")
4. **Click:** "Apply for Leave"
5. **Try to apply:** 5 days when only 3 available
6. **Submit**

### Expected Result:
- ❌ Alert: "Insufficient leave balance. Remaining: 3 days"
- Leave NOT created

### API Verification:
```bash
curl -X POST http://localhost:5000/api/leave/apply \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "employee_id": 1,
    "leave_type_id": 2,
    "start_date": "2026-06-01",
    "end_date": "2026-06-05",
    "total_days": 5,
    "leave_reason": "Test"
  }'
```

**Expected Response:**
```json
{
  "success": false,
  "message": "Insufficient leave balance. Remaining: 3 days"
}
```

---

## 📋 TEST CASE 6: Policy Level Hierarchy

### Browser Steps:
1. **Navigate to:** `http://localhost:3000/organization/leave-policy`
2. **Create Multiple Policies:**
   - Level 1: "Regular" - Medical(15), Casual(5)
   - Level 2: "Manager" - Medical(20), Casual(10)
   - Level 3: "Senior" - Medical(25), Casual(15)
3. **Verify:** Policies sorted by level in table

### API Verification:
```bash
curl -X GET http://localhost:5000/api/leave-policy/list \
  -H "Authorization: Bearer YOUR_TOKEN"
```

**Expected:** Policies ordered by level (1, 2, 3)

---

## 🔧 Automated Test Script (Node.js)

Create file: `test/leave-system.test.js`

```javascript
const axios = require('axios');

const API_BASE = 'http://localhost:5000/api';
const TOKEN = 'YOUR_AUTH_TOKEN';

const api = axios.create({
  baseURL: API_BASE,
  headers: { Authorization: `Bearer ${TOKEN}` }
});

// Test Suite
async function runTests() {
  console.log('🧪 Starting Leave System Tests...\n');
  
  try {
    // TEST 1: Get Leave Policies
    console.log('TEST 1: Get Leave Policies');
    const policies = await api.get('/leave-policy/list');
    console.log('✅ Policies:', policies.data.data.length, 'found');
    
    // TEST 2: Bulk Assign
    console.log('\nTEST 2: Bulk Assign Policy');
    const assign = await api.post('/leave-policy/bulk-assign', {
      policy_id: 1,
      employee_ids: [1],
      assigned_by: 1
    });
    console.log('✅ Assigned:', assign.data.message);
    
    // TEST 3: Check Employee Balance
    console.log('\nTEST 3: Employee Leave Balance');
    const balance = await api.get('/employee/1/leave-balance');
    console.log('✅ Balance:', balance.data.data);
    
    // TEST 4: Apply for Leave
    console.log('\nTEST 4: Apply for Leave');
    const apply = await api.post('/leave/apply', {
      employee_id: 1,
      leave_type_id: 1,
      start_date: '2026-06-01',
      end_date: '2026-06-02',
      total_days: 2,
      leave_reason: 'Test leave',
      company_id: 1,
      department_id: 1
    });
    console.log('✅ Applied:', apply.data.message);
    
    console.log('\n✅ All Tests Passed!');
  } catch (err) {
    console.error('\n❌ Test Failed:', err.response?.data || err.message);
  }
}

runTests();
```

**Run with:**
```bash
cd test
npm init -y
npm install axios
node leave-system.test.js
```

---

## 🎯 Quick Verification Checklist

- [ ] Can create leave policy with multiple leave types
- [ ] Policy shows correct allocated days and paid status
- [ ] Can bulk assign policy to multiple employees
- [ ] Employee sees their available leave balance
- [ ] Can apply for leave within available balance
- [ ] System blocks leave application if insufficient balance
- [ ] HR can view and approve/reject leaves
- [ ] Leave balance updates after approval

---

## 🐛 Debug Commands

```bash
# Check if tables exist
mysql -u root -p -e "USE dzmbjxtk_yashvantengg; SHOW TABLES LIKE '%leave%';"

# View employee leave balance
mysql -u root -p -e "USE dzmbjxtk_yashvantengg; SELECT employee_id, leave_type_detail FROM employee_leave_type_details LIMIT 1;"

# View all policies
mysql -u root -p -e "USE dzmbjxtk_yashvantengg; SELECT * FROM leave_policies;"

# Check backend logs
tail -f server/logs/error.log
```

---

**Last Updated:** 2026-05-30
**Version:** 1.0
