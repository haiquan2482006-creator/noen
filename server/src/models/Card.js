import mongoose from 'mongoose';

const cardSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    userId: { type: String, default: null, index: true },
    recipient: { type: String, required: true, trim: true },
    sender: { type: String, required: true, trim: true },
    gender: { type: String, enum: ['male', 'female'], default: 'female' },
    relationship: {
      type: String,
      enum: ['family', 'friend', 'friends', 'lover'],
      default: 'family',
    },
    dob: { type: String, default: '' },
    opening: { type: String, default: '' },
    message: { type: String, required: true },
    photos: { type: [String], default: [] },
    character: { type: String, default: 'santa' },
    theme: { type: String, default: 'classic' },
    effect: { type: String, default: 'twinkle' },
    speed: { type: String, default: 'normal' },
    music: { type: String, default: 'jingle-bells' },
  },
  {
    timestamps: true,
    collection: 'cards',
  }
);

export const Card = mongoose.model('Card', cardSchema);
