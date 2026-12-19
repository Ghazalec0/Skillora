import mongoose from 'mongoose';

// A translated text, kept so the same text is never translated twice (and the demo posts translate instantly, without any provider)
const translationSchema = new mongoose.Schema(
  {
    hash: { type: String, required: true, unique: true, index: true },
    to: { type: String, enum: ['ar', 'en'], required: true },
    text: { type: String, required: true },
  },
  { timestamps: true }
);

export const Translation = mongoose.models.Translation || mongoose.model('Translation', translationSchema);
