import mongoose from "mongoose";
import { MODEL_OPTIONS } from "../config/constants.js";

const jobPostSchema = new mongoose.Schema(
  {
    // Text in both languages ({ ar: {...}, en: {...} }), see utils/i18n.util.js
    i18n: { type: mongoose.Schema.Types.Mixed },
    title: {
      type: String,
      required: [true, 'Job title is required'],
      trim: true,
      minlength: [5, 'Job title must be at least 5 characters'],
      maxlength: [100, 'Job title cannot exceed 100 characters'],
      index: 'text',
    },
    description: {
      type: String,
      required: [true, 'Job description is required'],
      minlength: [20, 'Job description must be at least 20 characters'],
      maxlength: [5000, 'Job description cannot exceed 5000 characters'],
    },
    client: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Job post must belong to a client'],
      index: true,
    },
    categories: {
      type: [String],
      required: [true, 'At least one category is required'],
      default: [],
      index: true,
    },
    budgetType: {
      type: String,
      enum: ['fixed', 'hourly'],
      required: [true, 'Budget type is required'],
      default: 'fixed',
    },
    budget: {
      min: {
        type: Number,
        required: [true, 'Minimum budget is required'],
        min: [1, 'Budget cannot be less than 1'],
      },
      max: {
        type: Number,
        validate: {
          validator: function (v) {
  if (v === null || v === undefined) return true; 
  const minVal = this.budget?.min ?? this.min;
  return v >= minVal;
},
          
          message: 'Maximum budget must be greater than or equal to minimum budget',
        },
      },
    },
    skillsRequired: {
      type: [String],
      required: [true, 'At least one skill is required'],
      default: [],
      index: true,
    },
    jobType: {
      type: String,
      enum: ['digital', 'onsite'],
      required: [true, 'Job type is required'],
      default: 'digital',
      index: true,
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
        required: function () {
          return this.jobType === 'onsite';
        },
        default: [0, 0],
      },
      addressString: {
        type: String,
        default: '',
        required: function () {
          return this.jobType === 'onsite';
        },
      },
    },
    attachments: [
      {
        url: { type: String, required: true },
        public_id: { type: String, required: true },
      },
    ],
    status: {
      type: String,
      enum: ['open', 'in_progress', 'completed', 'cancelled', 'disputed'],
      default: 'open',
      index: true,
    },
   proposalsCount: {
  type: Number,
  default: 0,
  min: [0, 'Proposals count cannot be negative'],
},
    viewsCount: {
      type: Number,
      default: 0,
        min: [0, ' viewsCount count cannot be negative'],

    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    lang: { type: String, enum: ['en', 'ar'], default: 'en' },
    media: [
      {
        kind: { type: String, enum: ['image', 'video', 'file'], required: true },
        name: { type: String, trim: true, maxlength: 200 },
        url: { type: String, required: true },
        public_id: { type: String },
        _id: false,
      },
    ],
    // Set when the client accepts a proposal: the order carries the escrow / delivery / dispute flow of the job
    acceptedProvider: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', default: null },
    edited: { type: Boolean, default: false },
    // Hidden automatically while the client is blocked or deleted (separate from isActive, which the client controls)
    hiddenByBan: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  MODEL_OPTIONS
);

jobPostSchema.index({ skillsRequired: 1, status: 1 });
jobPostSchema.index({ location: '2dsphere' });
jobPostSchema.index({ status: 1, jobType: 1, categories: 1, createdAt: -1 });

export const JobPost = mongoose.models.JobPost || mongoose.model("JobPost", jobPostSchema);