const mongoose = require('mongoose');
const { CATEGORIES, BILLING_CYCLES } = require('../config/constants');

const planSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Plan name is required'],
      trim: true
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      enum: CATEGORIES
    },
    description: {
      type: String,
      required: [true, 'Description is required']
    },
    pricing: {
      type: String, // e.g. "Free / ₹649/mo Pro"
      required: true
    },
    // Structured pricing for subscription auto-fill
    defaultCost: { type: Number, default: 0 },
    defaultBillingCycle: {
      type: String,
      enum: BILLING_CYCLES,
      default: 'Monthly'
    },
    websiteUrl: { type: String, default: null },
    imageUrl: { type: String, default: null },
    tags: [{ type: String }],
    rating: {
      type: Number,
      min: 0,
      max: 5,
      default: 0
    },
    featured: {
      type: Boolean,
      default: false
    },
    isActive: {
      type: Boolean,
      default: true
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model('Plan', planSchema);
