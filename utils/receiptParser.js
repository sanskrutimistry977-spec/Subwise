/**
 * Parses raw text from receipts to extract subscription fields.
 */

const SERVICE_KEYWORDS = [
  'Netflix', 'Spotify', 'Amazon', 'Adobe', 'Microsoft',
  'YouTube', 'Apple', 'Google', 'Notion', 'ChatGPT',
  'Disney', 'Hulu', 'LinkedIn', 'Jio', 'Airtel', 'Hotstar',
  'Disney\+Hotstar', 'Prime Video', 'HBO', 'ZEE5', 'Gaana', 'JioCinema'
];

const BILLING_CYCLE_KEYWORDS = {
  'Monthly': [/monthly/i, /per month/i, /every month/i, /\/mo\b/i, /month/i],
  'Yearly': [/annual/i, /yearly/i, /per year/i, /every year/i, /\/yr\b/i, /year/i],
};

const normalizeDate = (rawDate = '') => {
  const ymd = rawDate.match(/(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})/);
  if (ymd) return `${ymd[1]}-${String(ymd[2]).padStart(2, '0')}-${String(ymd[3]).padStart(2, '0')}`;

  const dmy = rawDate.match(/(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})/);
  if (dmy) return `${dmy[3]}-${String(dmy[2]).padStart(2, '0')}-${String(dmy[1]).padStart(2, '0')}`;

  return null;
};

const parseReceiptText = (text) => {
  const result = {
    service_name: null,
    plan_tier: null,
    amount: null,
    billing_cycle: 'Monthly',
    start_date: new Date().toISOString().split('T')[0],
  };

  if (!text) return result;

  const normalizedText = text.replace(/\u00A0/g, ' ').trim();

  // 1. Detect Service Name with direct keyword or paid-to pattern
  for (const keyword of SERVICE_KEYWORDS) {
    if (new RegExp(`\b${keyword.replace(/[+]/g, '\\+')}\b`, 'i').test(normalizedText)) {
      result.service_name = keyword;
      break;
    }
  }

  if (!result.service_name) {
    const paidMatch = normalizedText.match(/(?:Paid to|Payee|Beneficiary|Merchant)\s*[:\-]?\s*([A-Za-z0-9 &@\-+.]+)/i);
    if (paidMatch) {
      result.service_name = paidMatch[1].trim().split('\n')[0];
    }
  }

  // 2. Detect Amount with priority to currency tokens and context labels
  const amountCandidates = [];
  const currencyPatterns = /(?:₹|INR|Rs\.?|\$)\s*(\d{1,6}(?:\.\d{1,2})?)/gi;
  let match;
  while ((match = currencyPatterns.exec(normalizedText)) !== null) {
    amountCandidates.push(parseFloat(match[1]));
  }

  if (amountCandidates.length === 0) {
    const contextPatterns = /(?:Total(?:\s+Amount)?|Amount|Paid|Charge|Subscription)\s*[:\-]?\s*(?:₹|INR|Rs\.?|\$)?\s*(\d{1,6}(?:\.\d{1,2})?)/i;
    const contextMatch = normalizedText.match(contextPatterns);
    if (contextMatch) amountCandidates.push(parseFloat(contextMatch[1]));
  }

  if (amountCandidates.length > 0) {
    result.amount = Math.max(...amountCandidates);
  } else {
    const genericNumbers = [...normalizedText.matchAll(/\b(\d{1,6}(?:\.\d{1,2})?)\b/g)]
      .map((m) => parseFloat(m[1]))
      .filter(n => !Number.isNaN(n));

    const plausible = genericNumbers.filter(n => n > 2 && n < 10000);
    if (plausible.length) result.amount = Math.max(...plausible);
  }

  // 3. Detect Billing Cycle
  for (const [cycle, patterns] of Object.entries(BILLING_CYCLE_KEYWORDS)) {
    if (patterns.some(p => p.test(normalizedText))) {
      result.billing_cycle = cycle;
      break;
    }
  }

  // 4. Detect start date with strong labels first
  const dateLabels = [/Next Billing Date\s*[:\-]?\s*([\d\/-]+)/i, /Billing Date\s*[:\-]?\s*([\d\/-]+)/i, /Subscription Date\s*[:\-]?\s*([\d\/-]+)/i, /(\d{2}[\/-]\d{2}[\/-]\d{4})/, /(\d{4}-\d{2}-\d{2})/];
  for (const pattern of dateLabels) {
    const dmatch = normalizedText.match(pattern);
    if (dmatch && dmatch[1]) {
      const normalized = normalizeDate(dmatch[1]);
      if (normalized) {
        result.start_date = normalized;
        break;
      }
    }
  }

  // 5. Detect Plan Tier
  const planTiers = ['Premium', 'Standard', 'Pro', 'Basic', 'Gold', 'Family', 'Individual', 'Lite', 'Plus', 'Annual'];
  for (const tier of planTiers) {
    if (new RegExp(`\b${tier}\b`, 'i').test(normalizedText)) {
      result.plan_tier = tier;
      break;
    }
  }

  // 6. Fallback: service name from plan line if still missing
  if (!result.service_name) {
    const serviceHint = normalizedText.match(/(?:Service|Package|Subscription)\s*[:\-]?\s*([A-Za-z0-9 &@\-+.]+)/i);
    if (serviceHint) result.service_name = serviceHint[1].trim().split('\n')[0];
  }

  return result;
};

module.exports = { parseReceiptText };
