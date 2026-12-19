import mongoose from "mongoose";
import { MODEL_OPTIONS } from "../config/constants.js";

const fileSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    public_id: { type: String, required: true },
  },
  { _id: false }
);

const milestoneSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, maxlength: [1000, "Milestone description cannot exceed 1000 characters"] },
    amount: { type: Number, required: [true, "Milestone amount is required"], min: [0, "Amount cannot be negative"] },
    status: {
      type: String,
      enum: ["pending", "in_progress", "delivered", "approved", "disputed", "refunded"],
      default: "pending",
      index: true,
    },
    dueDate: { type: Date },
    deliveryFiles: [fileSchema],
    deliveryNote: { type: String, maxlength: [1000, "Delivery note cannot exceed 1000 characters"] },
    approvedAt: { type: Date },
    disputedAt: { type: Date },
  },
  { _id: true, timestamps: true }
);

const orderSchema = new mongoose.Schema(
  {
    // Text in both languages ({ ar: {...}, en: {...} }), see utils/i18n.util.js
    i18n: { type: mongoose.Schema.Types.Mixed },
    service: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Service",
      required: [function () { return !this.job; }, "Order must be linked to a service or a job"],
      index: true,
    },
    // Orders created from an accepted proposal on a job post are linked to the job instead of a service
    job: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "JobPost",
    },
    proposal: { type: mongoose.Schema.Types.ObjectId, ref: "Proposal" },
    // The client can pay in parts (at least a 25% deposit first). The money stays in escrow until the client confirms.
    paidAmount: { type: Number, default: 0, min: 0 },
    revision: {
      text: { type: String, maxlength: 1000 },
      at: { type: Date },
      n: { type: Number, default: 0 },
    },
    disputedFrom: { type: String },
    disputeHoldUntil: { type: Date },
    disputeBy: { type: String, enum: ["client", "provider"] },
    disputeText: { type: String, maxlength: 1000 },
    disputeDecision: { type: String, enum: ["release", "refund", "split"] },
    client: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Order must have a client"],
      index: true,
       
    },
    provider: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Order must have a provider"],
      index: true,
       
    },
    title: {
      type: String,
      required: [true, "Order title is required"],
      trim: true,
      maxlength: [150, "Order title cannot exceed 150 characters"],
    },
    requirements: {
      type: String,
      required: [true, "Order requirements are required"],
      minlength: [10, "Requirements must be at least 10 characters"],
      maxlength: [3000, "Requirements cannot exceed 3000 characters"],
    },
    totalPrice: {
      type: Number,
      required: [true, "Total price is required"],
      min: [0, "Total price cannot be negative"],
       
    },
    platformFee: {
      type: Number,
      default: 0,
      min: 0,
       
    },
    providerEarnings: {
      type: Number,
      required: [true, "Provider earnings are required"],
      min: [0, "Provider earnings cannot be negative"],
       
    },
    paymentStatus: {
      type: String,
      enum: ["unpaid", "pending_payment", "held_in_escrow", "eligible_for_release", "fully_released", "refunded", "split", "disputed", "failed"],
      default: "pending_payment",
      index: true,
    },
    milestones: [milestoneSchema],
     status: {
      type: String,
      enum: ["pending", "accepted", "in_progress", "delivered", "completed", "cancelled", "disputed"],
      default: "pending",
      index: true,
    },
    deliveredAt: { type: Date },
    autoReleaseAt: { type: Date, index: true },
    dispute: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Dispute",
      index: true,
      sparse: true,
    },
    cancellationReason: { type: String, maxlength: 500 },
    completedAt: { type: Date },
  },
  MODEL_OPTIONS
);

orderSchema.index({ client: 1, status: 1, createdAt: -1 });
orderSchema.index({ job: 1 }, { unique: true, partialFilterExpression: { job: { $type: "objectId" } } });
orderSchema.index({ provider: 1, status: 1, createdAt: -1 });
orderSchema.index({ status: 1, autoReleaseAt: 1 });

orderSchema.virtual("payments", {
  ref: "Payment",
  localField: "_id",
  foreignField: "order",
});

orderSchema.statics.calculateOrdersCount = async function (serviceId) {
  if (!serviceId) return;

  const count = await this.countDocuments({
    service: serviceId,
    status: { $ne: 'cancelled' },
  });

  await mongoose.model('Service').findByIdAndUpdate(serviceId, {
    ordersCount: count,
  });
};

orderSchema.post('save', async function () {
  if (this.service) {
    await this.constructor.calculateOrdersCount(this.service);
  }
});

orderSchema.post(/^findOneAnd/, async function (doc) {
  if (doc && doc.service) {
    await doc.constructor.calculateOrdersCount(doc.service);
  }
});

export const Order = mongoose.models.Order || mongoose.model("Order", orderSchema);