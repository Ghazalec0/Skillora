import mongoose from "mongoose";

// One conversation between a user and the Skillora Advisor. Every conversation belongs to exactly one user
// and is only ever read through that user's id, so people never see each other's chats.
const advisorChatSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, trim: true, maxlength: 80, default: "" },
    messages: [
      {
        _id: false,
        role: { type: String, enum: ["user", "assistant"], required: true },
        content: { type: String, required: true, maxlength: 10000 },
        at: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);
advisorChatSchema.index({ user: 1, updatedAt: -1 });

export const AdvisorChat = mongoose.models.AdvisorChat || mongoose.model("AdvisorChat", advisorChatSchema);
