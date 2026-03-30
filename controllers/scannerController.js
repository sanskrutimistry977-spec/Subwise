/**
 * scannerController.js
 * GET  /scanner              — scanner page + scan history
 * POST /scanner/upload       — upload → AI extraction → save → redirect to review
 * GET  /scanner/review/:id   — review/edit extracted fields
 * POST /scanner/apply/:id    — confirm → create Subscription
 * POST /scanner/delete/:id   — delete scan record
 */
const Subscription      = require('../models/Subscription');
const ScannedDocument   = require('../models/ScannedDocument');
const { extractFromBuffer }  = require('../services/scannerService');
const { createNotification } = require('../services/notificationService');
const { calculateHealthScore } = require('../services/healthScore');
const { CATEGORIES, USER_CATEGORIES, BILLING_CYCLES } = require('../config/constants');

// Flash messages per skipReason
const SKIP_MESSAGES = {
  pdf:            'PDF uploaded — converting and extracting text. Please review the details below.',
  no_data:        'Automatic extraction could not detect any readable text. Please fill in the details manually.',
  low_confidence: 'Automatic extraction could not detect all fields. Please review and complete manually.',
  api_error:      'OCR extraction failed. Please fill in the details manually below.',
};

// ── GET /scanner ──────────────────────────────────────────────────────────────
const getScannerPage = async (req, res, next) => {
  try {
    const scans = await ScannedDocument.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();

    res.render('user/scanner', {
      title:     'Free Offline Scanner',
      layout:    'layouts/main',
      active:    'scanner',
      scans,
      hasApiKey: true, // Always true now as it's free/local
    });
  } catch (err) { next(err); }
};

// ── POST /scanner/upload ──────────────────────────────────────────────────────
const uploadAndExtract = async (req, res, next) => {
  try {
    if (!req.file) {
      req.flash('error', 'No file uploaded. Please choose a PDF, PNG, or JPG.');
      return res.redirect('/scanner');
    }

    const { buffer, mimetype, originalname, size } = req.file;
    const extMap = {
      'image/png': 'png', 'image/jpeg': 'jpg', 'image/jpg': 'jpg',
      'image/webp': 'webp', 'application/pdf': 'pdf',
    };
    const fileType = extMap[mimetype] || 'jpg';

    // extractFromBuffer uses Local Tesseract OCR now
    const { extracted, confidence, rawText, skipReason } = await extractFromBuffer(buffer, mimetype, originalname);

    const ocrWorked = skipReason === null && (extracted.serviceName || extracted.cost);
    const status    = ocrWorked ? 'reviewed' : 'failed';

    const scan = await ScannedDocument.create({
      userId:       req.user._id,
      fileName:     originalname,
      fileType,
      fileSizeKb:   Math.round(size / 1024),
      extracted:    extracted || {},
      confidence:   confidence || 0,
      rawText,
      status,
      errorMessage: status === 'failed' ? (SKIP_MESSAGES[skipReason] || 'Could not extract data') : null,
    });

    if (ocrWorked) {
      await createNotification({
        userId:  req.user._id,
        type:    'scan',
        title:   'Scan complete',
        message: `Extracted "${extracted.serviceName || 'subscription'}" Details — review and confirm.`,
      });
      req.flash('success', 'OCR complete! Review the extracted details and confirm.');
    } else {
      req.flash('error', SKIP_MESSAGES[skipReason] || 'Extraction limited. Please fill in details manually.');
    }

    res.redirect('/scanner/review/' + scan._id);
  } catch (err) { next(err); }
};

// ── GET /scanner/review/:id ───────────────────────────────────────────────────
const getReviewPage = async (req, res, next) => {
  try {
    const scan = await ScannedDocument.findOne({
      _id:    req.params.id,
      userId: req.user._id,
    }).lean();

    if (!scan) {
      req.flash('error', 'Scan not found.');
      return res.redirect('/scanner');
    }

    res.render('user/scanner-review', {
      title:         'Review Scan',
      layout:        'layouts/main',
      active:        'scanner',
      scan,
      CATEGORIES: USER_CATEGORIES,
      BILLING_CYCLES,
    });
  } catch (err) { next(err); }
};

// ── POST /scanner/apply/:id ───────────────────────────────────────────────────
const applyScan = async (req, res, next) => {
  try {
    const scan = await ScannedDocument.findOne({
      _id:    req.params.id,
      userId: req.user._id,
    });

    if (!scan) {
      req.flash('error', 'Scan not found.');
      return res.redirect('/scanner');
    }

    const { serviceName, planName, category, cost, billingCycle, startDate, nextBillingDate, notes } = req.body;
    const numCost = parseFloat(cost) || 0;

    const parsedStart    = startDate ? new Date(startDate) : new Date();
    const parsedNextBill = nextBillingDate
      ? new Date(nextBillingDate)
      : (() => { const d = new Date(); d.setMonth(d.getMonth() + 1); return d; })();

    const sub = await Subscription.create({
      userId:          req.user._id,
      serviceName:     serviceName?.trim(),
      planName:        planName?.trim() || 'Standard',
      category,
      cost:            numCost,
      billingCycle,
      startDate:       parsedStart,
      nextBillingDate: parsedNextBill,
      healthScore:     calculateHealthScore(50, numCost),
      notes:           notes?.trim() || null,
    });

    scan.status               = 'applied';
    scan.linkedSubscriptionId = sub._id;
    await scan.save();

    req.flash('success', '"' + serviceName + '" added successfully from your scan!');
    res.redirect('/subscriptions/' + sub._id);
  } catch (err) { next(err); }
};

// ── POST /scanner/delete/:id ──────────────────────────────────────────────────
const deleteScan = async (req, res, next) => {
  try {
    await ScannedDocument.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
    req.flash('success', 'Scan record deleted.');
    res.redirect('/scanner');
  } catch (err) { next(err); }
};

module.exports = { getScannerPage, uploadAndExtract, getReviewPage, applyScan, deleteScan };
