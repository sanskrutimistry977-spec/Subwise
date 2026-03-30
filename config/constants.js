// App-wide constants — expanded for Phase 2

// Clean list for user-facing dropdowns (no duplicates/legacy names)
const USER_CATEGORIES = [
  'Entertainment',
  'Music',
  'News & Media',
  'Health & Fitness',
  'Professional',
  'Education',
  'Software Dev',
  'Design',
  'Productivity',
  'Cloud Storage',
  'Finance & Legal',
  'Telecom',
  'Gaming',
  'Home & Utilities',
  'Business SaaS',
  'Security',
  'Insurance & Govt',
  'Other',
];

// Full list including legacy aliases — used ONLY for DB enum validation
const CATEGORIES = [
  ...USER_CATEGORIES,
  'Streaming',      // → use 'Entertainment'
  'Development',    // → use 'Software Dev'
  'Learning',       // → use 'Education'
  'Communication',  // → use 'Other'
  'Finance',        // → use 'Finance & Legal'
];

const BILLING_CYCLES = ['Monthly', 'Quarterly', 'Half-Yearly', 'Yearly'];

const SUBSCRIPTION_STATUSES = ['Active', 'Paused', 'Cancelled', 'Expired'];

const ROLES = {
  USER: 'user',
  ADMIN: 'admin'
};

// Health score thresholds
const HEALTH_SCORE = {
  GOOD: 60,
  AVERAGE: 30
};

/**
 * SUBSCRIPTION_CATALOG — 80+ services organized by category
 * Each entry: { name, cost (monthly in INR), cycle, costHint (range string) }
 * Used by smart add-subscription UI for instant detection and cost suggestions
 */
const SUBSCRIPTION_CATALOG = {
  'Entertainment': [
    { name: 'Netflix', cost: 649, cycle: 'Monthly', costHint: '₹149–₹649/mo' },
    { name: 'Amazon Prime', cost: 299, cycle: 'Monthly', costHint: '₹299/mo or ₹1,499/yr' },
    { name: 'Disney+ Hotstar', cost: 299, cycle: 'Monthly', costHint: '₹299/mo or ₹1,499/yr' },
    { name: 'YouTube Premium', cost: 189, cycle: 'Monthly', costHint: '₹129–₹189/mo' },
    { name: 'Sony LIV', cost: 299, cycle: 'Monthly', costHint: '₹299/mo or ₹999/yr' },
    { name: 'Zee5', cost: 299, cycle: 'Monthly', costHint: '₹99–₹299/mo' },
    { name: 'JioCinema', cost: 29, cycle: 'Monthly', costHint: '₹29–₹89/mo' },
    { name: 'MX Player', cost: 99, cycle: 'Monthly', costHint: '₹99/mo' },
    { name: 'Apple TV+', cost: 99, cycle: 'Monthly', costHint: '₹99/mo' },
  ],
  'Music': [
    { name: 'Spotify', cost: 119, cycle: 'Monthly', costHint: '₹59–₹179/mo' },
    { name: 'Apple Music', cost: 99, cycle: 'Monthly', costHint: '₹49–₹149/mo' },
    { name: 'Gaana Plus', cost: 99, cycle: 'Monthly', costHint: '₹99/mo or ₹399/yr' },
    { name: 'JioSaavn Pro', cost: 99, cycle: 'Monthly', costHint: '₹99/mo or ₹399/yr' },
    { name: 'YouTube Music', cost: 139, cycle: 'Monthly', costHint: '₹99–₹189/mo' },
    { name: 'Amazon Music', cost: 0, cycle: 'Monthly', costHint: 'Free with Prime' },
  ],
  'News & Media': [
    { name: 'TOI+', cost: 199, cycle: 'Monthly', costHint: '₹199/mo' },
    { name: 'Hindustan Times Premium', cost: 299, cycle: 'Monthly', costHint: '₹299/mo' },
    { name: 'Business Standard', cost: 399, cycle: 'Monthly', costHint: '₹399/mo' },
    { name: 'The Hindu', cost: 150, cycle: 'Monthly', costHint: '₹150/mo' },
    { name: 'Economic Times', cost: 299, cycle: 'Monthly', costHint: '₹299/mo' },
    { name: 'Medium', cost: 400, cycle: 'Monthly', costHint: '~₹400/mo ($5)' },
  ],
  'Health & Fitness': [
    { name: 'Cult.fit', cost: 999, cycle: 'Monthly', costHint: '₹999–₹2,499/mo' },
    { name: 'HealthifyMe', cost: 499, cycle: 'Monthly', costHint: '₹499–₹1,499/mo' },
    { name: 'Gym Membership', cost: 1500, cycle: 'Monthly', costHint: '₹1,000–₹3,000/mo' },
    { name: 'Strava', cost: 499, cycle: 'Monthly', costHint: '₹499/mo or ₹4,999/yr' },
    { name: 'Headspace', cost: 460, cycle: 'Monthly', costHint: '~₹460/mo ($5.99)' },
    { name: 'MyFitnessPal', cost: 799, cycle: 'Monthly', costHint: '₹799/mo' },
  ],
  'Professional': [
    { name: 'LinkedIn Premium', cost: 2500, cycle: 'Monthly', costHint: '₹1,500–₹6,000/mo' },
    { name: 'Upwork Freelancer Plus', cost: 1200, cycle: 'Monthly', costHint: '~₹1,200/mo ($14.99)' },
    { name: 'Fiverr Seller Plus', cost: 830, cycle: 'Monthly', costHint: '~₹830/mo ($11)' },
    { name: 'Behance Portfolio', cost: 0, cycle: 'Monthly', costHint: 'Free (included with Adobe CC)' },
  ],
  'Education': [
    { name: 'Coursera Plus', cost: 3200, cycle: 'Monthly', costHint: '~₹3,200/mo ($39)' },
    { name: 'Udemy Business', cost: 2400, cycle: 'Monthly', costHint: '~₹2,400/mo ($30)' },
    { name: 'Unacademy', cost: 999, cycle: 'Monthly', costHint: '₹499–₹2,999/mo' },
    { name: "BYJU'S", cost: 1999, cycle: 'Monthly', costHint: '₹999–₹3,999/mo' },
    { name: 'Duolingo Plus', cost: 650, cycle: 'Monthly', costHint: '~₹650/mo' },
    { name: 'Skillshare', cost: 1200, cycle: 'Monthly', costHint: '~₹1,200/mo ($14)' },
    { name: 'Brilliant', cost: 990, cycle: 'Monthly', costHint: '~₹990/mo ($12.49)' },
  ],
  'Software Dev': [
    { name: 'GitHub Pro', cost: 330, cycle: 'Monthly', costHint: '~₹330/mo ($4)' },
    { name: 'GitHub Copilot', cost: 820, cycle: 'Monthly', costHint: '~₹820/mo ($10)' },
    { name: 'Vercel Pro', cost: 1650, cycle: 'Monthly', costHint: '~₹1,650/mo ($20)' },
    { name: 'Netlify Pro', cost: 1560, cycle: 'Monthly', costHint: '~₹1,560/mo ($19)' },
    { name: 'AWS', cost: 2000, cycle: 'Monthly', costHint: 'Variable — ₹500–₹10,000+' },
    { name: 'DigitalOcean', cost: 500, cycle: 'Monthly', costHint: '₹400–₹5,000/mo' },
    { name: 'Heroku', cost: 580, cycle: 'Monthly', costHint: '~₹580/mo ($7)' },
    { name: 'JetBrains', cost: 1300, cycle: 'Monthly', costHint: '~₹1,300/mo ($16.90)' },
  ],
  'Design': [
    { name: 'Figma Pro', cost: 990, cycle: 'Monthly', costHint: '~₹990/mo ($12)' },
    { name: 'Adobe CC', cost: 1675, cycle: 'Monthly', costHint: '₹1,675/mo (all apps)' },
    { name: 'Canva Pro', cost: 1070, cycle: 'Monthly', costHint: '₹500–₹1,070/mo' },
    { name: 'Framer', cost: 410, cycle: 'Monthly', costHint: '~₹410/mo ($5)' },
    { name: 'Miro', cost: 660, cycle: 'Monthly', costHint: '~₹660/mo ($8)' },
    { name: 'InVision', cost: 1240, cycle: 'Monthly', costHint: '~₹1,240/mo ($15)' },
  ],
  'Productivity': [
    { name: 'Notion', cost: 660, cycle: 'Monthly', costHint: '~₹660/mo ($8)' },
    { name: 'Notion AI', cost: 820, cycle: 'Monthly', costHint: '~₹820/mo ($10)' },
    { name: 'ChatGPT Plus', cost: 1660, cycle: 'Monthly', costHint: '~₹1,660/mo ($20)' },
    { name: 'Claude Pro', cost: 1660, cycle: 'Monthly', costHint: '~₹1,660/mo ($20)' },
    { name: 'Todoist Pro', cost: 330, cycle: 'Monthly', costHint: '~₹330/mo ($4)' },
    { name: 'Evernote', cost: 580, cycle: 'Monthly', costHint: '~₹580/mo ($7.99)' },
    { name: 'Grammarly', cost: 980, cycle: 'Monthly', costHint: '~₹980/mo ($12)' },
    { name: 'Microsoft 365', cost: 490, cycle: 'Monthly', costHint: '₹420–₹490/mo' },
    { name: 'Google Workspace', cost: 250, cycle: 'Monthly', costHint: '₹136–₹1,380/user/mo' },
  ],
  'Cloud Storage': [
    { name: 'Google One', cost: 130, cycle: 'Monthly', costHint: '₹130–₹650/mo' },
    { name: 'iCloud+', cost: 75, cycle: 'Monthly', costHint: '₹75–₹749/mo' },
    { name: 'Dropbox Plus', cost: 820, cycle: 'Monthly', costHint: '~₹820/mo ($9.99)' },
    { name: 'OneDrive', cost: 140, cycle: 'Monthly', costHint: '₹140/mo (standalone)' },
  ],
  'Finance & Legal': [
    { name: 'ClearTax', cost: 250, cycle: 'Monthly', costHint: '₹250/mo or ₹1,499/yr' },
    { name: 'Quicko', cost: 199, cycle: 'Monthly', costHint: '₹199/mo' },
    { name: 'CA Retainer', cost: 3000, cycle: 'Monthly', costHint: '₹1,500–₹5,000/mo' },
    { name: 'Zerodha (Kite)', cost: 200, cycle: 'Monthly', costHint: '₹200/mo' },
    { name: 'Tally Prime', cost: 750, cycle: 'Monthly', costHint: '₹750/mo or ₹9,000/yr' },
  ],
  'Telecom': [
    { name: 'Jio', cost: 349, cycle: 'Monthly', costHint: '₹199–₹999/mo' },
    { name: 'Airtel', cost: 349, cycle: 'Monthly', costHint: '₹179–₹999/mo' },
    { name: 'Vi (Vodafone Idea)', cost: 299, cycle: 'Monthly', costHint: '₹169–₹699/mo' },
    { name: 'BSNL', cost: 199, cycle: 'Monthly', costHint: '₹108–₹599/mo' },
    { name: 'Airtel Fibre', cost: 799, cycle: 'Monthly', costHint: '₹499–₹3,999/mo' },
    { name: 'Jio Fiber', cost: 599, cycle: 'Monthly', costHint: '₹399–₹8,499/mo' },
  ],
  'Gaming': [
    { name: 'PlayStation Plus', cost: 499, cycle: 'Monthly', costHint: '₹499/mo or ₹2,999/yr' },
    { name: 'Xbox Game Pass', cost: 499, cycle: 'Monthly', costHint: '₹349–₹699/mo' },
    { name: 'Nintendo Switch Online', cost: 165, cycle: 'Monthly', costHint: '~₹165/mo ($3.99)' },
    { name: 'Steam (Custom)', cost: 0, cycle: 'Monthly', costHint: 'Per-purchase' },
    { name: 'Epic Games', cost: 0, cycle: 'Monthly', costHint: 'Free games weekly' },
  ],
  'Home & Utilities': [
    { name: 'Tata Sky / DTH', cost: 350, cycle: 'Monthly', costHint: '₹200–₹800/mo' },
    { name: 'Electricity AMC', cost: 300, cycle: 'Monthly', costHint: '₹200–₹500/mo' },
    { name: 'Water Filter Service', cost: 200, cycle: 'Monthly', costHint: '₹150–₹400/mo' },
    { name: 'Home Security', cost: 500, cycle: 'Monthly', costHint: '₹300–₹1,000/mo' },
    { name: 'Magazine Subscription', cost: 200, cycle: 'Monthly', costHint: '₹100–₹500/mo' },
  ],
  'Business SaaS': [
    { name: 'Zoho One', cost: 1000, cycle: 'Monthly', costHint: '₹1,000/user/mo' },
    { name: 'Freshdesk', cost: 1200, cycle: 'Monthly', costHint: '~₹1,200/agent/mo' },
    { name: 'Razorpay', cost: 0, cycle: 'Monthly', costHint: '2% per txn (no monthly)' },
    { name: 'Mailchimp', cost: 1100, cycle: 'Monthly', costHint: '~₹1,100/mo ($13)' },
    { name: 'Slack Pro', cost: 580, cycle: 'Monthly', costHint: '~₹580/user/mo ($7.25)' },
    { name: 'HubSpot', cost: 3700, cycle: 'Monthly', costHint: '~₹3,700/mo ($45)' },
  ],
  'Security': [
    { name: 'NordVPN', cost: 350, cycle: 'Monthly', costHint: '₹210–₹990/mo' },
    { name: 'ExpressVPN', cost: 690, cycle: 'Monthly', costHint: '~₹690/mo ($8.32)' },
    { name: '1Password', cost: 250, cycle: 'Monthly', costHint: '~₹250/mo ($2.99)' },
    { name: 'Bitwarden Premium', cost: 85, cycle: 'Monthly', costHint: '~₹85/mo ($1)' },
    { name: 'Kaspersky', cost: 250, cycle: 'Monthly', costHint: '₹250/mo or ₹1,499/yr' },
    { name: 'Norton 360', cost: 330, cycle: 'Monthly', costHint: '₹330/mo or ₹2,999/yr' },
  ],
  // Legacy categories map to same services
  'Streaming': [],   // Use 'Entertainment' catalog
  'Development': [], // Use 'Software Dev' catalog
  'Learning': [],    // Use 'Education' catalog
  'Communication': [],
  'Finance': [],     // Use 'Finance & Legal' catalog
};

module.exports = {
  CATEGORIES,
  USER_CATEGORIES,
  BILLING_CYCLES,
  SUBSCRIPTION_STATUSES,
  ROLES,
  HEALTH_SCORE,
  SUBSCRIPTION_CATALOG,
};
