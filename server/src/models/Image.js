import mongoose from 'mongoose';

const imageSchema = new mongoose.Schema(
  {
    id: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    userId: {
      type: String,
      default: null,
      index: true,
    },
    cardId: {
      type: String,
      default: null,
      index: true,
    },
    category: {
      type: String,
      enum: ['card-photo', 'avatar', 'other'],
      default: 'card-photo',
      index: true,
    },
    filename: {
      type: String,
      default: '',
    },
    mimeType: {
      type: String,
      required: true,
      default: 'image/jpeg',
    },
    size: {
      type: Number,
      default: 0,
    },
    url: {
      type: String,
      required: true,
    },
    data: {
      type: Buffer,
      required: true,
    },
  },
  {
    collection: 'images',
    timestamps: true,
  }
);

export const Image = mongoose.model('Image', imageSchema);
