/**
 * Parses raw text from receipts to extract subscription fields.
 */

const { SUBSCRIPTION_CATALOG } = require('../config/constants');

// Auto-generate service keywords from the full 80+ service catalog
const SERVICE_KEYWORDS = [];
Object.values(SUBSCRIPTION_CATALOG).forEach(services => {
  services.forEach(s => {
    if (s.name && !SERVICE_KEYWORDS.includes(s.name)) {
      SERVICE_KEYWORDS.push(s.name);
    }
  });
});
// Add common variations not in catalog
['Swiggy', 'Zomato', 'Uber', 'Ola', 'PhonePe', 'Paytm', 'CRED', 'Groww', 'Zerodha',
 'Flipkart', 'Myntra', 'BigBasket', 'Dunzo', 'Urban Company', 'Practo',
 'Licious', 'BlinkIt', 'Nykaa'].forEach(name => {
  if (!SERVICE_KEYWORDS.includes(name)) SERVICE_KEYWORDS.push(name);
});

const BILLING_CYCLE_KEYWORDS = {
  'Monthly': [/monthly/i, /per month/i, /every month/i, /\/mo/i, /p\.m\./i],
  'Quarterly': [/quarterly/i, /per quarter/i, /every 3 months/i, /3 months/i],
  'Half-Yearly': [/half[- ]?yearly/i, /semi[- ]?annual/i, /6 months/i, /every 6 months/i],
  'Yearly': [/annual/i, /yearly/i, /per year/i, /every year/i, /\/yr/i, /per annum/i, /p\.a\./i],
};

const parseReceiptText = (text) => {
  const result = {
    service_name: null,
    plan_tier: null,
    amount: null,
    billing_cycle: 'Monthly', // Default
    start_date: new Date().toISOString().split('T')[0],
  };

  if (!text) return result;

  // 1. Detect Service Name (longest match first to prefer "Amazon Prime" over "Amazon")
  const sortedKeywords = [...SERVICE_KEYWORDS].sort((a, b) => b.length - a.length);
  for (const keyword of sortedKeywords) {
    if (new RegExp(keyword.replace(/[+.]/g, '\\$&'), 'i').test(text)) {
      result.service_name = keyword;
      break;
    }
  }

  // 2. Detect Amount — handle Indian formats: ₹649, Rs. 649, Rs 649.00, INR 649/-, ₹1,649.00
  const amountPatterns = [
    /(?:₹|Rs\.?|INR)\s?([\d,]+(?:\.\d{1,2})?)\/?-?/i,
    /(?:Total|Amount|Charge|Price|Cost|Bill|Fee)[:\s]*(?:₹|Rs\.?|INR)?\s?([\d,]+(?:\.\d{1,2})?)/i,
    /(?:Paid|Debited|Deducted)[:\s]*(?:₹|Rs\.?|INR)?\s?([\d,]+(?:\.\d{1,2})?)/i,
  ];
  for (const pattern of amountPatterns) {
    const match = text.match(pattern);
    if (match) {
      result.amount = parseFloat(match[1].replace(/,/g, ''));
      if (result.amount > 0) break;
    }
  }

  // 3. Detect Billing Cycle
  for (const [cycle, patterns] of Object.entries(BILLING_CYCLE_KEYWORDS)) {
    if (patterns.some(p => p.test(text))) {
      result.billing_cycle = cycle;
      break;
    }
  }

  // 4. Detect Date (DD/MM/YYYY, DD-MM-YYYY, YYYY-MM-DD, DD Mon YYYY)
  const dateMatch = text.match(/(\d{2}[/-]\d{2}[/-]\d{4})/) 
    || text.match(/(\d{4}-\d{2}-\d{2})/)
    || text.match(/(\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{4})/i);
  if (dateMatch) {
    try {
      const raw = dateMatch[1];
      const parts = raw.split(/[/-]/);
      if (parts.length === 3 && parts[0].length === 4) {
        result.start_date = raw;
      } else if (parts.length === 3) {
        // Assume DD/MM/YYYY -> YYYY-MM-DD
        result.start_date = `${parts[2]}-${parts[1]}-${parts[0]}`;
      } else {
        // "15 Mar 2026" format
        const d = new Date(raw);
        if (!isNaN(d)) result.start_date = d.toISOString().split('T')[0];
      }
    } catch {
      // Keep today as fallback
    }
  }

  // 5. Detect Plan Tier
  const planTiers = ['Premium', 'Standard', 'Pro', 'Basic', 'Gold', 'Silver', 'Platinum',
    'Family', 'Individual', 'Student', 'Enterprise', 'Plus', 'Lite', 'Starter', 'Business'];
  for (const tier of planTiers) {
    if (new RegExp('\\b' + tier + '\\b', 'i').test(text)) {
      result.plan_tier = tier;
      break;
    }
  }

  return result;
};

module.exports = { parseReceiptText };
