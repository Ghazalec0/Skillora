import mongoose from "mongoose";
import { MODEL_OPTIONS, TICKET_STATUSES, TICKET_TYPES } from "../config/constants.js";

const ticketMessageSchema = new mongoose.Schema(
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
      maxlength: [1000, "Message cannot exceed 1000 characters"],
    },
  },
  { timestamps: true }
);

const ticketSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Ticket must have an owner"],
      index: true,
      immutable: true,
    },
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Order",
      index: true,
      immutable: true,
    },
    // Conference chat (dispute): the client, the talent and an admin talk in one ticket
    job: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "JobPost",
      index: true,
      immutable: true,
    },
    participants: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
    type: {
      type: String,
      enum: TICKET_TYPES,
      default: "support",
      index: true,
      immutable: true,
    },
    subject: {
      type: String,
      required: [true, "Ticket subject is required"],
      trim: true,
      minlength: [3, "Subject must be at least 3 characters"],
      maxlength: [120, "Subject cannot exceed 120 characters"],
    },
    status: {
      type: String,
      enum: TICKET_STATUSES,
      default: "open",
      index: true,
    },
    messages: [ticketMessageSchema],
    resolution: {
      type: String,
      enum: ["refund_approved", "refund_declined"],
    },
    refundAmount: {
      type: Number,
      min: [0, "Refund amount cannot be negative"],
    },
    closedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    closedAt: {
      type: Date,
    },
  },
  MODEL_OPTIONS
);

ticketSchema.index({ status: 1, createdAt: -1 });
ticketSchema.index({ user: 1, status: 1, createdAt: -1 });
ticketSchema.index({ participants: 1, status: 1, createdAt: -1 });
ticketSchema.index({ order: 1, type: 1, status: 1 });

// A closed ticket is read-only and can never be reopened
ticketSchema.methods.isClosed = function () {
  return this.status === "closed";
};

ticketSchema.methods.close = function ({ adminId, resolution, refundAmount } = {}) {
  this.status = "closed";
  this.closedBy = adminId;
  this.closedAt = new Date();
  if (resolution) this.resolution = resolution;
  if (refundAmount !== undefined) this.refundAmount = refundAmount;
};

export const Ticket = mongoose.models.Ticket || mongoose.model("Ticket", ticketSchema);
