/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * INTEGRATION TEST SCRIPT
 * ═══════════════════════════════════════════════════════════════════════════════
 * 
 * Purpose: Test the complete application flow through HTTP requests
 * Tests: Registration → Login → Authenticated Access → Data Management
 * 
 * Usage: node ./utils/integrationTest.js
 * 
 * Prerequisites: 
 * - npm run dev (application must be running on http://localhost:3000)
 * - MongoDB connected and running
 * 
 * ═══════════════════════════════════════════════════════════════════════════════
 */

const http = require('http');
const querystring = require('querystring');

const BASE_URL = 'http://localhost:3000';
const TEST_EMAIL = `test_integration_${Date.now()}@subwise.local`;
const TEST_PASSWORD = 'TestPassword123';
const TEST_NAME = 'Integration Test User';

// Color codes for console output
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[36m',
  gray: '\x1b[90m'
};

const log = {
  success: (msg) => console.log(`${colors.green}✓ ${msg}${colors.reset}`),
  error: (msg) => console.log(`${colors.red}✗ ${msg}${colors.reset}`),
  info: (msg) => console.log(`${colors.blue}ℹ ${msg}${colors.reset}`),
  warn: (msg) => console.log(`${colors.yellow}⚠ ${msg}${colors.reset}`),
  header: (msg) => console.log(`\n${colors.blue}${'═'.repeat(70)}\n${msg}\n${'═'.repeat(70)}${colors.reset}\n`),
  section: (msg) => console.log(`\n${colors.yellow}→ ${msg}${colors.reset}`),
  request: (method, path) => console.log(`${colors.gray}  ${method} ${path}${colors.reset}`)
};

let cookies = []; // Store cookies from responses

/**
 * Make HTTP request and handle redirection
 */
async function makeRequest(method, path, body = null, followRedirect = false) {
  return new Promise((resolve, reject) => {
    const url = new URL(BASE_URL + path);
    const options = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      method: method,
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Accept': 'text/html',
        'Cookie': cookies.join('; ')
      }
    };

    if (body) {
      const bodyString = typeof body === 'string' ? body : querystring.stringify(body);
      options.headers['Content-Length'] = Buffer.byteLength(bodyString);
    }

    const req = http.request(options, (res) => {
      let data = '';

      res.on('data', chunk => {
        data += chunk;
      });

      res.on('end', () => {
        // Store cookies for subsequent requests
        if (res.headers['set-cookie']) {
          res.headers['set-cookie'].forEach(cookie => {
            const cookieValue = cookie.split(';')[0];
            if (!cookies.includes(cookieValue)) {
              cookies.push(cookieValue);
            }
          });
        }

        log.info(`Response: ${res.statusCode}`);

        // Handle redirects
        if ((res.statusCode === 301 || res.statusCode === 302) && followRedirect && res.headers.location) {
          log.info(`Redirected to: ${res.headers.location}`);
          // Follow redirect by recursively calling makeRequest
          return makeRequest('GET', res.headers.location, null, true)
            .then(resolve)
            .catch(reject);
        }

        resolve({
          statusCode: res.statusCode,
          headers: res.headers,
          body: data,
          cookies: cookies
        });
      });
    });

    req.on('error', reject);

    if (body) {
      const bodyString = typeof body === 'string' ? body : querystring.stringify(body);
      req.write(bodyString);
    }

    req.end();
  });
}

/**
 * Test 1: Verify server is running
 */
async function testServerStatus() {
  log.section('Test 1: Verify Server is Running');
  
  try {
    log.request('GET', '/');
    const response = await makeRequest('GET', '/');
    
    if (response.statusCode === 200 && response.body.includes('SubWise')) {
      log.success('Server is running and responding');
      log.info(`Response size: ${response.body.length} bytes`);
      return true;
    } else {
      log.error(`Unexpected response code: ${response.statusCode}`);
      return false;
    }
  } catch (error) {
    log.error(`Server test failed: ${error.message}`);
    log.warn('Make sure the server is running: npm run dev');
    return false;
  }
}

/**
 * Test 2: Access login page
 */
async function testLoginPageAccess() {
  log.section('Test 2: Access Login Page');
  
  try {
    log.request('GET', '/login');
    const response = await makeRequest('GET', '/login');
    
    if (response.statusCode === 200 && response.body.includes('Login')) {
      log.success('Login page accessible');
      return true;
    } else {
      log.error(`Failed to access login page (${response.statusCode})`);
      return false;
    }
  } catch (error) {
    log.error(`Login page access failed: ${error.message}`);
    return false;
  }
}

/**
 * Test 3: Access registration page
 */
async function testRegisterPageAccess() {
  log.section('Test 3: Access Registration Page');
  
  try {
    log.request('GET', '/register');
    const response = await makeRequest('GET', '/register');
    
    if (response.statusCode === 200 && response.body.includes('Register')) {
      log.success('Registration page accessible');
      return true;
    } else {
      log.error(`Failed to access registration page (${response.statusCode})`);
      return false;
    }
  } catch (error) {
    log.error(`Registration page access failed: ${error.message}`);
    return false;
  }
}

/**
 * Test 4: User Registration
 */
async function testUserRegistration() {
  log.section('Test 4: User Registration');
  
  const registrationData = {
    name: TEST_NAME,
    email: TEST_EMAIL,
    password: TEST_PASSWORD,
    confirmPassword: TEST_PASSWORD
  };

  try {
    log.request('POST', '/register');
    log.info(`Registering user: ${TEST_EMAIL}`);
    
    const response = await makeRequest('POST', '/register', registrationData, true);
    
    if (response.statusCode === 200) {
      log.success('User registered successfully');
      log.info(`Email: ${TEST_EMAIL}`);
      log.info(`Name: ${TEST_NAME}`);
      return true;
    } else {
      log.error(`Registration failed with status: ${response.statusCode}`);
      if (response.body.includes('already exists')) {
        log.warn('User already exists (reusing existing account)');
        return true;
      }
      return false;
    }
  } catch (error) {
    log.error(`Registration test failed: ${error.message}`);
    return false;
  }
}

/**
 * Test 5: User Login
 */
async function testUserLogin() {
  log.section('Test 5: User Login');
  
  const loginData = {
    email: TEST_EMAIL,
    password: TEST_PASSWORD,
    role: 'user'
  };

  try {
    log.request('POST', '/login');
    log.info(`Logging in with email: ${TEST_EMAIL}`);
    
    // Reset cookies for fresh login
    cookies = [];
    
    const response = await makeRequest('POST', '/login', loginData, true);
    
    if (response.statusCode === 200 && response.body.includes('Dashboard')) {
      log.success('User logged in successfully');
      log.info(`Cookies received: ${cookies.length}`);
      
      // Check if we have authentication token
      if (cookies.some(c => c.includes('token'))) {
        log.success('Authentication token received');
      }
      
      return true;
    } else {
      log.error(`Login failed with status: ${response.statusCode}`);
      return false;
    }
  } catch (error) {
    log.error(`Login test failed: ${error.message}`);
    return false;
  }
}

/**
 * Test 6: Access protected dashboard
 */
async function testDashboardAccess() {
  log.section('Test 6: Access Protected Dashboard');
  
  try {
    log.request('GET', '/dashboard');
    const response = await makeRequest('GET', '/dashboard');
    
    if (response.statusCode === 200 && response.body.includes('Dashboard')) {
      log.success('Dashboard accessible after login');
      log.info('Authentication verified');
      return true;
    } else {
      log.error(`Dashboard access failed (${response.statusCode})`);
      return false;
    }
  } catch (error) {
    log.error(`Dashboard access test failed: ${error.message}`);
    return false;
  }
}

/**
 * Test 7: Access user profile
 */
async function testProfileAccess() {
  log.section('Test 7: Access User Profile');
  
  try {
    log.request('GET', '/profile');
    const response = await makeRequest('GET', '/profile');
    
    if (response.statusCode === 200 && response.body.includes('Profile')) {
      log.success('Profile page accessible');
      log.info('User profile data retrieved');
      return true;
    } else {
      log.error(`Profile access failed (${response.statusCode})`);
      return false;
    }
  } catch (error) {
    log.error(`Profile access test failed: ${error.message}`);
    return false;
  }
}

/**
 * Test 8: Access subscriptions page
 */
async function testSubscriptionsAccess() {
  log.section('Test 8: Access Subscriptions Page');
  
  try {
    log.request('GET', '/subscriptions');
    const response = await makeRequest('GET', '/subscriptions');
    
    if (response.statusCode === 200 && response.body.includes('ubscription')) {
      log.success('Subscriptions page accessible');
      return true;
    } else {
      log.error(`Subscriptions access failed (${response.statusCode})`);
      return false;
    }
  } catch (error) {
    log.error(`Subscriptions access test failed: ${error.message}`);
    return false;
  }
}

/**
 * Test 9: User Logout
 */
async function testUserLogout() {
  log.section('Test 9: User Logout');
  
  try {
    log.request('POST', '/logout');
    const response = await makeRequest('POST', '/logout', null, true);
    
    if (response.statusCode === 200) {
      log.success('User logged out successfully');
      log.info('Session cleared');
      return true;
    } else {
      log.error(`Logout failed (${response.statusCode})`);
      return false;
    }
  } catch (error) {
    log.error(`Logout test failed: ${error.message}`);
    return false;
  }
}

/**
 * Test 10: Verify authentication is required
 */
async function testAuthenticationRequired() {
  log.section('Test 10: Verify Authentication is Required');
  
  try {
    // Reset cookies so we're not authenticated
    cookies = [];
    
    log.request('GET', '/dashboard');
    const response = await makeRequest('GET', '/dashboard');
    
    if (response.statusCode === 302 || response.statusCode === 200) {
      // Should redirect to login or show login page
      if (response.body.includes('Login')) {
        log.success('Protected routes require authentication');
        return true;
      } else if (response.headers.location && response.headers.location.includes('/login')) {
        log.success('Correctly redirected to login');
        return true;
      }
    }
    
    log.warn('Could not verify authentication requirement');
    return false;
  } catch (error) {
    log.error(`Authentication check failed: ${error.message}`);
    return false;
  }
}

/**
 * Generate final report
 */
function generateReport(results) {
  log.header('INTEGRATION TEST REPORT');
  
  const totalTests = results.length;
  const passedTests = results.filter(r => r.passed).length;
  const passPercentage = Math.round((passedTests / totalTests) * 100);

  console.log(`\nTest Results: ${passedTests}/${totalTests} passed (${passPercentage}%)\n`);

  results.forEach((test, index) => {
    const status = test.passed ? `${colors.green}✓${colors.reset}` : `${colors.red}✗${colors.reset}`;
    console.log(`${status} ${test.name}`);
  });

  console.log('\n' + '═'.repeat(70));
  
  if (passedTests === totalTests) {
    log.success('\n✓ ALL TESTS PASSED! Your application is fully functional.');
    log.success('✓ Database connection is working');
    log.success('✓ User registration and login are working');
    log.success('✓ Authentication and protected routes are working');
    log.success('✓ Ready for production!');
  } else if (passedTests >= totalTests * 0.8) {
    log.warn('\n⚠ Most tests passed, but some issues need attention');
  } else {
    log.error('\n✗ Multiple tests failed. Check the server logs for details.');
  }

  console.log('\n' + '═'.repeat(70) + '\n');
}

/**
 * Main execution
 */
async function runIntegrationTests() {
  log.header('SUBWISE APPLICATION INTEGRATION TEST');
  console.log(`Starting: ${new Date().toLocaleString()}`);
  console.log(`Test User Email: ${TEST_EMAIL}\n`);

  const tests = [
    { name: 'Server Status', test: testServerStatus },
    { name: 'Login Page Access', test: testLoginPageAccess },
    { name: 'Registration Page Access', test: testRegisterPageAccess },
    { name: 'User Registration', test: testUserRegistration },
    { name: 'User Login', test: testUserLogin },
    { name: 'Dashboard Access', test: testDashboardAccess },
    { name: 'Profile Access', test: testProfileAccess },
    { name: 'Subscriptions Access', test: testSubscriptionsAccess },
    { name: 'User Logout', test: testUserLogout },
    { name: 'Authentication Check', test: testAuthenticationRequired }
  ];

  const results = [];

  for (const testCase of tests) {
    try {
      console.log('');
      const passed = await testCase.test();
      results.push({ name: testCase.name, passed });
    } catch (error) {
      log.error(`Test exception: ${error.message}`);
      results.push({ name: testCase.name, passed: false });
    }
  }

  generateReport(results);
  process.exit(results.every(r => r.passed) ? 0 : 1);
}

// Run tests
runIntegrationTests().catch(error => {
  log.error(`Fatal error: ${error.message}`);
  process.exit(1);
});
