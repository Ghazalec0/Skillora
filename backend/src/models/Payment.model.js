import mongoose from "mongoose";
import { MODEL_OPTIONS } from "../config/constants.js";

const paymentSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Payment must belong to a user'],
      index: true,
      immutable: true,
    },
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: [true, 'Payment must be linked to an order'],
      index: true,
      immutable: true,
    },
    amount: {
      type: Number,
      required: [true, 'Payment amount is required'],
      min: [0.01, 'Payment amount must be greater than 0'],
      immutable: true,
    },
    currency: {
      type: String,
      required: [true, 'Currency is required'],
      default: 'EGP',
      uppercase: true,
      trim: true,
    },
    type: {
      type: String,
      enum: ['deposit', 'withdrawal', 'payment', 'refund', 'earning', 'commission'],
      required: [true, 'Payment type is required'],
      index: true,
      immutable: true,
    },
    gateway: {
      type: String,
      enum: [
        'stripe', 
        'paymob', 
        'paypal', 
        'vodafone_cash', 
        'fawry', 
        'wallet', 
        'card',
        'admin_adjustment'
      ],
      required: [true, 'Payment gateway is required'],
      index: true,
      immutable: true,
    },
    status: {
      type: String,
      enum: ['pending', 'success', 'failed', 'refunded'],
      default: 'pending',
      index: true,
    },
    gatewayPaymentId: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
    },
    paymentDetails: {
      cardBrand: { type: String, trim: true },
      last4: { type: String, trim: true },     
      walletPhone: { type: String, trim: true },
      payerEmail: { type: String, trim: true },
      receiptUrl: { type: String, trim: true },
      rawResponse: { type: mongoose.Schema.Types.Mixed },
    },
    metadata: {
      type: Map,
      of: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  MODEL_OPTIONS
);

paymentSchema.index({ user: 1, createdAt: -1 });
paymentSchema.index({ status: 1, type: 1, createdAt: -1 });

 paymentSchema.pre('save', function () {
  // Remember if THIS save is the one that makes the payment successful, so a later save never counts it twice
  this.$locals.becameSuccess = this.isModified('status') && this.status === 'success';
});

 paymentSchema.post('save', async function () {
  if (!this.$locals.becameSuccess || this.type !== 'payment' || !this.order) return;

  const OrderModel = mongoose.model('Order');
  // The client can pay in parts: every successful payment adds to what is held in escrow
  await OrderModel.findOneAndUpdate(
    { _id: this.order, status: { $in: ['pending', 'accepted', 'in_progress', 'delivered'] }, paymentStatus: { $in: ['unpaid', 'pending_payment', 'failed', 'held_in_escrow'] } },
    [
      {
        $set: {
          paidAmount: { $add: [{ $ifNull: ['$paidAmount', 0] }, this.amount] },
          paymentStatus: 'held_in_escrow',
          status: { $cond: [{ $in: ['$status', ['pending', 'accepted']] }, 'in_progress', '$status'] },
        },
      },
    ],
    { updatePipeline: true }
  );
});

export const Payment = mongoose.models.Payment || mongoose.model("Payment", paymentSchema);