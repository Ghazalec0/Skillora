import mongoose from "mongoose";
import { MODEL_OPTIONS } from "../config/constants.js";

const talentApplicationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Application must belong to a user"],
      index: true,
      immutable: true,
    },
    fullName: {
      type: String,
      required: [true, "Full name is required"],
      trim: true,
      maxlength: [100, "Full name cannot exceed 100 characters"],
    },
    phone: {
      type: String,
      required: [true, "Phone is required"],
      trim: true,
      match: [/^01[0125]\d{8}$/, "Invalid Egyptian phone number"],
    },
    job: {
      type: String,
      required: [true, "Job category is required"],
      trim: true,
      maxlength: 40,
    },
    otherJob: { type: String, trim: true, maxlength: 80, default: "" },
    bio: {
      type: String,
      required: [true, "Bio is required"],
      trim: true,
      minlength: [20, "Bio must be at least 20 characters"],
      maxlength: [500, "Bio cannot exceed 500 characters"],
    },
    // Private, admin-only: a photo of the person next to the ID card, plus optional extra files
    selfie: { url: { type: String }, public_id: { type: String }, name: { type: String }, resourceType: { type: String } },
    extraFiles: [{ url: { type: String }, public_id: { type: String }, name: { type: String }, resourceType: { type: String }, _id: false }],
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
      index: true,
    },
    reason: { type: String, trim: true, maxlength: 500 },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    reviewedAt: { type: Date },
  },
  MODEL_OPTIONS
);

talentApplicationSchema.index({ status: 1, createdAt: -1 });

export const TalentApplication =
  mongoose.models.TalentApplication || mongoose.model("TalentApplication", talentApplicationSchema);
