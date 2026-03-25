const { calculateHealthScore, getHealthLabel } = require('../../services/healthScore');

describe('healthScore Service', () => {
  describe('calculateHealthScore', () => {
    test('should return a high score for high usage and low cost', () => {
      const score = calculateHealthScore(100, 100); 
      expect(score).toBeGreaterThanOrEqual(80);
    });

    test('should return a low score for low usage and high cost', () => {
      const score = calculateHealthScore(10, 5000); 
      expect(score).toBeLessThanOrEqual(40);
    });

    test('should floor score at 20', () => {
      const score = calculateHealthScore(0, 1000000);
      expect(score).toBe(20);
    });

    test('should cap score at 100', () => {
      const score = calculateHealthScore(100, 1);
      expect(score).toBe(100);
    });
  });

  describe('getHealthLabel', () => {
    test('should return Excellent for score >= 80', () => {
      expect(getHealthLabel(85).level).toBe('excellent');
    });

    test('should return Poor for score < 40', () => {
      expect(getHealthLabel(30).level).toBe('poor');
    });
  });
});
