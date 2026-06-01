# Monthly Payslip & Leave Policy - Testing Guide

## Pre-Test Database Verification

Run these SQL queries to verify data exists:

```sql
-- 1. Check employees with salary data
SELECT id, first_name, last_name, staff_id, 
       COALESCE(total_gross, gross_salary, basic_salary, 0) as monthly_gross
FROM employees 
WHERE is_active = 1 
LIMIT 5;

-- 2. Check leave types exist
SELECT * FROM leave_types;

-- 3. Check employees have leave balance assigned
SELECT employee_id, leave_type_detail 
FROM employee_leave_type_details 
LIMIT 3;

-- 4. Check attendance records for a month
SELECT employee_id, attendance_date, attendance_status 
FROM attendances 
WHERE MONTH(attendance_date) = 5 AND YEAR(attendance_date) = 2026
LIMIT 10;
```

---

## Browser Testing Steps

### Step 1: Test Monthly Payslips Page

1. **Navigate to**: `http://localhost:3000/monthly-payslips`

2. **Test Available Employees Endpoint**:
   - Open Browser DevTools (F12) → Network tab
   - Select Month = 5, Year = 2026
   - Check API call: `GET /api/payslips/available-employees?month=5&year=2026`
   - Expected: Returns employees with salary > 0

3. **Test Preview**:
   - Select an employee
   - Click "Preview"
   - Check API call: `GET /api/payslips/preview?employee_id=X&month=5&year=2026`
   - Expected: Returns salary calculation with present days

4. **Test Generate Payslip**:
   - Check employee
   - Click "Generate Selected"
   - Check API call: `POST /api/payslips/generate`
   - Expected: Payslip created, returns success

5. **Verify in Database**:
   ```sql
   SELECT * FROM payslips WHERE month_year = '2026-05' LIMIT 5;
   ```

---

### Step 2: Test Leave Policy

1. **Navigate to**: Organization → Leave Policy

2. **Test List Endpoint**:
   - Check API call: `GET /api/leave-policy/list`
   - Expected: Returns leave types (Medical1, Casual, Others, Maternal)

3. **Test Assign Policy to Employee**:
   - Select an employee
   - Check their current leave balance
   - API: `GET /api/employee/{id}/leave-balance`

---

### Step 3: Test Employee Leave Application

1. **Navigate to**: Employees → [Select Employee] → Leave tab

2. **Test View Leaves**:
   - API: `GET /api/employee/{id}/leaves`
   - Expected: Shows leave applications

3. **Test Apply for Leave** (via API test or form):
   ```javascript
   // Test in browser console
   fetch('/api/leave/apply', {
     method: 'POST',
     headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + localStorage.getItem('token') },
     body: JSON.stringify({
       employee_id: 2,
       leave_type_id: 2,  -- Casual
       start_date: '2026-05-20',
       end_date: '2026-05-21',
       total_days: 2,
       leave_reason: 'Family function',
       company_id: 11,
       department_id: 16
     })
   })
   ```

---

### Step 4: Test Leave Approval & Payslip Integration

1. **Get Pending Leaves** (Admin):
   - API: `GET /api/leaves/pending`
   - Expected: Shows pending leave applications

2. **Approve Leave**:
   ```javascript
   fetch('/api/leave/{leave_id}/status', {
     method: 'PUT',
     headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + localStorage.getItem('token') },
     body: JSON.stringify({
       status: 'approved',
       remarks: 'Approved by manager'
     })
   })
   ```

3. **Verify Attendance Created**:
   ```sql
   SELECT * FROM attendances 
   WHERE employee_id = 2 
     AND attendance_date BETWEEN '2026-05-20' AND '2026-05-21';
   -- Should show attendance_status = 'leave'
   ```

4. **Regenerate Payslip**:
   - Go to Monthly Payslips
   - Delete existing payslip for May 2026
   - Regenerate
   - The approved leave days should now count as present days

---

## API Test URLs (Copy-Paste)

```bash
# 1. Get available employees for payslip
curl "http://localhost:5000/api/payslips/available-employees?month=5&year=2026"

# 2. Preview payslip
curl "http://localhost:5000/api/payslips/preview?employee_id=2&month=5&year=2026"

# 3. Get leave policies
curl "http://localhost:5000/api/leave-policy/list"

# 4. Get employee leave balance
curl "http://localhost:5000/api/employee/2/leave-balance"

# 5. Get pending leaves (admin)
curl "http://localhost:5000/api/leaves/pending"
```

---

## Expected Data Flow

```
1. Employee has salary: basic_salary = 15000
2. Employee worked 20 days + 2 approved leave days
3. Present days counted: 22 (present + leave both count)
4. Per day rate: 15000 / 30 = 500
5. Payable gross: 500 * 22 = 11000
6. Deductions applied on pro-rated basis
7. Net salary calculated and saved
```

---

## Troubleshooting

### Issue: "Employee has no monthly salary configured"
- Check: `SELECT basic_salary, gross_salary, total_gross FROM employees WHERE id = X;`
- Fix: Update employee with salary values

### Issue: "No available employees"
- Check: Employee already has payslip for that month
- Check: Employee has salary = 0

### Issue: Leave not counting as present
- Check: Attendance records exist with status = 'leave'
- SQL: `SELECT * FROM attendances WHERE employee_id = X AND attendance_date = 'YYYY-MM-DD';`

### Issue: API returns 401 Unauthorized
- Check: User is logged in (token in localStorage)
- Check: Token not expired
