const mongoose = require('mongoose');
const { CATEGORIES, BILLING_CYCLES, SUBSCRIPTION_STATUSES } = require('../config/constants');

// Usage log subdocument — tracks each time user logs usage
const usageLogSchema = new mongoose.Schema(
  {
    loggedAt: { type: Date, default: Date.now },
    note: { type: String, default: null }
  },
  { _id: false }
);

const subscriptionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true // Fast lookup by user
    },
    planId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Plan',
      default: null // null = manual subscription, not from plans catalog
    },

    // Core fields (mapped from add-subscription.html)
    serviceName: {
      type: String,
      required: [true, 'Service name is required'],
      trim: true
    },
    planName: {
      type: String,
      default: 'Standard'
    },
    category: {
      type: String,
      enum: CATEGORIES,
      required: [true, 'Category is required']
    },
    categoryType: {
      type: String,
      enum: ['Personal', 'Business', 'Utility', 'Software'],
      default: 'Personal'
    },
    isAutoRenewing: {
      type: Boolean,
      default: true
    },
    cost: {
      type: Number,
      required: [true, 'Cost is required'],
      min: [0, 'Cost cannot be negative']
    },
    billingCycle: {
      type: String,
      enum: BILLING_CYCLES,
      default: 'Monthly'
    },
    startDate: {
      type: Date,
      required: [true, 'Start date is required']
    },
    nextBillingDate: {
      type: Date,
      required: [true, 'Next billing date is required']
    },
    status: {
      type: String,
      enum: SUBSCRIPTION_STATUSES,
      default: 'Active'
    },

    // Health score — calculated server-side (migrated from add-subscription.js)
    healthScore: {
      type: Number,
      min: 0,
      max: 100,
      default: 50
    },

    // Usage tracking (from add-subscription.js sliders)
    usageFrequency: {
      type: Number, // 0-100 slider value
      default: 50
    },
    reminderDays: {
      type: Number,
      default: 3
    },
    usageLog: [usageLogSchema], // Array of usage events

    // Notes
    notes: {
      type: String,
      default: null
    }
  },
  {
    timestamps: true
  }
);

// Compound index: one user's subscriptions sorted by nextBillingDate
subscriptionSchema.index({ userId: 1, nextBillingDate: 1 });

// Virtual: days until next billing
subscriptionSchema.virtual('daysUntilBilling').get(function () {
  if (!this.nextBillingDate) return null;
  const diff = new Date(this.nextBillingDate) - new Date();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
});

// Ensure virtuals are included in JSON/Object conversion
subscriptionSchema.set('toJSON', { virtuals: true });
subscriptionSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('Subscription', subscriptionSchema);
