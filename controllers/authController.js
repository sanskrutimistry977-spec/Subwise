const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const User = require('../models/User');
const { sendWelcomeEmail, sendPasswordResetEmail } = require('../services/emailService');
const { ROLES } = require('../config/constants');

/**
 * Generate JWT token for a user
 */
const signToken = (userId) => {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d'
  });
};

/**
 * Send token via HTTP-only cookie + JSON response
 */
const sendTokenResponse = (user, statusCode, req, res) => {
  const token = signToken(user._id);

  const cookieOptions = {
    expires: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
    httpOnly: true, // Cannot be accessed by client-side JS
    secure: process.env.NODE_ENV === 'production', // HTTPS only in prod
    sameSite: 'lax'
  };

  res.cookie('token', token, cookieOptions);

  // Don't expose password in response
  user.password = undefined;

  return { token, user };
};

// ─── REGISTER ───────────────────────────────────────────────────────────────

const register = async (req, res, next) => {
  try {
    const { name, email, password, confirmPassword } = req.body;

    // Validation (mirrors frontend validation.js)
    if (!name || !email || !password || !confirmPassword) {
      req.flash('error', 'Please fill in all fields.');
      return res.redirect('/register');
    }
    if (password.length < 6) {
      req.flash('error', 'Password must be at least 6 characters.');
      return res.redirect('/register');
    }
    if (password !== confirmPassword) {
      req.flash('error', 'Passwords do not match.');
      return res.redirect('/register');
    }

    // Check for existing user
    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      req.flash('error', 'Account already exists. Please log in.');
      return res.redirect('/login');
    }

    // Create user — password hashed by pre-save hook in User model
    const user = await User.create({ name, email, password, role: ROLES.USER });

    // Send welcome email (fire-and-forget — don't block registration)
    sendWelcomeEmail(user.email, { name: user.name }).catch(() => {});

    req.flash('success', '✓ Account created! Please log in.');
    res.redirect('/login');
  } catch (err) {
    next(err);
  }
};

// ─── LOGIN ───────────────────────────────────────────────────────────────────

const login = async (req, res, next) => {
  try {
    const { email, password, role } = req.body;

    if (!email || !password || !role) {
      req.flash('error', 'Please fill in all fields.');
      return res.redirect('/login');
    }

    // Get user with password included (select: false by default)
    const user = await User.findOne({ email: email.toLowerCase() }).select('+password');

    if (!user || !(await user.comparePassword(password))) {
      req.flash('error', 'Invalid email or password.');
      return res.redirect('/login');
    }

    // Role mismatch guard
    if (user.role !== role) {
      req.flash('error', `This account is not a ${role} account.`);
      return res.redirect('/login');
    }

    // Issue token in cookie
    sendTokenResponse(user, 200, req, res);

    req.flash('success', `✓ Welcome back, ${user.name}!`);

    // Redirect based on role
    if (user.role === ROLES.ADMIN) {
      return res.redirect('/admin/dashboard');
    }
    res.redirect('/dashboard');
  } catch (err) {
    next(err);
  }
};

// ─── LOGOUT ──────────────────────────────────────────────────────────────────

const logout = (req, res) => {
  // Clear the auth cookie
  res.cookie('token', '', { expires: new Date(0), httpOnly: true });
  req.flash('success', 'Logged out successfully.');
  res.redirect('/login');
};

// ─── API: REGISTER ────────────────────────────────────────────────────────────
// For AJAX calls (future use / mobile clients)

const apiRegister = async (req, res, next) => {
  try {
    const { name, email, password } = req.body;

    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      return res.status(400).json({ success: false, message: 'Account already exists.' });
    }

    const user = await User.create({ name, email, password, role: ROLES.USER });
    const { token } = sendTokenResponse(user, 201, req, res);

    res.status(201).json({ success: true, token, user: { id: user._id, name: user.name, email: user.email, role: user.role } });
  } catch (err) {
    next(err);
  }
};

// ─── API: LOGIN ───────────────────────────────────────────────────────────────

const apiLogin = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required.' });
    }

    const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    const { token } = sendTokenResponse(user, 200, req, res);
    res.json({ success: true, token, user: { id: user._id, name: user.name, email: user.email, role: user.role } });
  } catch (err) {
    next(err);
  }
};

// ─── GET PROFILE ──────────────────────────────────────────────────────────────

const getProfile = async (req, res, next) => {
  try {
    res.render('user/profile', {
      title: 'My Profile',
      layout: 'layouts/main',
      pageUser: req.user,
      active: 'profile'
    });
  } catch (err) {
    next(err);
  }
};

// ─── UPDATE PROFILE ───────────────────────────────────────────────────────────

const updateProfile = async (req, res, next) => {
  try {
    const { name, phone, currency, budgetLimit, notificationsEnabled, reminderDays } = req.body;

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      { name, phone, currency, budgetLimit: budgetLimit || null, notificationsEnabled: !!notificationsEnabled, reminderDays: reminderDays || 3 },
      { new: true, runValidators: true }
    );

    // Update res.locals so EJS has fresh data
    res.locals.user = updatedUser;

    req.flash('success', 'Profile updated successfully.');
    res.redirect('/profile');
  } catch (err) {
    next(err);
  }
};

// ─── CHANGE PASSWORD ──────────────────────────────────────────────────────────

const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword, confirmNewPassword } = req.body;

    if (newPassword !== confirmNewPassword) {
      req.flash('error', 'New passwords do not match.');
      return res.redirect('/profile');
    }

    const user = await User.findById(req.user._id).select('+password');
    if (!(await user.comparePassword(currentPassword))) {
      req.flash('error', 'Current password is incorrect.');
      return res.redirect('/profile');
    }

    user.password = newPassword;
    await user.save(); // triggers pre-save hash hook

    req.flash('success', 'Password changed successfully.');
    res.redirect('/profile');
  } catch (err) {
    next(err);
  }
};

// ─── FORGOT PASSWORD ────────────────────────────────────────────────────────
const getForgotPasswordPage = (req, res) => {
  res.render('auth/forgot-password', {
    title: 'Forgot Password',
    layout: 'layouts/auth',
  });
};

const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    const user = await User.findOne({ email: email.toLowerCase() });

    if (!user) {
      req.flash('error', 'No account found with that email.');
      return res.redirect('/forgot-password');
    }

    // Generate token
    const resetToken = crypto.randomBytes(32).toString('hex');
    const hashedToken = crypto.createHash('sha256').update(resetToken).digest('hex');

    // Save to user
    user.passwordResetToken = hashedToken;
    user.passwordResetExpires = Date.now() + 3600000; // 1 hour
    await user.save({ validateBeforeSave: false });

    // Send email
    await sendPasswordResetEmail(user.email, { name: user.name, resetToken });

    req.flash('success', '✓ Reset link sent! Please check your email.');
    res.redirect('/forgot-password');
  } catch (err) {
    next(err);
  }
};

const getResetPasswordPage = async (req, res) => {
  try {
    const hashedToken = crypto.createHash('sha256').update(req.params.token).digest('hex');
    const user = await User.findOne({
      passwordResetToken: hashedToken,
      passwordResetExpires: { $gt: Date.now() }
    });

    if (!user) {
      req.flash('error', 'Reset link is invalid or has expired.');
      return res.redirect('/forgot-password');
    }

    res.render('auth/reset-password', {
      title: 'Reset Password',
      layout: 'layouts/auth',
      token: req.params.token
    });
  } catch (err) {
    res.redirect('/forgot-password');
  }
};

const resetPassword = async (req, res, next) => {
  try {
    const { password, confirmPassword } = req.body;

    if (password !== confirmPassword) {
      req.flash('error', 'Passwords do not match.');
      return res.redirect(`/reset-password/${req.params.token}`);
    }

    const hashedToken = crypto.createHash('sha256').update(req.params.token).digest('hex');
    const user = await User.findOne({
      passwordResetToken: hashedToken,
      passwordResetExpires: { $gt: Date.now() }
    }).select('+password');

    if (!user) {
      req.flash('error', 'Reset link is invalid or has expired.');
      return res.redirect('/forgot-password');
    }

    // Set new password (pre-save hook will hash it)
    user.password = password;
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;
    await user.save();

    req.flash('success', '✓ Password reset! You can now log in.');
    res.redirect('/login');
  } catch (err) {
    next(err);
  }
};

module.exports = {
  register,
  login,
  logout,
  apiRegister,
  apiLogin,
  getProfile,
  updateProfile,
  changePassword,
  getForgotPasswordPage,
  forgotPassword,
  getResetPasswordPage,
  resetPassword,
};
