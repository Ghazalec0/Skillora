 
import mongoose from "mongoose";
import { MODEL_OPTIONS } from "../config/constants.js";

const serviceSchema = new mongoose.Schema(
  {
    // Text in both languages ({ ar: {...}, en: {...} }), see utils/i18n.util.js
    i18n: { type: mongoose.Schema.Types.Mixed },
    title: {
      type: String,
      required: [true, "Service title is required"],
      trim: true,
      minlength: [5, "Service title must be at least 5 characters"],
      maxlength: [100, "Service title cannot exceed 100 characters"],
      index: "text",
    },
    description: {
      type: String,
      default: "",
      trim: true,
      maxlength: [5000, "Service description cannot exceed 5000 characters"],
    },
    categories: {
      type: [String],
      required: [true, 'At least one category is required'],
      default: [],
      index: true,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Service owner is required"],
      index: true,
    },
    priceType: {
      type: String,
      enum: ["fixed", "range"],
      default: "fixed",
      required: [true, "Price type is required"],
    },
    price: {
      type: Number,
      required: function () {
        return this.priceType === "fixed";
      },
      min: [0, "Price cannot be negative"],
    },
    priceRange: {
      min: {
        type: Number,
        required: function () {
          return this.priceType === "range";
        },
        min: [0, "Minimum price cannot be negative"],
      },
      max: {
        type: Number,
        required: function () {
          return this.priceType === "range";
        },
        validate: {
          validator: function (v) {
            if (this.priceType !== "range") return true;
            return v >= this.priceRange.min;
          },
          message: "Maximum price must be greater than or equal to minimum price",
        },
      },
    },
    serviceType: {
      type: String,
      enum: ["digital", "onsite"],
      default: "digital",
      required: [true, "Service type is required"],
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
          return this.serviceType === 'onsite';  
        },
        default: [0, 0],
      },
      addressString: {
        type: String,
        default: '',
        required: function () {
          return this.serviceType === 'onsite';  
        },
      },
    },
    images: [
      {
        url: { type: String, required: true },
        public_id: { type: String, required: true },
      },
    ],
    tags: {
      type: [String],
      default: [],
      index: true,
    },
    ordersCount: {
      type: Number,
      default: 0,
    },
    averageRating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    reviewsCount: {
      type: Number,
      default: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    viewsCount: { type: Number, default: 0, min: 0 },
    edited: { type: Boolean, default: false },
    lang: { type: String, enum: ['en', 'ar'], default: 'en' },
    // Photos / videos / documents attached to the post (the website uploads them from the browser)
    media: [
      {
        kind: { type: String, enum: ['image', 'video', 'file'], required: true },
        name: { type: String, trim: true, maxlength: 200 },
        url: { type: String, required: true },
        public_id: { type: String },
        _id: false,
      },
    ],
    // Hidden automatically while the owner is blocked or deleted (separate from isActive, which the owner controls)
    hiddenByBan: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  MODEL_OPTIONS
);

 serviceSchema.index({ location: "2dsphere" });
serviceSchema.index({ title: "text", description: "text", tags: "text" });
serviceSchema.index({ category: 1, isActive: 1, price: 1 });
serviceSchema.index({ owner: 1, createdAt: -1 });

export const Service = mongoose.models.Service || mongoose.model("Service", serviceSchema);