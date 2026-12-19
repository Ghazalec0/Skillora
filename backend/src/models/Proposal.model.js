import mongoose from "mongoose";
import { MODEL_OPTIONS } from "../config/constants.js";

const proposalSchema = new mongoose.Schema(
  {
    // Text in both languages ({ ar: {...}, en: {...} }), see utils/i18n.util.js
    i18n: { type: mongoose.Schema.Types.Mixed },
    jobPost: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'JobPost',
      required: [true, 'Proposal must belong to a job post'],
      index: true,
      immutable: true,  
    },
    provider: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Proposal must belong to a provider'],
      index: true,
      immutable: true,  
    },
    client: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Proposal must belong to a client'],
      index: true,
      immutable: true,
    },
    bidAmount: {
      type: Number,
      required: [true, 'Bid amount is required'],
      min: [1, 'Bid amount cannot be less than 1'],
    },
    deliveryTime: {
      value: {
        type: Number,
        required: [true, 'Delivery time value is required'],
        min: [1, 'Delivery time must be at least 1'],
      },
      unit: {
        type: String,
        enum: ['hours', 'days', 'weeks', 'months'],
        default: 'days',
        required: true,
      },
    },
    coverLetter: {
      type: String,
      required: [true, 'Cover letter is required'],
      minlength: [20, 'Cover letter must be at least 20 characters'],
      maxlength: [3000, 'Cover letter cannot exceed 3000 characters'],
      trim: true,
    },
    status: {
      type: String,
      enum: ['pending', 'accepted', 'rejected', 'withdrawn'],
      default: 'pending',
      index: true,
    },
    attachments: [
      {
        url: { type: String, required: true },
        public_id: { type: String, required: true },
      },
    ],
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  MODEL_OPTIONS
);

 proposalSchema.index({ jobPost: 1, provider: 1 }, { unique: true });

 proposalSchema.index({ jobPost: 1, status: 1 });
proposalSchema.index({ provider: 1, createdAt: -1 });
proposalSchema.index({ client: 1, status: 1 });
proposalSchema.index({ status: 1, provider: 1 });

 proposalSchema.pre('save', function () {
  this.$locals.wasNew = this.isNew;
});

 proposalSchema.post('save', async function (doc) {
  // Only a new proposal counts, later saves (accept / reject / withdraw) must not
  if (!this.$locals.wasNew) return;
  await mongoose.model('JobPost').findByIdAndUpdate(doc.jobPost, {
    $inc: { proposalsCount: 1 },
  });
});

 proposalSchema.post('deleteOne', { document: true, query: false }, async function (doc) {
  await mongoose.model('JobPost').findByIdAndUpdate(doc.jobPost, {
    $inc: { proposalsCount: -1 },
  });
});
 proposalSchema.pre('save', function ( ) {
   if (this.isModified('status') && this.isNew === false) {
   }
   
});

export const Proposal = mongoose.models.Proposal || mongoose.model("Proposal", proposalSchema);