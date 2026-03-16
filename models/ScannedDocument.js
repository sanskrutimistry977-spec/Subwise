/**
 * ScannedDocument.js — Tracks every invoice/receipt the user uploads
 *
 * Status pipeline:
 *   pending  → AI is still processing
 *   reviewed → fields shown to user for confirmation
 *   applied  → user confirmed; a Subscription was created
 *   failed   → AI could not extract useful data
 */
const mongoose = require('mongoose');

const scannedDocumentSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    fileName:   { type: String, default: 'upload' },
    fileType:   { type: String, enum: ['pdf', 'png', 'jpg', 'jpeg', 'webp'], required: true },
    fileSizeKb: { type: Number, default: 0 },

    // AI-extracted fields (all optional — AI may not always find everything)
    extracted: {
      serviceName:     { type: String, default: null },
      planName:        { type: String, default: null },
      cost:            { type: Number, default: null },
      currency:        { type: String, default: 'INR' },
      billingCycle:    { type: String, default: null },
      nextBillingDate: { type: Date,   default: null },
      category:        { type: String, default: null },
    },

    // 0.0–1.0 confidence score derived from how many key fields were extracted
    confidence: { type: Number, default: 0 },

    status: {
      type: String,
      enum: ['pending', 'reviewed', 'applied', 'failed'],
      default: 'pending',
    },

    // Set once user confirms and a Subscription is created
    linkedSubscriptionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subscription',
      default: null,
    },

    // Raw AI response text (for debugging)
    rawText:      { type: String, default: null },
    errorMessage: { type: String, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('ScannedDocument', scannedDocumentSchema);
