/**
 * emailService.js — SubWise Email Notifications
 * Polished HTML email templates for all transactional emails.
 * If MAIL_USER is not set, all functions are silent no-ops (safe for dev).
 */
const nodemailer = require('nodemailer');

let transporter = null;

const getTransporter = () => {
  if (transporter) return transporter;
  if (!process.env.MAIL_USER || !process.env.MAIL_PASS) return null;
  transporter = nodemailer.createTransport({
    host:   process.env.MAIL_HOST || 'smtp.gmail.com',
    port:   parseInt(process.env.MAIL_PORT || '587'),
    secure: process.env.MAIL_PORT === '465',
    auth: { user: process.env.MAIL_USER, pass: process.env.MAIL_PASS },
  });
  return transporter;
};

const FROM    = process.env.MAIL_FROM || 'SubWise <noreply@subwise.com>';
const APP_URL = process.env.FRONTEND_URL || 'http://localhost:3000';

const sendMail = async (options) => {
  const t = getTransporter();
  if (!t) {
    console.log('[EMAIL SKIPPED - not configured]', options.subject, '->', options.to);
    return false;
  }
  try {
    await t.sendMail({ from: FROM, ...options });
    console.log('[EMAIL SENT]', options.subject, '->', options.to);
    return true;
  } catch (err) {
    console.error('[EMAIL ERROR]', err.message);
    return false;
  }
};

// ── Shared wrapper HTML ──────────────────────────────────────────────────────
const wrapEmail = (title, accentColor, bodyHtml) => `
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${title}</title>
</head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:32px 16px;">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);">

        <!-- Header -->
        <tr>
          <td style="background:linear-gradient(135deg,${accentColor},${accentColor}dd);padding:28px 36px;">
            <table width="100%"><tr>
              <td>
                <div style="font-size:22px;font-weight:800;color:#ffffff;letter-spacing:-0.5px;">
                  📊 SubWise
                </div>
                <div style="font-size:13px;color:rgba(255,255,255,0.8);margin-top:2px;">Subscription Manager</div>
              </td>
            </tr></table>
          </td>
        </tr>

        <!-- Body -->
        <tr><td style="padding:32px 36px 24px;">${bodyHtml}</td></tr>

        <!-- Footer -->
        <tr>
          <td style="background:#f8fafc;padding:20px 36px;border-top:1px solid #e2e8f0;">
            <p style="margin:0;font-size:12px;color:#94a3b8;line-height:1.6;">
              You're receiving this from SubWise because notifications are enabled on your account.<br>
              <a href="${APP_URL}/profile" style="color:#0ea5e9;text-decoration:none;">Manage notification preferences</a>
              &nbsp;·&nbsp;
              <a href="${APP_URL}/dashboard" style="color:#0ea5e9;text-decoration:none;">Go to Dashboard</a>
            </p>
          </td>
        </tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`;

const btn = (url, text, color = '#0ea5e9') =>
  `<a href="${url}" style="display:inline-block;background:${color};color:#ffffff;padding:12px 28px;border-radius:8px;text-decoration:none;font-weight:700;font-size:14px;margin-top:8px;">${text}</a>`;

const infoRow = (label, value) =>
  `<tr>
    <td style="padding:10px 14px;font-size:13px;color:#64748b;border:1px solid #e2e8f0;background:#f8fafc;">${label}</td>
    <td style="padding:10px 14px;font-size:13px;font-weight:600;color:#0f172a;border:1px solid #e2e8f0;">${value}</td>
  </tr>`;

// ── 1. Renewal Reminder ───────────────────────────────────────────────────────
const sendRenewalReminder = async (toEmail, { user, subscription, daysUntil }) => {
  const urgencyColor = daysUntil <= 1 ? '#ef4444' : daysUntil <= 3 ? '#f59e0b' : '#0ea5e9';
  const urgencyLabel = daysUntil <= 1 ? '🚨 Due Tomorrow!' : daysUntil <= 3 ? '⚠️ Renewing Soon' : '📅 Upcoming Renewal';

  const body = `
    <h1 style="margin:0 0 6px;font-size:22px;font-weight:800;color:#0f172a;">${urgencyLabel}</h1>
    <p style="margin:0 0 20px;font-size:15px;color:#64748b;">
      Hi <strong style="color:#0f172a;">${user.name}</strong>, your <strong style="color:#0f172a;">${subscription.serviceName}</strong>
      subscription renews in <strong style="color:${urgencyColor};">${daysUntil} day${daysUntil !== 1 ? 's' : ''}</strong>.
    </p>

    <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin-bottom:24px;">
      ${infoRow('Service', subscription.serviceName)}
      ${infoRow('Plan', subscription.planName || 'Standard')}
      ${infoRow('Amount', `₹${subscription.cost} / ${subscription.billingCycle}`)}
      ${infoRow('Billing Date', new Date(subscription.nextBillingDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }))}
      ${infoRow('Category', subscription.category || '—')}
    </table>

    <p style="font-size:14px;color:#64748b;margin-bottom:16px;">
      Make sure you have sufficient balance or review this subscription if you no longer need it.
    </p>
    ${btn(`${APP_URL}/subscriptions`, 'Manage Subscriptions', urgencyColor)}
  `;

  return sendMail({
    to: toEmail,
    subject: `${daysUntil <= 1 ? '🚨' : '⏰'} ${subscription.serviceName} renews in ${daysUntil} day${daysUntil !== 1 ? 's' : ''} — SubWise`,
    html: wrapEmail('Renewal Reminder', urgencyColor, body),
  });
};

// ── 2. Welcome Email ──────────────────────────────────────────────────────────
const sendWelcomeEmail = async (toEmail, { name }) => {
  const body = `
    <h1 style="margin:0 0 6px;font-size:24px;font-weight:800;color:#0f172a;">Welcome aboard, ${name}! 🎉</h1>
    <p style="margin:0 0 24px;font-size:15px;color:#64748b;">
      You've joined SubWise — your smart subscription manager. Here's what you can do:
    </p>

    <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:24px;">
      <tr>
        <td style="padding:14px;background:#f0f9ff;border-radius:10px;margin-bottom:10px;display:block;">
          <div style="display:flex;gap:12px;">
            <span style="font-size:24px;">📦</span>
            <div>
              <div style="font-weight:700;color:#0f172a;font-size:14px;">Track Subscriptions</div>
              <div style="font-size:13px;color:#64748b;">Add all your services and never lose track of what you're paying.</div>
            </div>
          </div>
        </td>
      </tr>
      <tr><td style="height:8px;"></td></tr>
      <tr>
        <td style="padding:14px;background:#f0fdf4;border-radius:10px;">
          <div style="display:flex;gap:12px;">
            <span style="font-size:24px;">🔔</span>
            <div>
              <div style="font-weight:700;color:#0f172a;font-size:14px;">Get Renewal Reminders</div>
              <div style="font-size:13px;color:#64748b;">We'll email you before every charge so you're never surprised.</div>
            </div>
          </div>
        </td>
      </tr>
      <tr><td style="height:8px;"></td></tr>
      <tr>
        <td style="padding:14px;background:#fefce8;border-radius:10px;">
          <div style="display:flex;gap:12px;">
            <span style="font-size:24px;">💡</span>
            <div>
              <div style="font-weight:700;color:#0f172a;font-size:14px;">Discover Better Tools</div>
              <div style="font-size:13px;color:#64748b;">Browse our curated recommendations to find tools worth paying for.</div>
            </div>
          </div>
        </td>
      </tr>
    </table>

    ${btn(`${APP_URL}/dashboard`, 'Go to Your Dashboard →', '#0ea5e9')}
    <p style="margin-top:20px;font-size:13px;color:#94a3b8;">
      Tip: Set your monthly budget in <a href="${APP_URL}/profile" style="color:#0ea5e9;">Profile Settings</a> to get budget alerts.
    </p>
  `;

  return sendMail({
    to: toEmail,
    subject: `Welcome to SubWise, ${name}! 🎉`,
    html: wrapEmail('Welcome!', '#0ea5e9', body),
  });
};

// ── 3. Budget Alert ───────────────────────────────────────────────────────────
const sendBudgetAlert = async (toEmail, { name, spent, limit, currency = 'INR' }) => {
  const symbol = currency === 'USD' ? '$' : currency === 'EUR' ? '€' : '₹';
  const pct = Math.round((parseFloat(spent) / parseFloat(limit)) * 100);
  const isOver = pct >= 100;

  const body = `
    <h1 style="margin:0 0 6px;font-size:22px;font-weight:800;color:#0f172a;">
      ${isOver ? '🚨 Budget Exceeded!' : '⚠️ Budget Warning'}
    </h1>
    <p style="margin:0 0 20px;font-size:15px;color:#64748b;">
      Hi <strong style="color:#0f172a;">${name}</strong>,
      your monthly subscription spend has ${isOver ? 'exceeded' : 'reached'} 
      <strong style="color:${isOver ? '#ef4444' : '#f59e0b'};">${pct}%</strong> of your budget limit.
    </p>

    <!-- Progress bar -->
    <div style="background:#e2e8f0;border-radius:999px;height:12px;margin-bottom:16px;overflow:hidden;">
      <div style="background:${isOver ? '#ef4444' : '#f59e0b'};height:100%;width:${Math.min(pct, 100)}%;border-radius:999px;"></div>
    </div>

    <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin-bottom:24px;">
      ${infoRow('Monthly Spent', `<span style="color:${isOver ? '#ef4444' : '#f59e0b'};font-weight:700;">${symbol}${parseFloat(spent).toFixed(2)}</span>`)}
      ${infoRow('Your Budget', `${symbol}${parseFloat(limit).toFixed(2)}`)}
      ${infoRow('Usage', `${pct}%`)}
    </table>

    <p style="font-size:14px;color:#64748b;margin-bottom:16px;">
      Review your subscriptions to see which ones you can pause or cancel to stay within budget.
    </p>
    ${btn(`${APP_URL}/subscriptions`, 'Review Subscriptions', isOver ? '#ef4444' : '#f59e0b')}
    <p style="margin-top:12px;font-size:13px;color:#94a3b8;">
      You can update your budget limit in <a href="${APP_URL}/profile" style="color:#0ea5e9;">Profile Settings</a>.
    </p>
  `;

  return sendMail({
    to: toEmail,
    subject: `${isOver ? '🚨' : '⚠️'} SubWise Budget ${isOver ? 'Exceeded' : 'Warning'} — ${pct}% used`,
    html: wrapEmail('Budget Alert', isOver ? '#ef4444' : '#f59e0b', body),
  });
};

// ── 4. Password Reset ─────────────────────────────────────────────────────────
const sendPasswordResetEmail = async (toEmail, { name, resetToken }) => {
  const resetUrl = `${APP_URL}/reset-password/${resetToken}`;
  const body = `
    <h1 style="margin:0 0 6px;font-size:22px;font-weight:800;color:#0f172a;">Reset Your Password 🔐</h1>
    <p style="margin:0 0 20px;font-size:15px;color:#64748b;">
      Hi <strong style="color:#0f172a;">${name}</strong>, we received a request to reset your SubWise password.
      Click the button below — this link expires in <strong>1 hour</strong>.
    </p>
    ${btn(resetUrl, 'Reset My Password', '#ef4444')}
    <p style="margin-top:20px;font-size:13px;color:#94a3b8;">
      If you didn't request this, you can safely ignore this email. Your password won't change.
    </p>
  `;

  return sendMail({
    to: toEmail,
    subject: '🔐 SubWise: Reset your password',
    html: wrapEmail('Password Reset', '#ef4444', body),
  });
};

// ── 5. Inactivity Alert ───────────────────────────────────────────────────────
const sendInactivityAlert = async (toEmail, { name, serviceName, cost, billingCycle, daysSince }) => {
  const urgencyColor = daysSince >= 30 ? '#ef4444' : '#a855f7';
  const urgencyLabel = daysSince >= 30 ? '🔴 Subscription Unused' : '🟣 Usage Warning';

  const body = `
    <h1 style="margin:0 0 6px;font-size:22px;font-weight:800;color:#0f172a;">${urgencyLabel}</h1>
    <p style="margin:0 0 20px;font-size:15px;color:#64748b;">
      Hi <strong style="color:#0f172a;">${name}</strong>, we noticed you haven't logged any usage for 
      <strong style="color:#0f172a;">${serviceName}</strong> in <strong>${daysSince} days</strong>.
    </p>
    
    <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin-bottom:24px;">
      ${infoRow('Service', serviceName)}
      ${infoRow('Cost', `₹${cost} / ${billingCycle}`)}
      ${infoRow('Last Used', `${daysSince} days ago`)}
    </table>

    <p style="font-size:14px;color:#64748b;margin-bottom:16px;">
      If you're no longer using this service, you could save money by pausing or cancelling it.
    </p>
    ${btn(`${APP_URL}/subscriptions`, 'Review Subscriptions', urgencyColor)}
  `;

  return sendMail({
    to: toEmail,
    subject: `${daysSince >= 30 ? '🔴' : '🟣'} SubWise: ${serviceName} unused for ${daysSince} days`,
    html: wrapEmail('Inactivity Alert', urgencyColor, body),
  });
};

module.exports = {
  sendRenewalReminder,
  sendWelcomeEmail,
  sendPasswordResetEmail,
  sendBudgetAlert,
  sendInactivityAlert,
};
