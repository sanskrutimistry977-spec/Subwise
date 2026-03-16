/**
 * seed.js — SubWise Database Seeder
 *
 * Ports initializeSampleData() from auth.js into MongoDB.
 * Run ONCE after setting up your .env and MongoDB connection.
 *
 * Usage:
 *   node utils/seed.js          ← seeds everything
 *   node utils/seed.js --fresh  ← wipes DB first, then seeds
 *   node utils/seed.js --admin  ← only seeds admin user
 *   node utils/seed.js --plans  ← only seeds plans/recommendations
 *   node utils/seed.js --users  ← only seeds sample users + their subscriptions
 *
 * Safe to re-run: checks for existing data before inserting.
 */

require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });

const mongoose = require('mongoose');
const User = require('../models/User');
const Plan = require('../models/Plan');
const Subscription = require('../models/Subscription');
const { calculateHealthScore } = require('../services/healthScore');

// ─── COLOUR OUTPUT (makes terminal readable) ──────────────────────────────────
const c = {
  green:  (s) => `\x1b[32m${s}\x1b[0m`,
  red:    (s) => `\x1b[31m${s}\x1b[0m`,
  yellow: (s) => `\x1b[33m${s}\x1b[0m`,
  cyan:   (s) => `\x1b[36m${s}\x1b[0m`,
  bold:   (s) => `\x1b[1m${s}\x1b[0m`,
  dim:    (s) => `[2m${s}[0m`,
};

const log = {
  info:    (msg) => console.log(`  ${c.cyan('ℹ')}  ${msg}`),
  success: (msg) => console.log(`  ${c.green('✓')}  ${msg}`),
  warn:    (msg) => console.log(`  ${c.yellow('⚠')}  ${msg}`),
  error:   (msg) => console.log(`  ${c.red('✗')}  ${msg}`),
  section: (msg) => console.log(`\n${c.bold(c.cyan(`── ${msg} ──`))}`),
  skip:    (msg) => console.log(`  ${c.dim('→')}  ${c.dim(msg)}`),
  dim:     (msg) => console.log(`  ${c.dim('·')}  ${c.dim(msg)}`),
};

// ─── SEED DATA ────────────────────────────────────────────────────────────────

const ADMIN = {
  name: 'SubWise Admin',
  email: 'admin@subwise.com',
  password: 'admin123',       // Will be hashed by User model pre-save hook
  role: 'admin',
  isActive: true
};

// Ported directly from auth.js → initializeSampleData() → sampleRecommendations
// Extended with INR pricing and defaultCost for auto-fill feature
const PLANS = [
  {
    name: 'Notion',
    category: 'Productivity',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/e/e9/Notion-logo.svg/102px-Notion-logo.svg.png',
    websiteUrl: 'https://notion.so',
    pricing: 'Free / ₹660/mo Pro',
    defaultCost: 660,
    defaultBillingCycle: 'Monthly',
    tags: ['Notes', 'Wiki', 'Project Management'],
    description: 'All-in-one workspace for notes, docs, wikis, and project management. Perfect for students and freelancers to organize everything.',
    rating: 4.8,
    featured: true,
    isActive: true
  },
  {
    name: 'Figma',
    category: 'Design',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/3/33/Figma-logo.svg',
    websiteUrl: 'https://figma.com',
    pricing: 'Free / ₹990/mo Pro',
    defaultCost: 990,
    defaultBillingCycle: 'Monthly',
    tags: ['UI Design', 'Prototyping', 'Collaboration'],
    description: 'Collaborative design tool for UI/UX. Industry standard for creating interfaces, prototypes, and design systems.',
    rating: 4.9,
    featured: true,
    isActive: true
  },
  {
    name: 'GitHub Student Pack',
    category: 'Development',
    imageUrl: 'https://github.githubassets.com/images/modules/logos_page/GitHub-Mark.png',
    websiteUrl: 'https://education.github.com/pack',
    pricing: 'Free for students',
    defaultCost: 0,
    defaultBillingCycle: 'Yearly',
    tags: ['Developer Tools', 'Free', 'Student'],
    description: 'Free access to developer tools, cloud credits, and learning resources. Must-have for any CS student.',
    rating: 5.0,
    featured: true,
    isActive: true
  },
  {
    name: 'Canva Pro',
    category: 'Design',
    imageUrl: 'https://static.canva.com/web/images/favicon.png',
    websiteUrl: 'https://canva.com',
    pricing: 'Free / ₹1,070/mo Pro',
    defaultCost: 1070,
    defaultBillingCycle: 'Monthly',
    tags: ['Graphics', 'Templates', 'Social Media'],
    description: 'Easy-to-use graphic design platform. Create presentations, social media posts, videos, and more with templates.',
    rating: 4.7,
    featured: false,
    isActive: true
  },
  {
    name: 'Grammarly',
    category: 'Productivity',
    imageUrl: 'https://static.grammarly.com/assets/files/efe9f704cd2e68e3ff89e435a3f66f6d/grammarly-icon.svg',
    websiteUrl: 'https://grammarly.com',
    pricing: 'Free / ₹990/mo Premium',
    defaultCost: 990,
    defaultBillingCycle: 'Monthly',
    tags: ['Writing', 'AI', 'Grammar'],
    description: 'AI-powered writing assistant that checks grammar, spelling, tone, and clarity. Essential for content creators.',
    rating: 4.6,
    featured: false,
    isActive: true
  },
  {
    name: 'Coursera Plus',
    category: 'Learning',
    imageUrl: 'https://d3njjcbhbojbot.cloudfront.net/api/utilities/v1/imageproxy/https://coursera_assets.s3.amazonaws.com/images/courseralogo.png',
    websiteUrl: 'https://coursera.org/courseraplus',
    pricing: '₹4,900/mo or ₹33,000/yr',
    defaultCost: 4900,
    defaultBillingCycle: 'Monthly',
    tags: ['Courses', 'Certificates', 'University'],
    description: 'Unlimited access to 7,000+ courses from top universities. Earn certificates and build skills for your career.',
    rating: 4.5,
    featured: true,
    isActive: true
  },
  {
    name: 'Linear',
    category: 'Development',
    imageUrl: 'https://asset.brandfetch.io/idAnDTFapY/idG_TaDRmT.png',
    websiteUrl: 'https://linear.app',
    pricing: 'Free / ₹660/mo Standard',
    defaultCost: 660,
    defaultBillingCycle: 'Monthly',
    tags: ['Issue Tracking', 'Project Management', 'Dev Tools'],
    description: 'Modern issue tracking and project management tool built for software teams. Fast, clean, and powerful.',
    rating: 4.8,
    featured: false,
    isActive: true
  },
  {
    name: 'Loom',
    category: 'Productivity',
    imageUrl: 'https://cdn.loom.com/assets/favicons-loom/android-chrome-192x192.png',
    websiteUrl: 'https://loom.com',
    pricing: 'Free / ₹1,240/mo Business',
    defaultCost: 1240,
    defaultBillingCycle: 'Monthly',
    tags: ['Video', 'Screen Recording', 'Communication'],
    description: 'Record quick video messages and screen recordings. Perfect for async communication, tutorials, and presentations.',
    rating: 4.4,
    featured: false,
    isActive: true
  },
  {
    name: 'Adobe Creative Cloud',
    category: 'Design',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/4c/Adobe_Creative_Cloud_rainbow_icon.svg/72px-Adobe_Creative_Cloud_rainbow_icon.svg.png',
    websiteUrl: 'https://adobe.com/creativecloud',
    pricing: '₹1,675/mo Student / ₹4,540/mo All Apps',
    defaultCost: 1675,
    defaultBillingCycle: 'Monthly',
    tags: ['Photoshop', 'Illustrator', 'Premiere', 'Design Suite'],
    description: 'The industry-standard creative suite. Access Photoshop, Illustrator, Premiere Pro, and 20+ other apps.',
    rating: 4.7,
    featured: true,
    isActive: true
  },
  {
    name: 'Spotify',
    category: 'Music',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/19/Spotify_logo_without_text.svg/72px-Spotify_logo_without_text.svg.png',
    websiteUrl: 'https://spotify.com',
    pricing: '₹59/mo Student / ₹119/mo Premium',
    defaultCost: 119,
    defaultBillingCycle: 'Monthly',
    tags: ['Music', 'Podcasts', 'Audio'],
    description: 'Unlimited music, podcasts, and audio content. Student discount available. Offline downloads included.',
    rating: 4.7,
    featured: false,
    isActive: true
  },
  {
    name: 'Netflix',
    category: 'Streaming',
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/08/Netflix_2015_logo.svg/170px-Netflix_2015_logo.svg.png',
    websiteUrl: 'https://netflix.com',
    pricing: '₹149–₹649/mo',
    defaultCost: 499,
    defaultBillingCycle: 'Monthly',
    tags: ['Movies', 'Series', 'Entertainment'],
    description: 'Stream thousands of movies, TV shows, and Netflix originals. Available on all devices.',
    rating: 4.6,
    featured: false,
    isActive: true
  },
  {
    name: 'GitHub Pro',
    category: 'Development',
    imageUrl: 'https://github.githubassets.com/images/modules/logos_page/GitHub-Mark.png',
    websiteUrl: 'https://github.com/pricing',
    pricing: 'Free / ₹330/mo Pro',
    defaultCost: 330,
    defaultBillingCycle: 'Monthly',
    tags: ['Version Control', 'CI/CD', 'Collaboration', 'Developer Tools'],
    description: 'Advanced code review tools, protected branches, GitHub Actions minutes, and more. Essential for professional devs.',
    rating: 4.8,
    featured: false,
    isActive: true
  }
];

// Ported from auth.js → sampleUsers (with subscriptions)
// Passwords are plain text here — hashed by User model pre-save hook
const SAMPLE_USERS = [
  {
    name: 'Aarav Sharma',
    email: 'aarav@email.com',
    password: 'password123',
    role: 'user',
    isActive: true,
    phone: '+91 98765 43210',
    currency: 'INR',
    reminderDays: 3,
    notificationsEnabled: true,
    subscriptions: [
      { serviceName: 'Netflix', planName: 'Premium', cost: 649, billingCycle: 'Monthly', category: 'Streaming', status: 'Active', usageFrequency: 80, startDate: '2025-10-10', nextBillingDate: '2026-03-10' },
      { serviceName: 'Spotify', planName: 'Student', cost: 59, billingCycle: 'Monthly', category: 'Music', status: 'Active', usageFrequency: 90, startDate: '2025-10-05', nextBillingDate: '2026-03-05' },
      { serviceName: 'Figma', planName: 'Professional', cost: 990, billingCycle: 'Monthly', category: 'Design', status: 'Active', usageFrequency: 55, startDate: '2025-10-15', nextBillingDate: '2026-03-15' },
      { serviceName: 'ChatGPT Plus', planName: 'Plus', cost: 1660, billingCycle: 'Monthly', category: 'Productivity', status: 'Active', usageFrequency: 75, startDate: '2025-10-12', nextBillingDate: '2026-03-12' },
      { serviceName: 'Adobe Creative Cloud', planName: 'Student', cost: 1675, billingCycle: 'Monthly', category: 'Design', status: 'Paused', usageFrequency: 20, startDate: '2025-10-20', nextBillingDate: '2026-03-20' }
    ]
  },
  {
    name: 'Priya Patel',
    email: 'priya@email.com',
    password: 'password123',
    role: 'user',
    isActive: true,
    phone: '+91 91234 56789',
    currency: 'INR',
    reminderDays: 5,
    notificationsEnabled: true,
    subscriptions: [
      { serviceName: 'Notion', planName: 'Personal Pro', cost: 660, billingCycle: 'Monthly', category: 'Productivity', status: 'Active', usageFrequency: 95, startDate: '2025-11-01', nextBillingDate: '2026-03-01' },
      { serviceName: 'GitHub Pro', planName: 'Pro', cost: 330, billingCycle: 'Monthly', category: 'Development', status: 'Active', usageFrequency: 90, startDate: '2025-11-01', nextBillingDate: '2026-03-01' },
      { serviceName: 'Coursera Plus', planName: 'Annual', cost: 33000, billingCycle: 'Yearly', category: 'Learning', status: 'Expired', usageFrequency: 10, startDate: '2024-12-01', nextBillingDate: '2025-12-01' }
    ]
  },
  {
    name: 'Ravi Kumar',
    email: 'ravi@email.com',
    password: 'password123',
    role: 'user',
    isActive: true,
    phone: '+91 87654 32109',
    currency: 'INR',
    reminderDays: 3,
    notificationsEnabled: true,
    subscriptions: [
      { serviceName: 'Netflix', planName: 'Standard', cost: 499, billingCycle: 'Monthly', category: 'Streaming', status: 'Active', usageFrequency: 85, startDate: '2025-10-10', nextBillingDate: '2026-03-10' },
      { serviceName: 'Spotify', planName: 'Premium', cost: 119, billingCycle: 'Monthly', category: 'Music', status: 'Active', usageFrequency: 88, startDate: '2025-10-10', nextBillingDate: '2026-03-10' },
      { serviceName: 'Disney+ Hotstar', planName: 'Super', cost: 299, billingCycle: 'Monthly', category: 'Streaming', status: 'Active', usageFrequency: 70, startDate: '2025-10-10', nextBillingDate: '2026-03-10' },
      { serviceName: 'Amazon Prime', planName: 'Monthly', cost: 299, billingCycle: 'Monthly', category: 'Streaming', status: 'Active', usageFrequency: 75, startDate: '2025-10-10', nextBillingDate: '2026-03-10' },
      { serviceName: 'YouTube Premium', planName: 'Individual', cost: 189, billingCycle: 'Monthly', category: 'Streaming', status: 'Active', usageFrequency: 72, startDate: '2025-10-10', nextBillingDate: '2026-03-10' },
      { serviceName: 'Apple Music', planName: 'Student', cost: 49, billingCycle: 'Monthly', category: 'Music', status: 'Active', usageFrequency: 65, startDate: '2025-10-10', nextBillingDate: '2026-03-10' }
    ]
  },
  {
    name: 'Sneha Reddy',
    email: 'sneha@email.com',
    password: 'password123',
    role: 'user',
    isActive: false, // inactive user — tests the suspend feature
    phone: '+91 76543 21098',
    currency: 'INR',
    reminderDays: 3,
    notificationsEnabled: false,
    subscriptions: [
      { serviceName: 'Canva Pro', planName: 'Pro', cost: 1070, billingCycle: 'Monthly', category: 'Design', status: 'Active', usageFrequency: 60, startDate: '2025-10-15', nextBillingDate: '2026-03-15' },
      { serviceName: 'Grammarly', planName: 'Premium', cost: 990, billingCycle: 'Monthly', category: 'Productivity', status: 'Active', usageFrequency: 65, startDate: '2025-10-15', nextBillingDate: '2026-03-15' }
    ]
  },
  {
    name: 'Arjun Nair',
    email: 'arjun@email.com',
    password: 'password123',
    role: 'user',
    isActive: true,
    phone: '+91 65432 10987',
    currency: 'INR',
    reminderDays: 7,
    notificationsEnabled: true,
    subscriptions: [
      { serviceName: 'LinkedIn Premium', planName: 'Career', cost: 2500, billingCycle: 'Monthly', category: 'Productivity', status: 'Active', usageFrequency: 85, startDate: '2025-11-01', nextBillingDate: '2026-03-01' },
      { serviceName: 'Slack', planName: 'Pro', cost: 660, billingCycle: 'Monthly', category: 'Productivity', status: 'Active', usageFrequency: 95, startDate: '2025-11-01', nextBillingDate: '2026-03-01' },
      { serviceName: 'Zoom', planName: 'Pro', cost: 1240, billingCycle: 'Monthly', category: 'Productivity', status: 'Active', usageFrequency: 80, startDate: '2025-11-01', nextBillingDate: '2026-03-01' },
      { serviceName: 'Dropbox', planName: 'Plus', cost: 990, billingCycle: 'Monthly', category: 'Cloud Storage', status: 'Active', usageFrequency: 70, startDate: '2025-11-01', nextBillingDate: '2026-03-01' },
      { serviceName: 'Microsoft 365', planName: 'Personal', cost: 580, billingCycle: 'Monthly', category: 'Productivity', status: 'Active', usageFrequency: 75, startDate: '2025-11-01', nextBillingDate: '2026-03-01' },
      { serviceName: 'Adobe Creative Cloud', planName: 'All Apps', cost: 4540, billingCycle: 'Monthly', category: 'Design', status: 'Active', usageFrequency: 90, startDate: '2025-11-01', nextBillingDate: '2026-03-01' }
    ]
  },
  {
    name: 'Meera Joshi',
    email: 'meera@email.com',
    password: 'password123',
    role: 'user',
    isActive: true,
    phone: '+91 54321 09876',
    currency: 'INR',
    reminderDays: 3,
    notificationsEnabled: true,
    subscriptions: [
      { serviceName: 'Udemy', planName: 'Personal Plan', cost: 1500, billingCycle: 'Monthly', category: 'Learning', status: 'Active', usageFrequency: 85, startDate: '2025-11-25', nextBillingDate: '2026-03-25' },
      { serviceName: 'Skillshare', planName: 'Premium', cost: 2650, billingCycle: 'Monthly', category: 'Learning', status: 'Active', usageFrequency: 82, startDate: '2025-11-25', nextBillingDate: '2026-03-25' },
      { serviceName: 'Duolingo Plus', planName: 'Plus', cost: 580, billingCycle: 'Monthly', category: 'Learning', status: 'Active', usageFrequency: 70, startDate: '2025-11-25', nextBillingDate: '2026-03-25' },
      { serviceName: 'MasterClass', planName: 'Individual', cost: 1250, billingCycle: 'Monthly', category: 'Learning', status: 'Active', usageFrequency: 78, startDate: '2025-11-25', nextBillingDate: '2026-03-25' }
    ]
  },
  {
    name: 'Vikram Singh',
    email: 'vikram@email.com',
    password: 'password123',
    role: 'user',
    isActive: true,
    phone: '+91 43210 98765',
    currency: 'INR',
    reminderDays: 3,
    notificationsEnabled: true,
    subscriptions: [
      { serviceName: 'AWS', planName: 'Pay-as-you-go', cost: 830, billingCycle: 'Monthly', category: 'Cloud Storage', status: 'Active', usageFrequency: 90, startDate: '2025-12-01', nextBillingDate: '2026-03-01' },
      { serviceName: 'Linear', planName: 'Standard', cost: 660, billingCycle: 'Monthly', category: 'Development', status: 'Active', usageFrequency: 88, startDate: '2025-12-01', nextBillingDate: '2026-03-01' }
    ]
  },
  {
    name: 'Ananya Gupta',
    email: 'ananya@email.com',
    password: 'password123',
    role: 'user',
    isActive: false, // inactive + no subscriptions — edge case for admin
    phone: null,
    currency: 'INR',
    reminderDays: 3,
    notificationsEnabled: true,
    subscriptions: [] // intentionally empty
  }
];

// ─── SEED FUNCTIONS ───────────────────────────────────────────────────────────

async function seedAdmin() {
  log.section('Admin User');

  const existing = await User.findOne({ email: ADMIN.email });
  if (existing) {
    log.skip(`Admin already exists (${ADMIN.email}) — skipping`);
    return existing;
  }

  const admin = await User.create(ADMIN);
  log.success(`Admin created: ${c.cyan(ADMIN.email)} / password: ${c.cyan(ADMIN.password)}`);
  log.warn('Change the admin password after first login!');
  return admin;
}

async function seedPlans(adminUser) {
  log.section('Recommendations / Plans Catalog');

  const existing = await Plan.countDocuments();
  if (existing > 0) {
    log.skip(`Plans already seeded (${existing} found) — skipping`);
    log.info(`Use ${c.cyan('node utils/seed.js --fresh')} to wipe and re-seed`);
    return;
  }

  const plansWithAdmin = PLANS.map(p => ({ ...p, createdBy: adminUser._id }));
  const created = await Plan.insertMany(plansWithAdmin);

  created.forEach(p => {
    const star = p.featured ? ' ⭐' : '';
    log.success(`Plan: ${c.cyan(p.name)} [${p.category}]${star}`);
  });

  log.info(`${created.length} plans seeded into Recommendations catalog`);
}

async function seedUsers() {
  log.section('Sample Users & Their Subscriptions');

  const existingCount = await User.countDocuments({ role: 'user' });
  if (existingCount > 0) {
    log.skip(`Sample users already exist (${existingCount} found) — skipping`);
    return;
  }

  for (const userData of SAMPLE_USERS) {
    const { subscriptions: subsData, ...userFields } = userData;

    // Create user — password hashed by pre-save hook in User.js
    const user = await User.create(userFields);
    log.success(`User: ${c.cyan(user.email)} (${user.isActive ? 'active' : c.yellow('inactive')})`);

    // Create their subscriptions
    if (subsData && subsData.length > 0) {
      const subscriptionDocs = subsData.map(sub => ({
        userId: user._id,
        serviceName: sub.serviceName,
        planName: sub.planName || 'Standard',
        category: sub.category,
        cost: sub.cost,
        billingCycle: sub.billingCycle || 'Monthly',
        status: sub.status || 'Active',
        startDate: new Date(sub.startDate),
        nextBillingDate: new Date(sub.nextBillingDate),
        usageFrequency: sub.usageFrequency || 50,
        reminderDays: 3,
        // Recalculate health score server-side (not using old frontend values)
        healthScore: calculateHealthScore(sub.usageFrequency || 50, sub.cost)
      }));

      const created = await Subscription.insertMany(subscriptionDocs);
      log.info(`  └─ ${created.length} subscription${created.length !== 1 ? 's' : ''} created`);
    } else {
      log.dim('  └─ No subscriptions (empty account)');
    }
  }
}

async function dropAll() {
  log.section('Dropping Existing Data');
  await User.deleteMany({});
  await Plan.deleteMany({});
  await Subscription.deleteMany({});
  log.warn('All users, plans, and subscriptions deleted');
}


async function main() {
  const args = process.argv.slice(2);
  const fresh  = args.includes('--fresh');
  const onlyAdmin = args.includes('--admin');
  const onlyPlans = args.includes('--plans');
  const onlyUsers = args.includes('--users');
  const runAll = !onlyAdmin && !onlyPlans && !onlyUsers;

  console.log(c.bold('\n🌱 SubWise Database Seeder\n'));

  // Connect
  try {
    await mongoose.connect(process.env.MONGO_URI);
    log.success(`Connected to MongoDB`);
  } catch (err) {
    log.error(`MongoDB connection failed: ${err.message}`);
    log.error(`Check your MONGO_URI in .env`);
    process.exit(1);
  }

  try {
    // Wipe if --fresh flag passed
    if (fresh) await dropAll();

    // Run requested sections
    let adminUser;
    if (runAll || onlyAdmin) {
      adminUser = await seedAdmin();
    } else {
      // Plans need the admin user ref even if we're only seeding plans
      adminUser = await User.findOne({ role: 'admin' });
      if (!adminUser && (runAll || onlyPlans)) {
        log.warn('No admin user found. Creating one first...');
        adminUser = await User.create(ADMIN);
        log.success(`Admin created: ${ADMIN.email}`);
      }
    }

    if (runAll || onlyPlans) await seedPlans(adminUser);
    if (runAll || onlyUsers) await seedUsers();

    // Summary
    console.log(c.bold(c.green('\n✅ Seed complete!\n')));

    const userCount  = await User.countDocuments({ role: 'user' });
    const planCount  = await Plan.countDocuments();
    const subCount   = await Subscription.countDocuments();

    console.log(`  Users (excl. admin):  ${c.cyan(userCount)}`);
    console.log(`  Plans in catalog:     ${c.cyan(planCount)}`);
    console.log(`  Total subscriptions:  ${c.cyan(subCount)}`);
    console.log(`\n  ${c.bold('Admin login:')}  ${c.cyan(ADMIN.email)}  /  ${c.cyan(ADMIN.password)}`);
    console.log(`  ${c.bold('Sample user:')} ${c.cyan('aarav@email.com')}  /  ${c.cyan('password123')}\n`);

  } catch (err) {
    log.error(`Seed failed: ${err.message}`);
    console.error(err);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
    log.info('Disconnected from MongoDB');
  }
}

main();
