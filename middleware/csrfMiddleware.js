const { doubleCsrf } = require('csrf-csrf');

/**
 * CSRF protection middleware using Double Submit Cookie pattern.
 * Provides:
 *  - invalidCsrfTokenError (for error handling)
 *  - generateCsrfToken (to create individual tokens for views)
 *  - doubleCsrfProtection (express middleware)
 *  - location of the cookie (set to __Host- for security if possible, though localhost needs flexibility)
 */
const {
  invalidCsrfTokenError,
  generateCsrfToken,
  validateRequest,
  doubleCsrfProtection,
} = doubleCsrf({
  getSecret: () => process.env.CSRF_SECRET || 'subwise_fallback_csrf_secret_32_chars_min',
  cookieName: '_csrf', // Standard name
  cookieOptions: {
    httpOnly: true,
    sameSite: 'lax',
    secure: false, // development
    path: '/',
  },
  getSessionIdentifier: (req) => req.sessionID || 'anonymous-session',
  getTokenFromRequest: (req) => req.body._csrf || req.headers['x-csrf-token'],
});

module.exports = {
  invalidCsrfTokenError,
  generateCsrfToken,
  validateRequest,
  doubleCsrfProtection,
};
