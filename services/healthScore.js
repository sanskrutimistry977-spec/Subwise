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
 * @param {number} usageFrequency - 0 to 100 (slider value)
 * @param {number} cost - Monthly cost in INR
 * @returns {number} Score between 20–100
 */
const calculateHealthScore = (usageFrequency, cost) => {
  const usage = Math.max(0, Math.min(100, parseInt(usageFrequency) || 50));
  const monthlyRupees = parseFloat(cost) || 0;

  let score = 0;

  // Usage contributes 70%
  score += usage * 0.7;

  // Cost contributes 30% (INR thresholds — aligned with frontend)
  if (monthlyRupees <= 500) {
    score += 30;
  } else if (monthlyRupees <= 1000) {
    score += 20;                                                    
  } else if (monthlyRupees <= 2000) {
    score += 10;
  } else {
    score += 5;
  }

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
