const mongoose = require('mongoose');

// ─── Pre-connect validation ───────────────────────────────────────────────────
const validateEnv = () => {
  const required = ['MONGO_URI', 'JWT_SECRET', 'SESSION_SECRET'];
  const missing = required.filter((key) => !process.env[key]);
  if (missing.length) {
    console.error(`\n❌  Missing required environment variables: ${missing.join(', ')}`);
    console.error('   → Copy .env.example to .env and fill in all values\n');
    process.exit(1);
  }

  if (process.env.JWT_SECRET.includes('change_this') || process.env.JWT_SECRET.length < 32) {
    console.warn('⚠️   JWT_SECRET looks like a placeholder. Generate a strong secret:');
    console.warn('     node -e "console.log(require(\'crypto\').randomBytes(64).toString(\'hex\'))"');
  }
};

// ─── Connection options ───────────────────────────────────────────────────────
const MONGO_OPTIONS = {
  serverSelectionTimeoutMS: 10000, // fail fast if Atlas unreachable
  socketTimeoutMS: 45000,
  maxPoolSize: 10,                 // max concurrent connections
  minPoolSize: 2,
  retryWrites: true,
};

// ─── Event listeners ─────────────────────────────────────────────────────────
const attachListeners = () => {
  mongoose.connection.on('connected', () =>
    console.log(`✅  MongoDB connected → ${mongoose.connection.host}/${mongoose.connection.name}`)
  );

  mongoose.connection.on('disconnected', () =>
    console.warn('⚠️   MongoDB disconnected — will auto-retry...')
  );

  mongoose.connection.on('reconnected', () =>
    console.log('✅  MongoDB reconnected')
  );

  mongoose.connection.on('error', (err) =>
    console.error('❌  MongoDB error:', err.message)
  );

  // Graceful shutdown on SIGINT / SIGTERM
  ['SIGINT', 'SIGTERM'].forEach((signal) => {
    process.on(signal, async () => {
      await mongoose.connection.close();
      console.log(`\n🔌  MongoDB connection closed (${signal})`);
      process.exit(0);
    });
  });
};

// ─── Main connect function ────────────────────────────────────────────────────
const connectDB = async () => {
  validateEnv();
  attachListeners();

  try {
    console.log('🔄  Connecting to MongoDB Atlas...');
    await mongoose.connect(process.env.MONGO_URI, MONGO_OPTIONS);
    // "connected" event above fires and logs success
  } catch (error) {
    console.error('\n❌  MongoDB connection failed:', error.message);
    console.error('\n🔧  Troubleshooting checklist:');
    console.error('   1. Is MONGO_URI correct in your .env file?');
    console.error('   2. Did you whitelist your IP in Atlas → Network Access?');
    console.error('      (Add 0.0.0.0/0 for dev, your static IP for prod)');
    console.error('   3. Are Atlas cluster credentials still valid?');
    console.error('   4. Is your internet/VPN blocking outbound port 27017?\n');
    process.exit(1);
  }
};

// ─── Health check helper (used by /health route) ─────────────────────────────
const getDBStatus = () => {
  const states = { 0: 'disconnected', 1: 'connected', 2: 'connecting', 3: 'disconnecting' };
  return {
    status: states[mongoose.connection.readyState] || 'unknown',
    host: mongoose.connection.host || null,
    database: mongoose.connection.name || null,
    readyState: mongoose.connection.readyState,
  };
};

module.exports = { connectDB, getDBStatus };
