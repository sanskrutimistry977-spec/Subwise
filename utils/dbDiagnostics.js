/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * DATABASE DIAGNOSTIC SCRIPT
 * ═══════════════════════════════════════════════════════════════════════════════
 * 
 * Purpose: Test and verify MongoDB connection, data storage, and retrieval
 * 
 * Usage: node ./utils/dbDiagnostics.js
 * 
 * This script will:
 * 1. ✅ Verify environment variables are loaded
 * 2. ✅ Test MongoDB connection
 * 3. ✅ Create a test user
 * 4. ✅ Retrieve and verify the user
 * 5. ✅ Test password comparison
 * 6. ✅ Generate JWT token
 * 7. ✅ Generate comprehensive report
 * 
 * ═══════════════════════════════════════════════════════════════════════════════
 */

require('dotenv').config();
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const path = require('path');

// Colors for terminal output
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
  section: (msg) => console.log(`\n${colors.yellow}→ ${msg}${colors.reset}`)
};

// Import models
const User = require('../models/User');
const { ROLES } = require('../config/constants');

let testResults = {
  timestamp: new Date().toISOString(),
  checks: {},
  dbConnection: false,
  testUser: null
};

/**
 * STEP 1: Check environment variables
 */
async function checkEnvironmentVariables() {
  log.section('Step 1: Checking Environment Variables');
  
  const requiredVars = ['MONGO_URI', 'JWT_SECRET', 'SESSION_SECRET'];
  let allPresent = true;

  requiredVars.forEach(varName => {
    if (process.env[varName]) {
      const value = process.env[varName];
      const masked = value.substring(0, 20) + '***' + (value.length > 20 ? '...' : '');
      log.success(`${varName} is set: ${masked}`);
      testResults.checks[varName] = true;
    } else {
      log.error(`${varName} is NOT set!`);
      testResults.checks[varName] = false;
      allPresent = false;
    }
  });

  if (allPresent) {
    log.success('All required environment variables are configured!');
  } else {
    log.error('Missing environment variables! Check your .env file.');
    process.exit(1);
  }
}

/**
 * STEP 2: Test MongoDB Connection
 */
async function testDatabaseConnection() {
  log.section('Step 2: Testing MongoDB Connection');
  
  try {
    const mongoUri = process.env.MONGO_URI;
    log.info(`Connecting to: ${mongoUri.substring(0, 50)}...`);
    
    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 5000,
      connectTimeoutMS: 5000
    });

    log.success('MongoDB connection successful!');
    
    const dbInfo = {
      host: mongoose.connection.host,
      port: mongoose.connection.port,
      name: mongoose.connection.name,
      readyState: mongoose.connection.readyState === 1 ? 'Connected' : 'Not Connected'
    };
    
    log.info(`Database: ${dbInfo.name}`);
    log.info(`Host: ${dbInfo.host}:${dbInfo.port}`);
    log.info(`Status: ${dbInfo.readyState}`);
    
    testResults.dbConnection = true;
    testResults.checks.dbConnection = dbInfo;
  } catch (error) {
    log.error(`MongoDB connection failed: ${error.message}`);
    testResults.dbConnection = false;
    testResults.checks.dbConnection = { error: error.message };
    process.exit(1);
  }
}

/**
 * STEP 3: Test User Creation and Data Storage
 */
async function testUserCreation() {
  log.section('Step 3: Testing User Creation & Data Storage');
  
  const testUserData = {
    name: 'Test DiagUser',
    email: `diag_test_${Date.now()}@test.com`,
    password: 'TestPassword123',
    role: ROLES.USER,
    phone: '+1234567890',
    currency: 'USD',
    budgetLimit: 500
  };

  try {
    // Check if user already exists
    const existingUser = await User.findOne({ email: testUserData.email });
    if (existingUser) {
      log.warn('Test user already exists, skipping creation');
      testResults.testUser = existingUser.toObject();
      return;
    }

    // Create new user
    log.info(`Creating test user: ${testUserData.email}`);
    const newUser = await User.create(testUserData);
    
    log.success('User created successfully!');
    log.info(`User ID: ${newUser._id}`);
    log.info(`Name: ${newUser.name}`);
    log.info(`Email: ${newUser.email}`);
    log.info(`Role: ${newUser.role}`);
    log.info(`Created At: ${newUser.createdAt}`);

    testResults.testUser = {
      _id: newUser._id.toString(),
      email: newUser.email,
      name: newUser.name,
      role: newUser.role
    };

    testResults.checks.userCreation = { success: true, userId: newUser._id };
  } catch (error) {
    log.error(`User creation failed: ${error.message}`);
    testResults.checks.userCreation = { success: false, error: error.message };
  }
}

/**
 * STEP 4: Test Data Retrieval
 */
async function testDataRetrieval() {
  log.section('Step 4: Testing Data Retrieval from Database');
  
  if (!testResults.testUser || !testResults.testUser._id) {
    log.warn('No test user available for retrieval test');
    return;
  }

  try {
    const userId = testResults.testUser._id;
    
    // Retrieve by _id
    log.info(`Retrieving user by ID: ${userId}`);
    const userById = await User.findById(userId);
    
    if (!userById) {
      log.error('User not found by ID!');
      testResults.checks.dataRetrieval = { success: false, error: 'User not found' };
      return;
    }

    log.success('User retrieved successfully!');
    log.info(`Name: ${userById.name}`);
    log.info(`Email: ${userById.email}`);
    log.info(`Phone: ${userById.phone}`);
    log.info(`Currency: ${userById.currency}`);
    log.info(`Budget Limit: $${userById.budgetLimit}`);

    // Retrieve by email
    log.info(`Retrieving user by email: ${userById.email}`);
    const userByEmail = await User.findOne({ email: userById.email });

    if (userByEmail) {
      log.success('User retrieval by email successful!');
    } else {
      log.error('User retrieval by email failed!');
    }

    testResults.checks.dataRetrieval = {
      success: true,
      retrievedFields: ['_id', 'name', 'email', 'phone', 'currency', 'budgetLimit']
    };
  } catch (error) {
    log.error(`Data retrieval failed: ${error.message}`);
    testResults.checks.dataRetrieval = { success: false, error: error.message };
  }
}

/**
 * STEP 5: Test Password Hashing and Comparison
 */
async function testPasswordHandling() {
  log.section('Step 5: Testing Password Hashing & Comparison');
  
  if (!testResults.testUser || !testResults.testUser._id) {
    log.warn('No test user available for password test');
    return;
  }

  try {
    const userId = testResults.testUser._id;
    const testPassword = 'TestPassword123';

    // Retrieve user WITH password field
    log.info('Retrieving user with password field...');
    const user = await User.findById(userId).select('+password');

    if (!user) {
      log.error('User not found!');
      return;
    }

    log.success('User retrieved with password field');
    log.info(`Password hash (first 30 chars): ${user.password.substring(0, 30)}...`);

    // Test password comparison
    log.info(`Testing password comparison with: "${testPassword}"`);
    const isPasswordMatch = await user.comparePassword(testPassword);

    if (isPasswordMatch) {
      log.success('Password comparison: MATCH ✓');
      testResults.checks.passwordHandling = { success: true, passwordMatch: true };
    } else {
      log.error('Password comparison: NO MATCH ✗');
      testResults.checks.passwordHandling = { success: true, passwordMatch: false };
    }

    // Test incorrect password
    log.info(`Testing incorrect password: "WrongPassword123"`);
    const isWrongPassword = await user.comparePassword('WrongPassword123');

    if (!isWrongPassword) {
      log.success('Incorrect password correctly rejected ✓');
    } else {
      log.error('Incorrect password was accepted! ✗');
    }
  } catch (error) {
    log.error(`Password handling test failed: ${error.message}`);
    testResults.checks.passwordHandling = { success: false, error: error.message };
  }
}

/**
 * STEP 6: Test JWT Token Generation and Verification
 */
async function testJWTToken() {
  log.section('Step 6: Testing JWT Token Generation & Verification');
  
  if (!testResults.testUser || !testResults.testUser._id) {
    log.warn('No test user available for JWT test');
    return;
  }

  try {
    const userId = testResults.testUser._id;
    const jwtSecret = process.env.JWT_SECRET;

    // Generate token
    log.info(`Generating JWT token for user: ${userId}`);
    const token = jwt.sign({ id: userId }, jwtSecret, { expiresIn: '7d' });

    log.success('JWT token generated successfully!');
    log.info(`Token (first 50 chars): ${token.substring(0, 50)}...`);
    log.info(`Token length: ${token.length} characters`);

    // Verify token
    log.info('Verifying JWT token...');
    const decoded = jwt.verify(token, jwtSecret);

    log.success('JWT token verified successfully!');
    log.info(`Decoded User ID: ${decoded.id}`);

    // Check expiration
    const expiresAt = new Date(decoded.exp * 1000);
    log.info(`Token expires at: ${expiresAt.toISOString()}`);

    testResults.checks.jwtToken = {
      success: true,
      generated: true,
      verified: true,
      expiresAt: expiresAt.toISOString()
    };
  } catch (error) {
    log.error(`JWT test failed: ${error.message}`);
    testResults.checks.jwtToken = { success: false, error: error.message };
  }
}

/**
 * STEP 7: Test Complete Login Flow
 */
async function testCompleteLoginFlow() {
  log.section('Step 7: Testing Complete Login Flow (Simulated)');
  
  try {
    const testEmail = testResults.testUser?.email;
    const testPassword = 'TestPassword123';

    if (!testEmail) {
      log.warn('No test user email available');
      return;
    }

    // Simulate login process
    log.info(`Simulating login for: ${testEmail}`);
    
    // Step 1: Find user by email
    log.info('Step 1: Finding user by email...');
    const user = await User.findOne({ email: testEmail }).select('+password');
    
    if (!user) {
      log.error('User not found in database!');
      testResults.checks.loginFlow = { success: false, stage: 'userNotFound' };
      return;
    }
    log.success('User found!');

    // Step 2: Compare password
    log.info('Step 2: Comparing password...');
    const passwordMatch = await user.comparePassword(testPassword);
    
    if (!passwordMatch) {
      log.error('Password does not match!');
      testResults.checks.loginFlow = { success: false, stage: 'passwordMismatch' };
      return;
    }
    log.success('Password matched!');

    // Step 3: Generate token
    log.info('Step 3: Generating authentication token...');
    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRES_IN || '7d'
    });
    log.success('Token generated!');

    // Step 4: Verify token can fetch user
    log.info('Step 4: Verifying token and fetching user...');
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const verifiedUser = await User.findById(decoded.id);
    
    if (!verifiedUser) {
      log.error('Could not verify user from token!');
      testResults.checks.loginFlow = { success: false, stage: 'tokenVerificationFailed' };
      return;
    }
    log.success('Token verified and user fetched!');

    log.success('✓ COMPLETE LOGIN FLOW SUCCESSFUL!');
    testResults.checks.loginFlow = {
      success: true,
      email: user.email,
      name: user.name,
      role: user.role,
      tokenGenerated: true,
      tokenVerified: true
    };
  } catch (error) {
    log.error(`Login flow test failed: ${error.message}`);
    testResults.checks.loginFlow = { success: false, error: error.message };
  }
}

/**
 * Generate final report
 */
function generateReport() {
  log.header('DATABASE DIAGNOSTIC REPORT');
  
  const overallStatus = testResults.dbConnection ? 'HEALTHY ✓' : 'FAILED ✗';
  console.log(`Overall Database Status: ${testResults.dbConnection ? colors.green + '✓' : colors.red + '✗'} ${overallStatus}${colors.reset}`);
  console.log(`Report Generated: ${testResults.timestamp}`);
  console.log(`\n${colors.yellow}Summary of Checks:${colors.reset}`);
  
  let passedChecks = 0;
  let totalChecks = 0;

  Object.entries(testResults.checks).forEach(([check, result]) => {
    totalChecks++;
    const isSuccess = result === true || (typeof result === 'object' && result.success !== false && !result.error);
    if (isSuccess) passedChecks++;

    const status = isSuccess ? `${colors.green}✓${colors.reset}` : `${colors.red}✗${colors.reset}`;
    console.log(`${status} ${check}: ${typeof result === 'string' ? result : JSON.stringify(result).substring(0, 60)}`);
  });

  console.log(`\n${colors.blue}Passed: ${passedChecks}/${totalChecks}${colors.reset}`);

  // Recommendations
  if (testResults.dbConnection) {
    log.success('\n✓ Your database connection is properly configured!');
    log.success('✓ You can now run: npm run dev');
  } else {
    log.error('\n✗ Database connection failed. Please check:');
    log.warn('   1. MongoDB is running');
    log.warn('   2. MONGO_URI in .env is correct');
    log.warn('   3. Database credentials are valid');
  }

  console.log('\n' + '═'.repeat(70) + '\n');
}

/**
 * Main execution
 */
async function runDiagnostics() {
  log.header('SUBWISE DATABASE DIAGNOSTICS');
  console.log(`Starting diagnostics at ${new Date().toLocaleString()}\n`);

  try {
    // Run all checks
    await checkEnvironmentVariables();
    await testDatabaseConnection();
    await testUserCreation();
    await testDataRetrieval();
    await testPasswordHandling();
    await testJWTToken();
    await testCompleteLoginFlow();

    // Generate final report
    generateReport();

  } catch (error) {
    log.error(`Fatal error: ${error.message}`);
    console.error(error);
  } finally {
    // Close database connection
    if (mongoose.connection.readyState === 1) {
      await mongoose.disconnect();
      log.success('Database connection closed');
    }
    process.exit(testResults.dbConnection ? 0 : 1);
  }
}

// Run diagnostics
runDiagnostics();
