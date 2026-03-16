/**
 * scannerRoutes.js
 * Mounted at /scanner in server.js
 * Requires: npm install multer
 */
const express = require('express');
const multer  = require('multer');
const router  = express.Router();
const { verifyToken } = require('../middleware/authMiddleware');
const {
  getScannerPage, uploadAndExtract,
  getReviewPage, applyScan, deleteScan,
} = require('../controllers/scannerController');

// ── Multer — in-memory, no disk writes ───────────────────────────────────────
const upload = multer({
  storage: multer.memoryStorage(),
  limits:  { fileSize: 10 * 1024 * 1024 }, // 10 MB
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'application/pdf'];
    if (allowed.includes(file.mimetype)) return cb(null, true);
    cb(new Error('Only PDF, PNG, JPG, or WebP files are accepted.'), false);
  },
});

// ── Routes ────────────────────────────────────────────────────────────────────
router.get('/',             verifyToken, getScannerPage);
router.post('/upload',      verifyToken, upload.single('invoice'), uploadAndExtract);
router.get('/review/:id',   verifyToken, getReviewPage);
router.post('/apply/:id',   verifyToken, applyScan);
router.post('/delete/:id',  verifyToken, deleteScan);

// Multer / file-type errors
router.use((err, req, res, _next) => {
  req.flash('error', err.message || 'File upload failed.');
  res.redirect('/scanner');
});

module.exports = router;
