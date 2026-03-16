# SubWise — Backend Developer Guide

## What Was Done (Phase 1 → 4 Complete)

This folder is the **complete backend scaffold** for SubWise. Every file has been written and is ready to connect to MongoDB. Here's exactly what was built and what to do next.

---

## Project Structure (All Files Created)

```
subwise-backend/
├── config/
│   ├── db.js                    ✅ MongoDB connection
│   └── constants.js             ✅ Categories, billing cycles, roles
│
├── models/
│   ├── User.js                  ✅ bcrypt pre-save hook, comparePassword method
│   ├── Plan.js                  ✅ Admin-managed recommendations catalog
│   └── Subscription.js          ✅ Full schema + usageLog + daysUntilBilling virtual
│
├── controllers/
│   ├── authController.js        ✅ Register, login, logout, profile CRUD
│   ├── subscriptionController.js ✅ Full CRUD + form + AJAX handlers
│   ├── adminController.js       ✅ User mgmt, plan CRUD, all-subs view
│   └── analyticsController.js   ✅ Category breakdown, health distribution
│
├── services/
│   ├── healthScore.js           ✅ Algorithm migrated from add-subscription.js
│   └── subscriptionService.js   ✅ Create, update, logUsage, stats aggregation
│
├── routes/
│   ├── viewRoutes.js            ✅ All GET page routes (/, /dashboard, etc.)
│   ├── authRoutes.js            ✅ POST /login, /register, /logout
│   ├── subscriptionRoutes.js    ✅ CRUD + AJAX endpoints
│   ├── adminRoutes.js           ✅ All /admin/* routes (admin-guarded)
│   └── analyticsRoutes.js       ✅ /analytics page + API data endpoint
│
├── middleware/
│   ├── authMiddleware.js        ✅ JWT cookie verification
│   ├── roleMiddleware.js        ✅ requireAdmin, requireUser guards
│   ├── rateLimiter.js           ✅ Brute-force protection on auth
│   └── errorMiddleware.js       ✅ Global error handler + 404 handler
│
├── jobs/
│   ├── renewalChecker.js        ✅ Cron — daily 8AM renewal reminders
│   └── statusUpdater.js         ✅ Cron — midnight expiry auto-updater
│
├── views/
│   ├── layouts/
│   │   ├── main.ejs             ✅ User pages wrapper (sidebar + topbar)
│   │   ├── auth.ejs             ✅ Login/register wrapper (no sidebar)
│   │   ├── admin.ejs            ✅ Admin pages wrapper
│   │   └── landing.ejs          ✅ Landing page wrapper
│   ├── partials/
│   │   ├── sidebar.ejs          ✅ User sidebar — DRY component
│   │   ├── admin-sidebar.ejs    ✅ Admin sidebar
│   │   └── topbar.ejs           ✅ Top navigation bar
│   ├── auth/
│   │   ├── login.ejs            ✅ Converted from login.html
│   │   └── register.ejs         ✅ Converted from register.html
│   ├── user/
│   │   ├── dashboard.ejs        ✅ Server-rendered, data from controller
│   │   ├── subscriptions.ejs    ✅ Filter via GET form, AJAX delete/usage
│   │   ├── add-subscription.ejs ✅ Dual-mode (add + edit)
│   │   ├── analytics.ejs        ✅ Chart.js fed by server JSON
│   │   ├── recommendations.ejs  ✅ Plans from MongoDB, not hardcoded
│   │   └── profile.ejs          ✅ Update profile + change password
│   ├── admin/
│   │   ├── dashboard.ejs        ✅ Stats + recent users
│   │   ├── users.ejs            ✅ User management table
│   │   ├── plans.ejs            ✅ Plan catalog CRUD with modal
│   │   └── subscriptions.ejs    ✅ All subscriptions view
│   └── error.ejs                ✅ Global error page
│
├── public/css/                  ✅ ALL original CSS preserved exactly
├── server.js                    ✅ Full Express setup
├── package.json                 ✅ All dependencies listed
├── .env.example                 ✅ Template for environment variables
└── .gitignore                   ✅
```

---

## Setup Steps (Do These Now)

### 1. Copy .env and fill it in
```bash
cp .env.example .env
# Edit .env — add your MongoDB URI and generate a JWT secret
```

### 2. Install dependencies
```bash
npm install
```

### 3. Create MongoDB Atlas cluster
- Go to https://cloud.mongodb.com
- Create a free M0 cluster
- Get connection string → paste into `MONGO_URI` in `.env`
- Whitelist your IP (or 0.0.0.0/0 for dev)

### 4. Start the server
```bash
npm run dev   # Uses nodemon — auto-restarts on file change
```

### 5. Visit http://localhost:3000

---

## What You Need to Add (Phase 5 Onwards)

### Seed the admin user
Create `utils/seed.js`:
```js
const User = require('./models/User');
// Create admin with role: 'admin'
```
Run once: `node utils/seed.js`

### Add the Recommendations data
Port the sample data from `auth.js → initializeSampleData()` into a seed script that saves plans to MongoDB.

### Add cookie-parser to server.js
```bash
npm install cookie-parser
```
Already imported in server.js. If you see errors, check it's installed.

---

## What Changed vs Frontend Prototype

| Before (localStorage) | After (Backend) |
|---|---|
| `localStorage.setItem('isLoggedIn', 'true')` | JWT in httpOnly cookie |
| `localStorage.getItem('userRole')` | `req.user.role` set by middleware |
| `localStorage.getItem('subscriptions')` | MongoDB `Subscription.find({ userId })` |
| Health score calculated in browser | Calculated in `services/healthScore.js` |
| Admin check: `localStorage.getItem('userRole') === 'admin'` | `requireAdmin` middleware on routes |
| Data lost on browser clear | MongoDB Atlas — persists forever |

---

## Developer Notes (Suggestions for Later)

1. **Email notifications** — `jobs/renewalChecker.js` is ready to call `emailService.js`. Add Nodemailer + Gmail app password to activate.

2. **Password reset** — Add `/forgot-password` flow (generate reset token, email link, verify token, update password).

3. **CSV export** — `ExportUtils` class existed in frontend `utils.js`. Port to a backend route that queries MongoDB and streams a CSV response.

4. **Pagination** — `/subscriptions` currently returns all. Add `?page=1&limit=10` query params to the service.

5. **Search** — Add `?search=netflix` filter to subscription queries using MongoDB `$regex`.

6. **API tokens for mobile** — The `apiLogin` and `apiRegister` controllers are already built. A React Native or Flutter app can use these directly.

7. **Helmet.js** — Add `npm install helmet` and `app.use(helmet())` in server.js for security headers.

8. **Morgan logging** — `npm install morgan` → `app.use(morgan('dev'))` for request logging in development.

---

## Build Order Reminder (from Architecture Doc)

```
server.js → db.js → User model → register/login → auth layout + login.ejs
→ main layout + sidebar → dashboard viewRoute + dashboard.ejs
→ Subscription model + CRUD → then everything else
```

Follow this order. Don't skip.
