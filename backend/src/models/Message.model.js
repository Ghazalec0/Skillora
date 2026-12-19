import mongoose from "mongoose";
import { MODEL_OPTIONS } from "../config/constants.js";

const fileSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    public_id: { type: String, required: true },
    fileType: { type: String, enum: ["image", "document", "audio"], default: "image" },
    fileName: { type: String },
    fileSize: { type: Number },
  },
  { _id: false }
);

const messageSchema = new mongoose.Schema(
  {
    chat: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Chat",
      required: [true, "Message must belong to a chat"],
      index: true,
      immutable: true,
    },
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Message sender is required"],
      index: true,
      immutable: true,
    },
    messageType: {
      type: String,
      enum: ["text", "media", "system", "offer"],
      default: "text",
      index: true,
    },
    content: {
      type: String,
      trim: true,
      maxlength: [3000, "Message cannot exceed 3000 characters"],
      required: function () {
        return this.messageType === "text" && (!this.files || this.files.length === 0);
      },
    },
    files: [fileSchema],
    status: {
      type: String,
      enum: ["sent", "delivered", "read"],
      default: "sent",
      index: true,
    },
    readBy: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
    deletedForUsers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
    isDeletedForEveryone: {
      type: Boolean,
      default: false,
    },
  },
  MODEL_OPTIONS
);

 messageSchema.index({ chat: 1, createdAt: -1 });
messageSchema.index({ chat: 1, status: 1 });

export const Message = mongoose.models.Message || mongoose.model("Message", messageSchema);