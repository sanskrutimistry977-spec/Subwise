/**
 * healthScore.js — Server-side Health Score calculation
 *
 * Algorithm: 3-factor scoring
 *   50% — Usage frequency (slider/computed)
 *   50% — Cost-per-use value
 *   Time decay applied when usage logs exist
 *   Minimum score: 20
 */

/**
 * Calculate health score for a subscription (basic — used at create/update time)
 * @param {number} usageFrequency - 0 to 100 (slider value)
 * @param {number} cost - Cost per billing cycle
 * @param {string} currency - Currency code (INR, USD, etc.)
 * @returns {number} Score between 20–100
 */
const calculateHealthScore = (usageFrequency, cost, currency = 'INR') => {
  const usage = Math.max(0, Math.min(100, parseInt(usageFrequency) || 50));
  const amount = parseFloat(cost) || 0;

  // Normalize to INR for threshold consistency
  const rates = { 'USD': 83, 'EUR': 90, 'GBP': 105, 'INR': 1 };
  const monthlyRupees = amount * (rates[currency] || 1);

  // Estimated uses per month based on 0-100 scale (100 = 30 days)
  const monthlyUses = (usage / 100) * 30; 
  
  // Prevent division by zero — minimum 1 use per month
  const actualUses = Math.max(1, monthlyUses);
  const costPerUse = monthlyRupees / actualUses;

  let score = 0;

  // Usage frequency contributes 50%
  score += usage * 0.5;

  // Cost-per-use value contributes 50%
  if (costPerUse <= 20)      score += 50;  // ₹20/use equivalent
  else if (costPerUse <= 50) score += 40;  
  else if (costPerUse <= 100)score += 25;  
  else                       score += 10;  

  // Normalize: cap at 100, floor at 20
  return Math.max(20, Math.min(100, Math.round(score)));
};

/**
 * Calculate health score with time-based decay from actual usage logs.
 * Used by the daily cron to keep scores honest over time.
 * @param {number} usageFrequency - 0 to 100
 * @param {number} cost - Cost per billing cycle
 * @param {Array} usageLog - Array of { loggedAt } entries
 * @param {string} currency - Currency code
 * @returns {number} Score between 20–100
 */
const calculateHealthScoreWithDecay = (usageFrequency, cost, usageLog = [], currency = 'INR') => {
  let baseScore = calculateHealthScore(usageFrequency, cost, currency);

  if (!usageLog || usageLog.length === 0) {
    // No usage data at all — apply mild penalty (user never logged usage)
    return Math.max(20, baseScore - 10);
  }

  // Find days since last usage
  const lastLog = usageLog[usageLog.length - 1];
  const daysSinceUse = Math.floor((new Date() - new Date(lastLog.loggedAt)) / (1000 * 60 * 60 * 24));

  // Apply decay based on inactivity
  if (daysSinceUse <= 3) {
    // Used recently — no penalty
  } else if (daysSinceUse <= 7) {
    baseScore -= 5;  // Mild decay
  } else if (daysSinceUse <= 14) {
    baseScore -= 10; // Noticeable decay
  } else if (daysSinceUse <= 30) {
    baseScore -= 20; // Significant decay
  } else {
    baseScore -= 30; // Heavy decay — clearly unused
  }

  return Math.max(20, Math.min(100, Math.round(baseScore)));
};

/**
 * Get health score label/description — mirrors frontend UI text
 * @param {number} score
 * @returns {{ label: string, level: string }}
 */
const getHealthLabel = (score) => {
  if (score >= 80) return { label: 'Excellent value', level: 'excellent' };
  if (score >= 60) return { label: 'Good value', level: 'good' };
  if (score >= 40) return { label: 'Fair value', level: 'fair' };
  return { label: 'Low value — consider cancelling', level: 'poor' };
};  

module.exports = { calculateHealthScore, calculateHealthScoreWithDecay, getHealthLabel };
