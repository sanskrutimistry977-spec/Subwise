require('dotenv').config();
const express = require('express');
const http = require('http');
const path = require('path');
const cookieParser = require('cookie-parser');
const session = require('express-session');
const flash = require('connect-flash');
const ejsLayouts = require('express-ejs-layouts');
const cors = require('cors');
const { Server } = require('socket.io');

const { connectDB, getDBStatus } = require('./config/db');
const { errorMiddleware, notFound } = require('./middleware/errorMiddleware');
const { apiLimiter } = require('./middleware/rateLimiter');

// --- IMPORT ROUTES ---
const viewRoutes = require('./routes/viewRoutes');
const authRoutes = require('./routes/authRoutes');
const subscriptionRoutes = require('./routes/subscriptionRoutes');
const adminRoutes = require('./routes/adminRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');
const scannerRoutes = require('./routes/scannerRoutes');
const notificationRoutes = require('./routes/notificationRoutes');

// --- CONNECT DATABASE ---
connectDB();

// --- INIT APP ---
const app = express();
const server = http.createServer(app);

// --- SOCKET.IO ---
const io = new Server(server, {
  cors: {
    origin: process.env.FRONTEND_URL || '*',
    credentials: true,
  },
});

// Socket.io connection handling
io.on('connection', (socket) => {
  // Join user to their own room for targeted notifications
  socket.on('join', (userId) => {
    if (userId) {
      socket.join(`user:${userId}`);
    }
  });

  socket.on('disconnect', () => {});
});

// Make io accessible to services
app.set('io', io);

// --- VAPID Push Notification Setup ---
if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
  try {
    const webpush = require('web-push');
    webpush.setVapidDetails(
      process.env.VAPID_EMAIL || 'mailto:admin@subwise.com',
      process.env.VAPID_PUBLIC_KEY,
      process.env.VAPID_PRIVATE_KEY
    );
    app.set('webpush', webpush);
    console.log('🔔  VAPID push notifications configured');
  } catch (err) {
    console.warn('⚠️  VAPID setup failed:', err.message);
  }
}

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
  // Pass VAPID public key to all templates for push subscription
  res.locals.vapidPublicKey = process.env.VAPID_PUBLIC_KEY || '';

  // Dynamic currency symbol mapping
  res.locals.getCurrencySymbol = (code) => {
    const symbols = { 'INR': '₹', 'USD': '$', 'EUR': '€', 'GBP': '£' };
    return symbols[code] || '₹';
  };

  // Dynamic currency icon mapping
  res.locals.getCurrencyIcon = (code) => {
    const icons = { 'INR': 'fa-rupee-sign', 'USD': 'fa-dollar-sign', 'EUR': 'fa-euro-sign', 'GBP': 'fa-pound-sign' };
    return icons[code] || 'fa-rupee-sign';
  };

  // Helper to format currency values
  res.locals.formatCurrency = (amount, code) => {
    const symbol = res.locals.getCurrencySymbol(code);
    return `${symbol}${parseFloat(amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
  };
  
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
app.use('/scanner', scannerRoutes);
app.use('/notifications', notificationRoutes);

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
    socketio: io ? 'active' : 'inactive',
  });
});

// --- ERROR HANDLING ---
app.use(notFound);
app.use(errorMiddleware);

// --- START SERVER ---
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log('\n🚀  SubWise running  ->  http://localhost:' + PORT);
  console.log('📦  Environment     ->  ' + (process.env.NODE_ENV || 'development'));
  console.log('🔌  Socket.io       ->  active');
  console.log('🏥  Health check    ->  http://localhost:' + PORT + '/health\n');
});

module.exports = { app, server, io };
