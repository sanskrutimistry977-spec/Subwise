require('dotenv').config();
const express = require('express');
const path = require('path');
const cookieParser = require('cookie-parser');
const session = require('express-session');
const flash = require('connect-flash');
const ejsLayouts = require('express-ejs-layouts');
const cors = require('cors');

const { connectDB, getDBStatus } = require('./config/db');
const { errorMiddleware, notFound } = require('./middleware/errorMiddleware');
const { apiLimiter } = require('./middleware/rateLimiter');

// --- IMPORT ROUTES ---
const viewRoutes = require('./routes/viewRoutes');
const authRoutes = require('./routes/authRoutes');
const subscriptionRoutes = require('./routes/subscriptionRoutes');
const adminRoutes = require('./routes/adminRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');
const scannerRoutes = require('./routes/scannerRoutes');           // Phase 1
const notificationRoutes = require('./routes/notificationRoutes'); // Phase 1

// --- CONNECT DATABASE ---
connectDB();

// --- INIT APP ---
const app = express();

// --- VIEW ENGINE ---
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(ejsLayouts);
app.set('layout', 'layouts/main');

// --- CORS ---
const corsOrigin = process.env.FRONTEND_URL || '*';
app.use(cors({ origin: corsOrigin, credentials: true }));

// --- BODY PARSERS ---
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// --- STATIC FILES ---
app.use(express.static(path.join(__dirname, 'public')));

// --- SESSION (for connect-flash only — auth uses JWT cookie) ---
app.use(session({
  secret: process.env.SESSION_SECRET || 'subwise_dev_session_secret',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    maxAge: 7 * 24 * 60 * 60 * 1000
  }
}));

// --- FLASH MESSAGES ---
app.use(flash());

// --- GLOBAL TEMPLATE VARIABLES ---
app.use((req, res, next) => {
  res.locals.success = req.flash('success');
  res.locals.error = req.flash('error');
  res.locals.user = res.locals.user || null;
  res.locals.appName = 'SubWise';
  next();
});

// --- RATE LIMITING ---
app.use('/api/', apiLimiter);

// --- ROUTES ---
app.use('/', viewRoutes);
app.use('/', authRoutes);
app.use('/subscriptions', subscriptionRoutes);
app.use('/admin', adminRoutes);
app.use('/analytics', analyticsRoutes);
app.use('/scanner', scannerRoutes);           // Phase 1
app.use('/notifications', notificationRoutes); // Phase 1

// --- BACKGROUND JOBS ---
if (process.env.NODE_ENV !== 'test') {
  require('./jobs/renewalChecker');
  require('./jobs/statusUpdater');
}

// --- HEALTH CHECK ---
app.get('/health', (req, res) => {
  const db = getDBStatus();
  const healthy = db.readyState === 1;
  res.status(healthy ? 200 : 503).json({
    status: healthy ? 'ok' : 'degraded',
    timestamp: new Date().toISOString(),
    uptime: Math.floor(process.uptime()) + 's',
    database: db,
    environment: process.env.NODE_ENV || 'development',
  });
});

// --- ERROR HANDLING ---
app.use(notFound);
app.use(errorMiddleware);

// --- START SERVER ---
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log('\n🚀  SubWise running  ->  http://localhost:' + PORT);
  console.log('📦  Environment     ->  ' + (process.env.NODE_ENV || 'development'));
  console.log('🏥  Health check    ->  http://localhost:' + PORT + '/health\n');
});

module.exports = app;
