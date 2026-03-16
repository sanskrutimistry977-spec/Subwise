const jwt = require('jsonwebtoken');
const User = require('../models/User');

/**
 * verifyToken — protects all authenticated routes
 * Reads JWT from cookie (preferred) or Authorization header
 */
const verifyToken = async (req, res, next) => {
  try {
    // 1. Get token from cookie OR Authorization header
    let token = req.cookies?.token || req.headers.authorization?.split(' ')[1];

    if (!token) {
      // For API routes → return JSON error
      if (req.path.startsWith('/api/')) {
        return res.status(401).json({ success: false, message: 'Not authenticated. Please log in.' });
      }
      // For view routes → redirect to login
      req.flash('error', 'Please log in to continue.');
      return res.redirect('/login');
    }

    // 2. Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // 3. Check user still exists in DB
    const user = await User.findById(decoded.id);
    if (!user || !user.isActive) {
      if (req.path.startsWith('/api/')) {
        return res.status(401).json({ success: false, message: 'User no longer exists.' });
      }
      return res.redirect('/login');
    }

    // 4. Attach user to request — available in all downstream middleware/controllers
    req.user = user;
    res.locals.user = user; // Available in EJS templates

    next();
  } catch (error) {
    // Token expired or invalid
    if (req.path.startsWith('/api/')) {
      return res.status(401).json({ success: false, message: 'Invalid or expired token.' });
    }
    req.flash('error', 'Session expired. Please log in again.');
    res.redirect('/login');
  }
};

/**
 * optionalAuth — attaches user if token exists, but does NOT block
 * Use on public pages that show different content when logged in (e.g. landing page)
 */
const optionalAuth = async (req, res, next) => {
  try {
    const token = req.cookies?.token || req.headers.authorization?.split(' ')[1];
    if (token) {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id);
      if (user && user.isActive) {
        req.user = user;
        res.locals.user = user;
      }
    }
  } catch (_) {
    // Silently fail — user just won't be attached
  }
  next();
};

module.exports = { verifyToken, optionalAuth };
