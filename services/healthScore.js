/**
 * healthScore.js — Server-side Health Score calculation
 * Migrated from: SubWise/js/add-subscription.js → updateHealthScore()
 *
 * Algorithm: 3-factor scoring
 *   70% — Usage frequency
 *   30% — Cost reasonableness
 *   Minimum score: 20
 */

/**
 * Calculate health score for a subscription
 * Algorithm: Value-per-use calculation replacing the old static threshold formula
 * @param {number} usageFrequency - 0 to 100 (slider value)
 * @param {number} cost - Monthly cost in INR
 * @returns {number} Score between 20–100
 */
const calculateHealthScore = (usageFrequency, cost) => {
  const usageRaw = parseInt(usageFrequency);
  const usage = Math.max(0, Math.min(100, isNaN(usageRaw) ? 50 : usageRaw));
  const monthlyRupees = parseFloat(cost) || 0;

  // Estimated uses per month based on 0-100 scale (100 = 30 days)
  const monthlyUses = (usage / 100) * 30; 
  
  // Prevent division by almost-zero
  const actualUses = Math.max(0.1, monthlyUses);
  const costPerUse = monthlyRupees / actualUses;

  let score = 0;

  // Usage frequency contributes 50%
  score += usage * 0.5;

  // Cost-per-use value contributes 50%
  if (costPerUse <= 20)      score += 50;  // ₹20/use = excellent
  else if (costPerUse <= 50) score += 40;  // ₹50/use = good
  else if (costPerUse <= 100)score += 25;  // ₹100/use = fair
  else                       score += 10;  // >₹100/use = poor

  // Normalize: cap at 100, floor at 20
  return Math.max(20, Math.min(100, Math.round(score)));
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

module.exports = { calculateHealthScore, getHealthLabel };
