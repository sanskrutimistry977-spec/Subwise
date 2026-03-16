# SubWise — Complete Setup Guide
## Fix: Real-Time MongoDB Atlas Database

---

## ✅ What Was Fixed

1. **`.env`** — JWT_SECRET and SESSION_SECRET were placeholder values → now proper 64-char secrets
2. **MONGO_URI** — was missing the database name → now points to `subwise` database
3. **Demo data** — the `test` database in Atlas had old demo data → run cleanup script below

---

## Step 1: Install Dependencies

```bash
cd subwise-fixed
npm install
```

---

## Step 2: Clean Old Data from Atlas

The `test` database in MongoDB Compass has old demo/garbage data.
You need to drop it from Atlas shell or Compass.

**Option A — MongoDB Compass:**
1. Open Compass → connect to your cluster
2. Right-click `test` database → Drop Database → type "test" → confirm
3. Right-click `subwise` database (if exists) → Drop Database → confirm

**Option B — MongoDB Shell (in Compass):**
```js
use test
db.dropDatabase()

use subwise
db.dropDatabase()
```

---

## Step 3: Seed Clean Production Data

Run this once to create admin + plans catalog (NO fake users, NO fake subscriptions):

```bash
# Seeds only admin account + plans catalog (no demo users/subscriptions)
node utils/seed.js --admin --plans
```

This creates:
- Admin user: `admin@subwise.com` / `SubWise@Admin123!`  
- 12 real plans in the recommendations catalog

**Do NOT run `node utils/seed.js` without flags** — that seeds fake users too.

---

## Step 4: Start the Server

```bash
npm start
# OR for development with auto-restart:
npm run dev
```

Visit: http://localhost:3000

---

## Step 5: Register Your Real Account

1. Go to http://localhost:3000/register
2. Register with your real email + password
3. Log in → you'll see a clean, empty dashboard
4. Start adding your real subscriptions

---

## .env Configuration (already set correctly)

The `.env` file is pre-configured with:
- ✅ MONGO_URI pointing to `subwise` database with your credentials
- ✅ Secure JWT_SECRET (64-char random)
- ✅ Secure SESSION_SECRET (32-char random)

**To enable email notifications (optional):**
1. Go to https://myaccount.google.com/apppasswords
2. Generate an App Password for "Mail"
3. Edit `.env`:
   ```
   MAIL_USER=your.email@gmail.com
   MAIL_PASS=your-app-password-here
   ```

---

## MongoDB Atlas — Verify Connection

Make sure your IP is whitelisted:
1. Go to https://cloud.mongodb.com
2. Your Cluster → Network Access → Add IP Address
3. Add `0.0.0.0/0` for development (or your specific IP for security)

---

## Production Deployment

When deploying to production:
1. Change `NODE_ENV=production` in `.env`
2. Replace `MONGO_URI` with your production cluster URI
3. Replace JWT/Session secrets with newly generated ones:
   ```bash
   node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
   ```
4. Set `FRONTEND_URL` to your actual domain

---

## Folder Structure

```
subwise/
├── config/         → DB connection, constants
├── controllers/    → Route handlers (auth, subscription, admin)
├── jobs/           → Background tasks (renewal checker, status updater)
├── middleware/     → JWT auth, RBAC, rate limiting, error handling
├── models/         → Mongoose schemas (User, Plan, Subscription)
├── routes/         → Express route definitions
├── services/       → Business logic (subscriptions, health score, email)
├── utils/          → DB seed, diagnostics
├── views/          → EJS templates
├── public/         → CSS, JS, assets
├── server.js       → App entry point
└── .env            → Environment config (never commit this!)
```

---

## Architecture Summary

- **Auth**: JWT via HTTP-only cookie (no localStorage)
- **Database**: MongoDB Atlas, `subwise` database, 3 collections: users, subscriptions, plans
- **Security**: bcrypt passwords, JWT middleware, RBAC, rate limiting
- **Background Jobs**: node-cron for renewal reminders and status updates
