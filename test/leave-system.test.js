/**
 * Leave Policy System - Automated Browser + Backend Tests
 * Run with: node leave-system.test.js
 * 
 * Prerequisites:
 * 1. Backend server running on localhost:5000
 * 2. Frontend running on localhost:3000
 * 3. Valid JWT token (login and copy from browser storage)
 */

const axios = require('axios');
const { exec } = require('child_process');
const util = require('util');
const execPromise = util.promisify(exec);

// CONFIGURATION
const CONFIG = {
  API_BASE: 'http://localhost:5000/api',
  FRONTEND_URL: 'http://localhost:3000',
  // Get this from browser localStorage after login
  AUTH_TOKEN: process.env.AUTH_TOKEN || 'YOUR_TOKEN_HERE',
  TEST_EMPLOYEE_ID: 1,
  TEST_POLICY_ID: 1
};

// Colored console output
const colors = {
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  reset: '\x1b[0m'
};

const log = {
  success: (msg) => console.log(`${colors.green}✅ ${msg}${colors.reset}`),
  error: (msg) => console.log(`${colors.red}❌ ${msg}${colors.reset}`),
  info: (msg) => console.log(`${colors.blue}ℹ️  ${msg}${colors.reset}`),
  warn: (msg) => console.log(`${colors.yellow}⚠️  ${msg}${colors.reset}`),
  route: (route) => console.log(`${colors.yellow}🌐 Route: ${CONFIG.FRONTEND_URL}${route}${colors.reset}`)
};

// API Client
const api = axios.create({
  baseURL: CONFIG.API_BASE,
  headers: {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${CONFIG.AUTH_TOKEN}`
  },
  timeout: 10000
});

// Test Results
const results = {
  passed: 0,
  failed: 0,
  tests: []
};

async function test(name, fn) {
  try {
    await fn();
    results.passed++;
    results.tests.push({ name, status: 'PASSED' });
    log.success(name);
  } catch (err) {
    results.failed++;
    results.tests.push({ name, status: 'FAILED', error: err.message });
    log.error(`${name}: ${err.message}`);
  }
}

// ==================== TEST CASES ====================

// TEST 1: API Health Check
async function testAPIHealth() {
  log.info('Testing API Health...');
  const res = await api.get('/leave-policy/list');
  if (!res.data.success) throw new Error('API not responding');
}

// TEST 2: Get Leave Policies
async function testGetPolicies() {
  log.route('/organization/leave-policy');
  const res = await api.get('/leave-policy/list');
  if (!res.data.success) throw new Error('Failed to fetch policies');
  if (!Array.isArray(res.data.data)) throw new Error('Invalid data format');
  log.info(`Found ${res.data.data.length} policies`);
}

// TEST 3: Get Leave Types
async function testGetLeaveTypes() {
  const res = await api.get('/leave-types');
  if (!res.data.success) throw new Error('Failed to fetch leave types');
  log.info(`Found ${res.data.data.length} leave types`);
}

// TEST 4: Create Leave Policy
async function testCreatePolicy() {
  log.route('/organization/leave-policy (Add Policy)');
  const payload = {
    title: `Test Policy ${Date.now()}`,
    description: 'Automated test policy',
    level: 1,
    components: [
      { leave_type_id: 1, allocated_days: 10, is_paid: 1 },
      { leave_type_id: 2, allocated_days: 5, is_paid: 1 }
    ]
  };
  
  const res = await api.post('/leave-policy/create', payload);
  if (!res.data.success) throw new Error('Failed to create policy');
  if (!res.data.policy_id) throw new Error('No policy ID returned');
  
  // Store for cleanup
  global.createdPolicyId = res.data.policy_id;
  log.info(`Created policy ID: ${res.data.policy_id}`);
}

// TEST 5: Get Single Policy
async function testGetSinglePolicy() {
  const res = await api.get(`/leave-policy/${CONFIG.TEST_POLICY_ID}`);
  if (!res.data.success) throw new Error('Failed to fetch single policy');
  if (!res.data.data.components) throw new Error('Policy has no components');
  log.info(`Policy has ${res.data.data.components.length} components`);
}

// TEST 6: Employee Leave Balance
async function testEmployeeBalance() {
  log.route(`/employees/${CONFIG.TEST_EMPLOYEE_ID}/leave`);
  const res = await api.get(`/employee/${CONFIG.TEST_EMPLOYEE_ID}/leave-balance`);
  if (!res.data.success) throw new Error('Failed to fetch balance');
  log.info(`Balance entries: ${res.data.data.length}`);
}

// TEST 7: Employee Policy Assignment
async function testEmployeePolicy() {
  const res = await api.get(`/employee/${CONFIG.TEST_EMPLOYEE_ID}/policy`);
  if (!res.data.success) throw new Error('Failed to fetch employee policy');
  log.info(`Has policy: ${res.data.has_policy}`);
}

// TEST 8: Bulk Assign Policy (If no policy assigned)
async function testBulkAssign() {
  log.route('/employees (Bulk Assign)');
  
  // Check current policy first
  const checkRes = await api.get(`/employee/${CONFIG.TEST_EMPLOYEE_ID}/policy`);
  
  if (checkRes.data.has_policy) {
    log.warn('Employee already has policy, skipping bulk assign');
    return;
  }
  
  const payload = {
    policy_id: CONFIG.TEST_POLICY_ID,
    employee_ids: [CONFIG.TEST_EMPLOYEE_ID],
    assigned_by: 1
  };
  
  const res = await api.post('/leave-policy/bulk-assign', payload);
  if (!res.data.success) throw new Error('Bulk assign failed: ' + res.data.message);
  log.info(`Assigned to ${res.data.new_assignments + res.data.updated} employees`);
}

// TEST 9: Apply for Leave
async function testApplyLeave() {
  log.route(`/employees/${CONFIG.TEST_EMPLOYEE_ID}/leave (Apply)`);
  
  // Get balance first
  const balanceRes = await api.get(`/employee/${CONFIG.TEST_EMPLOYEE_ID}/leave-balance`);
  if (balanceRes.data.data.length === 0) {
    log.warn('No leave balance available, skipping apply test');
    return;
  }
  
  const leaveType = balanceRes.data.data[0];
  log.info(`Using leave type: ${leaveType.leave_type} (${leaveType.remaining_allocated_day} days)`);
  
  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const dayAfter = new Date(today);
  dayAfter.setDate(dayAfter.getDate() + 2);
  
  const payload = {
    employee_id: CONFIG.TEST_EMPLOYEE_ID,
    leave_type_id: leaveType.leave_type_id,
    start_date: tomorrow.toISOString().split('T')[0],
    end_date: dayAfter.toISOString().split('T')[0],
    total_days: 2,
    leave_reason: 'Automated test leave application',
    company_id: 1,
    department_id: 1
  };
  
  const res = await api.post('/leave/apply', payload);
  if (!res.data.success) throw new Error('Apply leave failed: ' + res.data.message);
  global.createdLeaveId = res.data.id;
  log.info(`Created leave ID: ${res.data.id}`);
}

// TEST 10: Insufficient Balance Check
async function testInsufficientBalance() {
  log.info('Testing insufficient balance protection...');
  
  const balanceRes = await api.get(`/employee/${CONFIG.TEST_EMPLOYEE_ID}/leave-balance`);
  if (balanceRes.data.data.length === 0) {
    log.warn('No leave balance, skipping test');
    return;
  }
  
  const leaveType = balanceRes.data.data[0];
  const availableDays = leaveType.remaining_allocated_day;
  
  // Try to apply more days than available
  const today = new Date();
  const future = new Date(today);
  future.setDate(future.getDate() + availableDays + 5);
  
  const payload = {
    employee_id: CONFIG.TEST_EMPLOYEE_ID,
    leave_type_id: leaveType.leave_type_id,
    start_date: today.toISOString().split('T')[0],
    end_date: future.toISOString().split('T')[0],
    total_days: availableDays + 5, // More than available
    leave_reason: 'Should fail - insufficient balance',
    company_id: 1,
    department_id: 1
  };
  
  try {
    await api.post('/leave/apply', payload);
    throw new Error('Should have failed with insufficient balance');
  } catch (err) {
    if (err.response?.data?.message?.includes('Insufficient')) {
      log.success('Correctly blocked excess leave application');
    } else {
      throw err;
    }
  }
}

// TEST 11: Get Employee Leaves
async function testGetEmployeeLeaves() {
  const res = await api.get(`/employee/${CONFIG.TEST_EMPLOYEE_ID}/leaves`);
  if (!res.data.success) throw new Error('Failed to fetch employee leaves');
  log.info(`Employee has ${res.data.data.length} leave records`);
}

// ==================== MAIN TEST RUNNER ====================

async function runTests() {
  console.log('\n');
  console.log('╔════════════════════════════════════════════════════════╗');
  console.log('║     LEAVE POLICY SYSTEM - AUTOMATED TEST SUITE        ║');
  console.log('╚════════════════════════════════════════════════════════╝');
  console.log('\n');
  
  log.info(`API Base: ${CONFIG.API_BASE}`);
  log.info(`Frontend: ${CONFIG.FRONTEND_URL}`);
  log.info(`Test Employee: ${CONFIG.TEST_EMPLOYEE_ID}`);
  console.log('\n');
  
  const startTime = Date.now();
  
  try {
    // Connection Tests
    await test('1. API Health Check', testAPIHealth);
    await test('2. Get Leave Policies', testGetPolicies);
    await test('3. Get Leave Types', testGetLeaveTypes);
    
    // Policy CRUD Tests
    await test('4. Create Leave Policy', testCreatePolicy);
    await test('5. Get Single Policy', testGetSinglePolicy);
    
    // Employee Tests
    await test('6. Employee Leave Balance', testEmployeeBalance);
    await test('7. Employee Policy Assignment', testEmployeePolicy);
    await test('8. Bulk Assign Policy', testBulkAssign);
    
    // Leave Application Tests
    await test('9. Apply for Leave', testApplyLeave);
    await test('10. Insufficient Balance Check', testInsufficientBalance);
    await test('11. Get Employee Leaves', testGetEmployeeLeaves);
    
  } catch (err) {
    log.error(`Test suite error: ${err.message}`);
  }
  
  // Print Summary
  const duration = Date.now() - startTime;
  console.log('\n');
  console.log('╔════════════════════════════════════════════════════════╗');
  console.log('║                    TEST SUMMARY                        ║');
  console.log('╠════════════════════════════════════════════════════════╣');
  console.log(`║  Total Tests:  ${String(results.passed + results.failed).padStart(3)}                              ║`);
  console.log(`║  ✅ Passed:    ${String(results.passed).padStart(3)}                              ║`);
  console.log(`║  ❌ Failed:    ${String(results.failed).padStart(3)}                              ║`);
  console.log(`║  ⏱️  Duration: ${String(duration + 'ms').padStart(6)}                          ║`);
  console.log('╚════════════════════════════════════════════════════════╝');
  console.log('\n');
  
  // Print Routes for Manual Testing
  console.log('🌐 Manual Testing Routes:');
  console.log('─────────────────────────────────────────────────────────');
  log.route('/organization/leave-policy');
  log.route('/employees');
  log.route(`/employees/${CONFIG.TEST_EMPLOYEE_ID}/leave`);
  log.route('/hrcal/leave-holiday-manager');
  console.log('\n');
  
  // Print Failed Tests
  if (results.failed > 0) {
    console.log('❌ Failed Tests:');
    results.tests
      .filter(t => t.status === 'FAILED')
      .forEach(t => console.log(`   - ${t.name}: ${t.error}`));
    console.log('\n');
  }
  
  process.exit(results.failed > 0 ? 1 : 0);
}

// Handle uncaught errors
process.on('unhandledRejection', (err) => {
  log.error(`Unhandled error: ${err.message}`);
  process.exit(1);
});

// Run tests
runTests();
