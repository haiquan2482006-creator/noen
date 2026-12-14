import mongoose from 'mongoose';

const visitSchema = new mongoose.Schema(
  {
    id: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    visitorId: {
      type: String,
      required: true,
      index: true,
    },
    userId: {
      type: String,
      default: null,
      index: true,
    },
    username: {
      type: String,
      default: '',
    },
    displayName: {
      type: String,
      default: 'Khách vãng lai',
    },
    role: {
      type: String,
      default: 'guest',
    },
    path: {
      type: String,
      default: '/',
      index: true,
    },
    ip: {
      type: String,
      default: '',
    },
    device: {
      type: String,
      default: 'Desktop',
    },
    browser: {
      type: String,
      default: 'Khác',
    },
    os: {
      type: String,
      default: 'Khác',
    },
    userAgent: {
      type: String,
      default: '',
    },
    referrer: {
      type: String,
      default: '',
    },
  },
  {
    collection: 'visits',
    timestamps: true,
  }
);

export const Visit = mongoose.model('Visit', visitSchema);
