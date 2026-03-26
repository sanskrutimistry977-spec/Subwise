/**
 * Notification.js — In-app notification model
 *
 * Types:
 *   renewal    — a subscription is coming up soon
 *   budget     — user is near or over their budget limit
 *   inactivity — subscription unused for 30+ days
 *   system     — admin-broadcast messages
 *   scan       — scanner finished processing a document
 */
const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ['renewal', 'budget', 'inactivity', 'system', 'scan'],
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    isRead: {
      type: Boolean,
      default: false,
      index: true,
    },
    // Optional back-link to the related subscription
    linkedId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subscription',
      default: null,
    },
    // Email deduplication: true = email already sent for this notification
    emailSent: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

// Fast query: unread notifications for a user, newest first
notificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);
