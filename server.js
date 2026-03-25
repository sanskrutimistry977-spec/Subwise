require('dotenv').config();
const express = require('express');
const path = require('path');
const cookieParser = require('cookie-parser');
const session = require('express-session');
const flash = require('connect-flash');
const ejsLayouts = require('express-ejs-layouts');
const cors = require('cors');
const helmet = require('helmet');

const { connectDB, getDBStatus } = require('./config/db');
const { errorMiddleware, notFound } = require('./middleware/errorMiddleware');
const { apiLimiter } = require('./middleware/rateLimiter');
const { doubleCsrfProtection, generateCsrfToken, invalidCsrfTokenError } = require('./middleware/csrfMiddleware');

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

app.disable('x-powered-by');

// --- VIEW ENGINE ---
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(ejsLayouts);
app.set('layout', 'layouts/main');

// --- BODY PARSERS ---
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser(process.env.SESSION_SECRET || 'subwise_cookie_secret'));

// --- CORS ---
const allowedOrigins = [
  process.env.FRONTEND_URL,
  'http://localhost:3000',
  'http://127.0.0.1:3000'
].filter(Boolean);

app.use(cors({
  origin: function (origin, callback) {
    // allow requests with no origin (like mobile apps) or 'null' origin or local origins
    if (!origin || origin === 'null' || origin.includes('localhost') || origin.includes('127.0.0.1')) {
      return callback(null, true);
    }
    
    if (allowedOrigins.indexOf(origin) !== -1) {
      return callback(null, true);
    }
    
    console.error(`[CORS BLOCKED] Origin: ${origin}`);
    return callback(new Error('The CORS policy for this site does not allow access from the specified Origin.'), false);
  },
  credentials: true
}));

// --- SECURITY HEADERS ---
app.use(helmet());

// --- SESSION ---
app.use(session({
  secret: process.env.SESSION_SECRET || 'subwise_dev_session_secret',
  resave: true,
  saveUninitialized: true,
  cookie: {
    secure: false,
    httpOnly: true,
    maxAge: 7 * 24 * 60 * 60 * 1000
  }
}));

// --- FLASH MESSAGES ---
app.use(flash());

// --- CSRF PROTECTION ---
app.use(doubleCsrfProtection);

// --- GLOBAL TEMPLATE VARIABLES ---
app.use((req, res, next) => {
  res.locals.success = req.flash('success');
  res.locals.error = req.flash('error');
  res.locals.user = res.locals.user || null;
  res.locals.appName = 'SubWise';
  if (req.method === 'GET') {
    res.locals.csrfToken = generateCsrfToken(req, res);
  }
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
  require('./jobs/notificationChecker');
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

app.use((err, req, res, next) => {
  if (err === invalidCsrfTokenError) {
    console.error(`[CSRF FAILURE] Path: ${req.path}`);
    console.error(` - Cookie: ${req.cookies['x-csrf-token']}`);
    console.error(` - Body Token: ${req.body._csrf}`);
    console.error(` - Header Token: ${req.headers['x-csrf-token']}`);
    
    if (req.xhr || req.headers.accept?.includes('json')) {
      return res.status(403).json({
        error: 'Invalid CSRF token',
        message: 'The form has expired or the CSRF token is invalid. Please refresh the page.'
      });
    }
    req.flash('error', 'Session expired or invalid form submisson. Please try again.');
    res.redirect('back');
  } else {
    next(err);
  }
});

app.use(errorMiddleware);

// --- START SERVER ---
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log('\n🚀  SubWise running  ->  http://localhost:' + PORT);
  console.log('📦  Environment     ->  ' + (process.env.NODE_ENV || 'development'));
  console.log('🏥  Health check    ->  http://localhost:' + PORT + '/health\n');
});

module.exports = app;
