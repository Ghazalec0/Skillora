import mongoose from "mongoose";
import { MODEL_OPTIONS } from "../config/constants.js";

const fileSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    public_id: { type: String, required: true },
  },
  { _id: false }
);

const disputeEvidenceSchema = new mongoose.Schema(
  {
    description: {
      type: String,
      required: [true, "Evidence description is required"],
      trim: true,
      maxlength: [1000, "Evidence description cannot exceed 1000 characters"],
    },
    files: [fileSchema],
    submittedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Evidence must be submitted by a user"],
      immutable: true,
    },
  },
  { timestamps: true }
);

const disputeMessageSchema = new mongoose.Schema(
  {
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    senderRole: {
      type: String,
      enum: ["client", "provider", "admin"],
      required: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: [2000, "Message cannot exceed 2000 characters"],
    },
    attachments: [fileSchema],
  },
  { timestamps: true }
);

const disputeSchema = new mongoose.Schema(
  {
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Order",
      required: [true, "Dispute must be linked to an order"],
    
      immutable: true,
    },
    openedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Dispute must have a creator"],
      index: true,
      immutable: true,
    },
    respondent: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Dispute must have a respondent"],
      index: true,
      immutable: true,
    },
    reason: {
      type: String,
      required: [true, "Dispute reason is required"],
      enum: [
        "poor_quality",
        "non_delivery",
        "communication_failure",
        "unauthorized_charges",
        "scope_disagreement",
        "other",
      ],
      index: true,
    },
    description: {
      type: String,
      required: [true, "Detailed description is required"],
      trim: true,
      minlength: [20, "Description must be at least 20 characters"],
      maxlength: [3000, "Description cannot exceed 3000 characters"],
    },
    status: {
      type: String,
      enum: [
        "open",
        "under_review",
        "resolved_favor_client",
        "resolved_favor_provider",
        "closed_by_agreement",
      ],
      default: "open",
      index: true,
    },
    evidence: [disputeEvidenceSchema],
    messages: [disputeMessageSchema],
    resolvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      index: true,
    },
    resolutionNote: {
      type: String,
      trim: true,
      maxlength: [2000, "Resolution note cannot exceed 2000 characters"],
    },
    resolvedAt: {
      type: Date,
    },
  },
  MODEL_OPTIONS
);

 disputeSchema.index({ status: 1, createdAt: -1 });
disputeSchema.index({ openedBy: 1, status: 1 });
disputeSchema.index({ respondent: 1, status: 1 });
disputeSchema.index({ order: 1 }, { unique: true });

 disputeSchema.statics.resolveDispute = async function ({
  disputeId,
  adminId,
  resolutionStatus,
  resolutionNote,
}) {
  const dispute = await this.findById(disputeId);
  if (!dispute) throw new Error("Dispute not found");

  if (
    dispute.status === "resolved_favor_client" ||
    dispute.status === "resolved_favor_provider" ||
    dispute.status === "closed_by_agreement"
  ) {
    throw new Error("Dispute is already resolved");
  }

  dispute.status = resolutionStatus;
  dispute.resolvedBy = adminId;
  dispute.resolutionNote = resolutionNote;
  dispute.resolvedAt = new Date();

  await dispute.save();
  return dispute;
};

export const Dispute =
  mongoose.models.Dispute || mongoose.model("Dispute", disputeSchema);