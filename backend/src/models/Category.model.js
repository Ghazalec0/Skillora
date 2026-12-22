import mongoose from "mongoose";
import { MODEL_OPTIONS } from "../config/constants.js";

// A skill category the admin can add from the dashboard (key = the short english id used in services/jobs)
const categorySchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true, trim: true, lowercase: true, match: /^[a-z][a-z0-9-]{1,30}$/ },
  en: { type: String, required: true, trim: true, maxlength: 60 },
  ar: { type: String, required: true, trim: true, maxlength: 60 },
  icon: { type: String, default: "" },
  sort: { type: Number, default: 99 },
}, MODEL_OPTIONS);
export const Category = mongoose.model("Category", categorySchema);
