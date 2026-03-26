/**
 * Parses raw text from receipts to extract subscription fields.
 */

const SERVICE_KEYWORDS = [
  'Netflix', 'Spotify', 'Amazon', 'Adobe', 'Microsoft', 
  'YouTube', 'Apple', 'Google', 'Notion', 'ChatGPT',
  'Disney', 'Hulu', 'LinkedIn', 'Jio', 'Airtel', 'Hotstar'
];

const BILLING_CYCLE_KEYWORDS = {
  'Monthly': [/monthly/i, /per month/i, /every month/i, /\/mo/i],
  'Yearly': [/annual/i, /yearly/i, /per year/i, /every year/i, /\/yr/i],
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

  // 1. Detect Service Name
  for (const keyword of SERVICE_KEYWORDS) {
    if (new RegExp(keyword, 'i').test(text)) {
      result.service_name = keyword;
      break;
    }
  }

  // 2. Detect Amount (₹, $, or just digits)
  // Regex: ₹?\s?\d{2,5} as requested, but refined for decimal
  const amountMatch = text.match(/(?:₹|\$|INR)\s?(\d+(?:\.\d{2})?)/i) || text.match(/Total\s?Amount:? (?:₹|\$|INR)?\s?(\d+(?:\.\d{2})?)/i) || text.match(/(\d{2,5}(?:\.\d{2})?)/);
  if (amountMatch) {
    result.amount = parseFloat(amountMatch[1]);
  }

  // 3. Detect Billing Cycle
  for (const [cycle, patterns] of Object.entries(BILLING_CYCLE_KEYWORDS)) {
    if (patterns.some(p => p.test(text))) {
      result.billing_cycle = cycle;
      break;
    }
  }

  // 4. Detect Date (DD/MM/YYYY or YYYY-MM-DD)
  const dateMatch = text.match(/(\d{2}[/-]\d{2}[/-]\d{4})/) || text.match(/(\d{4}-\d{2}-\d{2})/);
  if (dateMatch) {
    // Attempt to normalize date format
    try {
      const parts = dateMatch[1].split(/[/-]/);
      if (parts[0].length === 4) {
        result.start_date = dateMatch[1];
      } else {
        // Assume DD/MM/YYYY -> YYYY-MM-DD
        result.start_date = `${parts[2]}-${parts[1]}-${parts[0]}`;
      }
    } catch {
      // Keep today as fallback
    }
  }

  // 5. Detect Plan Tier (Simple keyword detection)
  const planTiers = ['Premium', 'Standard', 'Pro', 'Basic', 'Gold', 'Family', 'Individual'];
  for (const tier of planTiers) {
    if (new RegExp(tier, 'i').test(text)) {
      result.plan_tier = tier;
      break;
    }
  }

  return result;
};

module.exports = { parseReceiptText };
