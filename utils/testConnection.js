/**
 * testConnection.js — SubWise DB Connection Tester
 *
 * Run this FIRST to verify your Atlas connection before starting the app.
 *
 * Usage:
 *   node utils/testConnection.js
 *
 * What it checks:
 *   1. Required env vars are present
 *   2. MongoDB Atlas is reachable and credentials are correct
 *   3. Can perform read/write/delete on the database
 *   4. All 3 collections (User, Subscription, Plan) are accessible
 *   5. Indexes are created correctly
 */

require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });

const mongoose = require('mongoose');
const User         = require('../models/User');
const Subscription = require('../models/Subscription');
const Plan         = require('../models/Plan');

const c = {
  green:  (s) => `\x1b[32m${s}\x1b[0m`,
  red:    (s) => `\x1b[31m${s}\x1b[0m`,
  yellow: (s) => `\x1b[33m${s}\x1b[0m`,
  cyan:   (s) => `\x1b[36m${s}\x1b[0m`,
  bold:   (s) => `\x1b[1m${s}\x1b[0m`,
  dim:    (s) => `\x1b[2m${s}\x1b[0m`,
};

const pass = (msg) => console.log(`  ${c.green('PASS')}  ${msg}`);
const fail = (msg) => console.log(`  ${c.red('FAIL')}  ${msg}`);
const info = (msg) => console.log(`  ${c.cyan('INFO')}  ${msg}`);
const warn = (msg) => console.log(`  ${c.yellow('WARN')}  ${msg}`);
const section = (msg) => console.log(`\n${c.bold(c.cyan(msg))}`);

let passCount = 0;
let failCount = 0;

const check = async (label, fn) => {
  try {
    const result = await fn();
    pass(label + (result ? ' — ' + result : ''));
    passCount++;
  } catch (err) {
    fail(label);
    console.log(`         ${c.red('Error:')} ${err.message}`);
    failCount++;
  }
};

const run = async () => {
  console.log(c.bold('\n============================'));
  console.log(c.bold(' SubWise Connection Tester'));
  console.log(c.bold('============================\n'));

  // 1. Env vars
  section('Step 1: Checking Environment Variables');
  await check('MONGO_URI is set', () => {
    if (!process.env.MONGO_URI) throw new Error('MONGO_URI missing from .env');
    return process.env.MONGO_URI.startsWith('mongodb') ? 'looks valid' : null;
  });
  await check('JWT_SECRET is set', () => {
    if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET missing from .env');
    if (process.env.JWT_SECRET.length < 32) throw new Error('JWT_SECRET is too short (min 32 chars)');
    return `${process.env.JWT_SECRET.length} chars`;
  });
  await check('SESSION_SECRET is set', () => {
    if (!process.env.SESSION_SECRET) throw new Error('SESSION_SECRET missing from .env');
    return `${process.env.SESSION_SECRET.length} chars`;
  });

  if (!process.env.MAIL_USER) {
    warn('MAIL_USER not set — email notifications disabled (OK for dev)');
  }

  // 2. Connect
  section('Step 2: Connecting to MongoDB Atlas');
  await check('Connect to Atlas', async () => {
    await mongoose.connect(process.env.MONGO_URI, {
      serverSelectionTimeoutMS: 10000,
      maxPoolSize: 2,
    });
    return `${mongoose.connection.host} / ${mongoose.connection.name}`;
  });

  if (mongoose.connection.readyState !== 1) {
    fail('Cannot continue — database not connected');
    process.exit(1);
  }

  // 3. Ping DB
  section('Step 3: Database Operations');
  await check('Ping database', async () => {
    const result = await mongoose.connection.db.admin().ping();
    return result.ok === 1 ? 'ok' : 'unexpected response';
  });

  // 4. Collection read access
  await check('User collection accessible', async () => {
    const count = await User.countDocuments();
    return `${count} users`;
  });
  await check('Subscription collection accessible', async () => {
    const count = await Subscription.countDocuments();
    return `${count} subscriptions`;
  });
  await check('Plan collection accessible', async () => {
    const count = await Plan.countDocuments();
    return `${count} plans`;
  });

  // 5. Indexes
  section('Step 4: Checking Indexes');
  await check('Subscription userId index', async () => {
    const indexes = await Subscription.collection.indexes();
    const hasIdx = indexes.some(i => i.key && i.key.userId);
    if (!hasIdx) throw new Error('userId index missing on Subscription');
    return 'present';
  });
  await check('User email unique index', async () => {
    const indexes = await User.collection.indexes();
    const hasIdx = indexes.some(i => i.key && i.key.email && i.unique);
    if (!hasIdx) throw new Error('unique email index missing on User');
    return 'present';
  });

  // 6. Write test (creates and immediately deletes)
  section('Step 5: Write / Delete Test');
  let testId = null;
  await check('Can write to database', async () => {
    const doc = await User.create({
      name: '__TEST_USER__',
      email: `test.${Date.now()}@subwise-test.internal`,
      password: 'TestPass123!',
      role: 'user',
    });
    testId = doc._id;
    return `created user ${doc._id}`;
  });
  await check('Can delete from database', async () => {
    if (!testId) throw new Error('No test document to delete');
    await User.findByIdAndDelete(testId);
    return `deleted user ${testId}`;
  });

  // 7. Summary
  section('Summary');
  console.log(`\n  ${c.green(passCount + ' passed')}  |  ${failCount > 0 ? c.red(failCount + ' failed') : c.green('0 failed')}\n`);

  if (failCount === 0) {
    console.log(c.green(c.bold('  All checks passed! Your database is connected and ready.')));
    console.log(c.dim('  Next step: node utils/seed.js  (to seed admin + plans)\n'));
  } else {
    console.log(c.red(c.bold('  Some checks failed. Fix the errors above before running the app.')));
    console.log('\n  Common fixes:');
    console.log('    - Whitelist your IP in Atlas -> Network Access');
    console.log('    - Verify MONGO_URI credentials are correct');
    console.log('    - Ensure .env file exists in the project root\n');
  }

  await mongoose.disconnect();
  process.exit(failCount > 0 ? 1 : 0);
};

run().catch((err) => {
  console.error('\nUnexpected error:', err.message);
  process.exit(1);
});
