// App-wide constants — mirrors what was hardcoded in frontend JS

const CATEGORIES = [
  'Streaming',
  'Productivity',
  'Design',
  'Development',
  'Learning',
  'Gaming',
  'Music',
  'Cloud Storage',
  'Communication',
  'Finance',
  'Health & Fitness',
  'News & Media',
  'Security',
  'Other'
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

module.exports = {
  CATEGORIES,
  BILLING_CYCLES,
  SUBSCRIPTION_STATUSES,
  ROLES,
  HEALTH_SCORE
};
