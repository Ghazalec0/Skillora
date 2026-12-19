import mongoose from "mongoose";
import { MODEL_OPTIONS } from "../config/constants.js";

const chatSchema = new mongoose.Schema(
  {
    participants: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
        index: true,
      },
    ],
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Order",
      index: true,
      sparse: true,
      immutable: true,
    },
    lastMessage: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Message",
    },
    lastMessageAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    unreadCounts: {
      type: Map,
      of: Number,
      default: {},
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  MODEL_OPTIONS
);

 chatSchema.index({ participants: 1, lastMessageAt: -1 });
 chatSchema.statics.incrementUnreadCounts = async function (chatId, senderId) {
  const chat = await this.findById(chatId);
  if (!chat) return;

  for (const participantId of chat.participants) {
    if (participantId.toString() !== senderId.toString()) {
      const currentCount = chat.unreadCounts.get(participantId.toString()) || 0;
      chat.unreadCounts.set(participantId.toString(), currentCount + 1);
    }
  }
  
  chat.lastMessageAt = new Date();
  await chat.save();
};

 chatSchema.statics.resetUnreadCount = async function (chatId, userId) {
  const chat = await this.findById(chatId);
  if (!chat) return;

  chat.unreadCounts.set(userId.toString(), 0);
  await chat.save();
};
export const Chat = mongoose.models.Chat || mongoose.model("Chat", chatSchema);